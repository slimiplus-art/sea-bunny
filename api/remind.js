// Programa (o cancela) un aviso push a una hora exacta usando Upstash QStash.
// QStash llamará a /api/fire a esa hora aunque la app esté cerrada.
// POST   { subscription, at (ms), label, kind }  -> { messageId }
// DELETE { messageId }                           -> { ok }
// GET                                            -> { publicKey, ready }

const QSTASH = (process.env.QSTASH_URL || 'https://qstash.upstash.io').replace(/\/$/, '');

function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

module.exports = async (req, res) => {
  const token = process.env.QSTASH_TOKEN;
  const pub = process.env.VAPID_PUBLIC_KEY || '';
  if (req.method === 'GET') {
    res.status(200).json({ publicKey: pub, ready: !!(token && pub && process.env.VAPID_PRIVATE_KEY) });
    return;
  }
  if (!token) { res.status(503).json({ error: 'qstash_missing' }); return; }
  const body = readJson(req);

  if (req.method === 'DELETE') {
    const id = String(body.messageId || '').replace(/[^\w-]/g, '');
    if (!id) { res.status(400).json({ error: 'no_id' }); return; }
    const r = await fetch(QSTASH + '/v2/messages/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
    res.status(200).json({ ok: r.ok || r.status === 404 });
    return;
  }

  if (req.method !== 'POST') { res.status(405).json({ error: 'method_not_allowed' }); return; }
  const sub = body.subscription;
  const at = Number(body.at);
  const label = String(body.label || 'Sea Bunny').slice(0, 120);
  const okSub = sub && typeof sub.endpoint === 'string' && /^https:\/\//.test(sub.endpoint) && sub.keys && sub.keys.p256dh && sub.keys.auth;
  if (!okSub) { res.status(400).json({ error: 'bad_subscription' }); return; }
  if (!Number.isFinite(at) || at > Date.now() + 60 * 864e5) { res.status(400).json({ error: 'bad_time' }); return; }

  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const dest = 'https://' + host + '/api/fire';
  const payload = {
    subscription: { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } },
    title: body.kind === 'timer' ? '¡Tiempo!' : 'Sea Bunny te recuerda',
    body: label,
    id: String(body.id || '').slice(0, 40),
  };
  const r = await fetch(QSTASH + '/v2/publish/' + dest, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'Upstash-Not-Before': String(Math.max(Math.floor(at / 1000), Math.floor(Date.now() / 1000))),
      'Upstash-Retries': '3',
    },
    body: JSON.stringify(payload),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('sea-bunny qstash publish failed', r.status, JSON.stringify(data).slice(0, 200));
    res.status(502).json({ error: 'qstash_' + r.status });
    return;
  }
  res.status(200).json({ messageId: data.messageId });
};

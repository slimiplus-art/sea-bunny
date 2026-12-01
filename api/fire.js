// QStash llama aquí a la hora del aviso. Se comprueba la firma de QStash
// (para que nadie más pueda mandar avisos) y se envía la notificación push.
const crypto = require('crypto');
const webpush = require('web-push');

// Hace falta el cuerpo exacto (sin reinterpretar) para comprobar la firma
function readRaw(req) {
  if (req.readableEnded) {
    const b = req.body;
    return Promise.resolve(Buffer.isBuffer(b) ? b.toString('utf8') : typeof b === 'string' ? b : JSON.stringify(b || {}));
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(Buffer.from(c)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function verify(jwt, raw, url) {
  const keys = [process.env.QSTASH_CURRENT_SIGNING_KEY, process.env.QSTASH_NEXT_SIGNING_KEY].filter(Boolean);
  const parts = String(jwt || '').split('.');
  if (parts.length !== 3 || !keys.length) return false;
  const signed = parts[0] + '.' + parts[1];
  const good = keys.some(k => {
    const sig = crypto.createHmac('sha256', k).update(signed).digest('base64url');
    const a = Buffer.from(sig), b = Buffer.from(parts[2]);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (!good) return false;
  let claims;
  try { claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); } catch { return false; }
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== 'Upstash') return false;
  if (claims.exp && now > claims.exp + 60) return false;
  if (claims.nbf && now < claims.nbf - 60) return false;
  if (claims.sub && url && claims.sub.replace(/\/$/, '') !== url.replace(/\/$/, '')) return false;
  const hash = crypto.createHash('sha256').update(raw).digest('base64url');
  return String(claims.body || '').replace(/=+$/, '') === hash;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).end(); return; }
  const raw = await readRaw(req);
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!verify(req.headers['upstash-signature'], raw, 'https://' + host + '/api/fire')) {
    res.status(401).json({ error: 'bad_signature' });
    return;
  }
  let msg;
  try { msg = JSON.parse(raw); } catch { res.status(400).end(); return; }
  webpush.setVapidDetails('https://sea-bunny.vercel.app', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  try {
    await webpush.sendNotification(msg.subscription, JSON.stringify({ title: msg.title, body: msg.body, id: msg.id }), { TTL: 3600, urgency: 'high' });
    res.status(200).json({ ok: true });
  } catch (e) {
    // 404/410: el móvil ya no tiene esa suscripción; no tiene sentido reintentar
    const code = e && e.statusCode;
    console.error('sea-bunny push failed', code);
    res.status(code === 404 || code === 410 ? 200 : 500).json({ error: 'push_' + code });
  }
};

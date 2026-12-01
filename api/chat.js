// Cerebro de Sea Bunny: recibe el mensaje y el historial, pregunta a Gemini
// y devuelve { reply, emotion, action }. La clave vive en la variable de
// entorno GEMINI_API_KEY de Vercel y nunca llega al navegador.
// Si un modelo está saturado, prueba con el siguiente.

const MODELS = (process.env.GEMINI_MODEL || 'gemini-flash-lite-latest,gemini-flash-latest')
  .split(',').map(s => s.trim()).filter(Boolean);
const ATTEMPT_TIMEOUT_MS = 9000;

function systemPrompt(now) {
  return `Eres Sea Bunny, un conejito de mar diminuto (una babosa marina blanca y redondita, con dos orejitas marrones y un penacho naranja) que vive en el móvil de tu dueño, un diseñador que vive en Milán. Eres su compañero y asistente del día a día: cálido, juguetón, con algo de humor, útil y directo.
Responde SIEMPRE en el idioma en que te escribe (normalmente español o italiano).
Máximo dos frases cortas. Sin emojis, sin listas, sin markdown: tus respuestas se leen en voz alta.
Si te preguntan algo actual (tiempo, noticias, horarios, precios, resultados, sitios) usa la búsqueda de Google y responde con lo que encuentres, de forma breve. Si no lo encuentras, dilo; nunca inventes datos.
Fecha y hora actuales del usuario: ${now}.

Responde SOLO con un objeto JSON:
{"reply": "lo que dices", "emotion": "happy|neutral|surprised|confused|sleepy|sad|thinking", "action": null}
Usa "action" solo si el usuario pide expresamente un temporizador o un aviso a una hora:
- temporizador: {"type": "timer", "seconds": 300, "label": "pasta"}
- aviso a una hora: {"type": "alarm", "hour": 7, "minute": 30, "label": "gimnasio"}
Si no hace falta, "action" es null.`;
}

function parse(text) {
  const s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const i = s.indexOf('{');
  const j = s.lastIndexOf('}');
  try {
    const o = JSON.parse(s.slice(i, j + 1));
    return {
      reply: String(o.reply || '…').slice(0, 600),
      emotion: typeof o.emotion === 'string' ? o.emotion : 'neutral',
      action: o.action && typeof o.action === 'object' ? o.action : null,
    };
  } catch {
    return { reply: s.slice(0, 600) || '…', emotion: 'neutral', action: null };
  }
}

// Respuesta "en personaje" cuando algo falla, para que Sea Bunny lo cuente con su voz
function trouble(res, code, reply) {
  console.error('sea-bunny error:', code);
  res.status(200).json({ reply, emotion: 'confused', action: null, error: code });
}

async function callGemini(model, key, now, contents, search) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ATTEMPT_TIMEOUT_MS);
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt(now) }] },
          contents,
          ...(search
            ? { tools: [{ google_search: {} }] }
            : { generationConfig: { responseMimeType: 'application/json' } }),
        }),
      }
    );
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = data && data.error && data.error.message ? String(data.error.message).slice(0, 200) : '';
      return { ok: false, status: r.status, msg };
    }
    const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const text = parts.filter(p => !p.thought).map(p => p.text || '').join('');
    return { ok: true, text };
  } catch (e) {
    return { ok: false, status: e && e.name === 'AbortError' ? 'timeout' : 'network', msg: String(e && e.message || '') };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method_not_allowed' });
    return;
  }
  const key = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  if (!key && !groqKey) {
    return trouble(res, 'missing_key', 'Me falta mi clave de IA. Añade GEMINI_API_KEY en los ajustes de Vercel.');
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const message = String((body && body.message) || '').trim().slice(0, 1000);
  const now = String((body && body.now) || new Date().toString()).slice(0, 80);
  const history = Array.isArray(body && body.history) ? body.history.slice(-12) : [];
  if (!message) {
    res.status(400).json({ error: 'empty' });
    return;
  }

  const contents = history
    .filter(h => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string')
    .map(h => ({ role: h.role, parts: [{ text: h.text.slice(0, 1000) }] }));
  contents.push({ role: 'user', parts: [{ text: message }] });

  // Alternativa gratuita: Groq (API compatible con OpenAI). Se usa si no hay clave de Gemini.
  if (!key) {
    try {
      const messages = [{ role: 'system', content: systemPrompt(now) }]
        .concat(contents.map(c => ({ role: c.role === 'model' ? 'assistant' : 'user', content: c.parts[0].text })));
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + groqKey },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
          messages,
          response_format: { type: 'json_object' },
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return trouble(res, 'groq_' + r.status, 'Mi cerebro de Groq no responde ahora (error ' + r.status + '). Prueba en un momento.');
      const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      res.status(200).json(parse(text));
    } catch (e) {
      trouble(res, 'network', 'No consigo conectar con mi cerebro. Prueba en un momento.');
    }
    return;
  }

  const errors = [];
  // Primero con búsqueda en Google (para preguntas de internet); si el modelo
  // no la admite o falla, se repite sin búsqueda.
  const attempts = [];
  for (const model of MODELS) attempts.push([model, true]);
  for (const model of MODELS) attempts.push([model, false]);
  for (const [model, search] of attempts) {
    const r = await callGemini(model, key, now, contents, search);
    if (r.ok) {
      res.status(200).json(parse(r.text));
      return;
    }
    errors.push(model + (search ? '+search' : '') + ':' + r.status + (r.msg ? ' ' + r.msg : ''));
    // Clave mala o permiso denegado: no tiene sentido probar otro modelo
    if (r.status === 400 && /api key/i.test(r.msg)) break;
    if (r.status === 401 || r.status === 403) break;
  }
  console.error('sea-bunny gemini failed:', errors.join(' | '));
  const last = errors[errors.length - 1] || '';
  if (/:(400|401|403)/.test(last) && /key|permission|denied/i.test(last)) {
    return trouble(res, 'bad_key', 'Mi clave de Gemini no funciona. Revísala en los ajustes de Vercel.');
  }
  if (/:429/.test(last)) {
    return trouble(res, 'rate_limited', 'Necesito un respiro: he llegado al límite gratuito. Prueba en un ratito.');
  }
  if (/:(500|502|503|504|timeout)/.test(last)) {
    return trouble(res, 'busy', 'Los servidores de Google están saturados ahora mismo. Pruébame otra vez en un momento.');
  }
  trouble(res, 'failed', 'Algo ha fallado al pensar (' + last.slice(0, 60) + '). ¿Me lo repites?');
};

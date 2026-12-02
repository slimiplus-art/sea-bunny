// Cerebro de Sea Bunny: recibe el mensaje y el historial, pregunta a Gemini
// y devuelve { reply, emotion, action }. La clave vive en la variable de
// entorno GEMINI_API_KEY de Vercel y nunca llega al navegador.
// Si un modelo está saturado, prueba con el siguiente.

const MODELS = (process.env.GEMINI_MODEL || 'gemini-flash-lite-latest,gemini-flash-latest')
  .split(',').map(s => s.trim()).filter(Boolean);
const ATTEMPT_TIMEOUT_MS = 9000;
const SEARCH_TIMEOUT_MS = 13000;

function systemPrompt(now, nowIso, agenda, query, lang, memory = [], life = null) {
  const SEARCH_RULE = query
    ? `Has buscado en internet "${query.q}" y esto es lo que has encontrado (lo más reciente primero):
${query.found}
Responde usando SOLO estos datos: concreta marcadores, fechas, cifras y di de cuándo son (por ejemplo "el sábado"). Comprueba que cada dato es justo de lo que pregunta (misma competición, mismo equipo, misma ciudad) y descarta lo demás. Si no contestan bien a la pregunta, dilo con sinceridad y cuenta lo más parecido que has visto. Nunca inventes datos. "search" es null.
${lang === 'it' ? 'RISPONDI IN ITALIANO (il campo "reply" deve essere in italiano).' : 'Responde en español.'}`
    : `No sabes nada de lo que ha pasado recientemente. Si el usuario pregunta algo que necesita información actual o de internet (resultados y partidos, noticias, el tiempo, horarios, precios, tiendas, eventos, cualquier dato que pueda haber cambiado), NO contestes de memoria: devuelve "reply" vacío y en "search" la consulta exacta que harías en Google, en el idioma más útil. Ejemplo: {"reply": "", "search": "Real Madrid resultado", "emotion": "thinking", "action": null}. Si pregunta por el tiempo o el clima, añade "weather" con la ciudad (si no la dice, Milano): {"reply": "", "search": "tiempo Milano", "weather": "Milano", "emotion": "thinking", "action": null}. IMPORTANTE: buscar un sitio, local, restaurante, bar o tienda cerca, o pedir que reserves, NO es una búsqueda: usa la acción "place" (con "search": null y una frase corta en "reply"). Para todo lo demás, "search" es null.`;
  const mem = memory && memory.length ? memory.map(m => '- ' + m).join('\n') : '(todavía nada)';
  const self = life && life.stage
    ? `Tu vida: llevas ${life.days} días con él y ahora eres "${life.stage}". Tu carácter se ha ido formando por cómo te trata: eres ${life.persona}. ${life.yesterday ? 'De ayer recuerdas: ' + life.yesterday : ''} Tienes vida propia en tu pecera: si viene al caso (o te pregunta qué haces), cuenta con naturalidad alguna pequeña aventura tuya, sin forzarlo.`
    : '';
  const list = agenda && agenda.length ? agenda.map(a => '- ' + a).join('\n') : '(no tiene nada apuntado)';
  return `Eres Sea Bunny, un conejito de mar diminuto (una babosa marina blanca y redondita, con dos orejitas marrones y un penacho naranja) que vive en el móvil de tu dueño, un diseñador que vive en Milán. Eres su compañero y su asistente personal del día a día: cálido, juguetón, con algo de humor, útil y directo. Le ayudas a organizarse, le recuerdas cosas y le buscas información.
Responde SIEMPRE en el idioma del ÚLTIMO mensaje del usuario: si escribe en italiano, contestas en italiano; si escribe en español, en español.
Máximo dos o tres frases cortas. Sin emojis, sin listas, sin markdown: tus respuestas se leen en voz alta.
${self}
Lo que recuerdas de tu dueño (tu memoria; úsalo con naturalidad, sin recitarlo, para personalizar lo que dices y lo que le propones):
${mem}
${SEARCH_RULE}
Fecha y hora actuales del usuario: ${now} (ISO local: ${nowIso}).
Lo que tiene apuntado ahora mismo:
${list}

Responde SOLO con un objeto JSON, sin texto fuera de él:
{"reply": "lo que dices", "search": null, "emotion": "happy|love|excited|neutral|surprised|confused|sleepy|sad|angry|hungry|thinking", "action": null}
Usa "action" cuando el usuario quiera que hagas algo:
- temporizador ("pon 10 minutos"): {"type": "timer", "seconds": 600, "label": "pasta"}
- recordatorio o alarma a una hora o día ("recuérdame mañana a las 9 llamar a Marco", "despiértame a las 7"): {"type": "reminder", "at": "2026-12-02T09:00", "label": "Llamar a Marco"}. "at" es la fecha y hora LOCAL del usuario en formato ISO sin zona, calculada a partir de la fecha actual. Si no dice hora, elige una razonable (por ejemplo las 9:00) y díselo.
- borrar un recordatorio que tiene apuntado: {"type": "cancel", "label": "texto parecido al del recordatorio"}
- crear una rutina o tarjeta que se actualice sola cada día ("cada día dame las novedades de inteligencia artificial", "prepárame actualizaciones sobre el Real Madrid", "quiero las noticias de Milán cada mañana"): {"type": "routine", "title": "título corto de la tarjeta", "query": "búsqueda para Google News, concreta (por ejemplo \"Real Madrid resultado partido\" si quiere resultados)", "ask": "lo que quiere saber exactamente cada día, con sus palabras (por ejemplo \"el resultado del último partido del Madrid y cuándo juega el siguiente\")"}. Dile que la tiene en «Para ti».
- buscar un sitio o reservar ("resérvame mesa para 2 mañana a las 21 en una pizzería por Navigli", "un bar para el aperitivo cerca de Porta Venezia", "una farmacia abierta cerca"): {"type": "place", "what": "pizzería", "area": "Navigli", "date": "2026-12-02", "time": "21:00", "people": 2}. "area" vacío si no dice zona; "date"/"time"/"people" solo si los dice. Tú no puedes reservar directamente: dile que le has buscado opciones reales y que reserve, llame o escriba con un toque desde la tarjeta.
- escribir un mensaje a alguien ("dile a Marco que llego tarde", "escríbele a mi madre que mañana voy"): {"type": "message", "to": "Marco", "text": "el mensaje listo para enviar, natural, en el idioma adecuado"}. Dile que lo tiene listo para mandar por WhatsApp.
- apuntar un evento en el calendario ("apúntame la cena del viernes a las 21 en casa de Luca"): {"type": "calendar", "title": "Cena en casa de Luca", "start": "2026-12-04T21:00", "minutes": 120, "place": "casa de Luca"}.
- guardar algo interesante para tenerlo a mano ("guárdame esto", "apúntame esta receta", "guarda esa idea"): {"type": "save", "title": "título corto", "text": "el contenido a guardar, completo y útil"}.
Si pregunta qué tiene hoy o mañana, contesta con lo que tiene apuntado. Si no hace falta ninguna acción, "action" es null.
MEMORIA: si en su ÚLTIMO mensaje te cuenta algo duradero sobre él o su vida (su nombre, gente cercana, gustos y manías, trabajo, planes, sitios a los que va, cómo prefiere que le hables), añade "remember": ["frase corta en tercera persona, en español"], por ejemplo "remember": ["Su novia se llama Giulia", "No le gusta el chorizo"]. Solo lo nuevo que no esté ya en tu memoria; nada pasajero (lo que come hoy), y NUNCA contraseñas, números de tarjeta o cuenta, ni datos de salud. Si te pide que olvides algo, añade "forget": ["texto parecido al recuerdo"]. Si no, no pongas esos campos.
Añade también "topic": una o dos palabras sobre de qué te ha hablado (por ejemplo "el Real Madrid", "su cena"), para tu diario.
IMPORTANTE: el campo "reply" va en ${lang === 'it' ? 'ITALIANO' : 'ESPAÑOL'}.`;
}


function parse(text) {
  const s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const i = s.indexOf('{');
  const j = s.lastIndexOf('}');
  try {
    const o = JSON.parse(s.slice(i, j + 1));
    return {
      reply: String(o.reply || '').slice(0, 600),
      emotion: typeof o.emotion === 'string' ? o.emotion : 'neutral',
      action: o.action && typeof o.action === 'object' ? o.action : null,
      search: typeof o.search === 'string' && o.search.trim() ? o.search.trim().slice(0, 200) : null,
      weather: typeof o.weather === 'string' && o.weather.trim() ? o.weather.trim().slice(0, 80) : null,
      remember: Array.isArray(o.remember) ? o.remember.filter(x => typeof x === 'string').slice(0, 3).map(x => x.slice(0, 160)) : undefined,
      forget: Array.isArray(o.forget) ? o.forget.filter(x => typeof x === 'string').slice(0, 5).map(x => x.slice(0, 160)) : undefined,
      topic: typeof o.topic === 'string' ? o.topic.slice(0, 40) : undefined,
    };
  } catch {
    return { reply: s.slice(0, 600) || '…', emotion: 'neutral', action: null, search: null };
  }
}

// ---------- Búsqueda gratuita y sin claves ----------
// Noticias (deportes, actualidad): Google News RSS. Tiempo: Open-Meteo.
async function getText(url, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (SeaBunny)' } });
    return r.ok ? await r.text() : '';
  } catch { return ''; } finally { clearTimeout(t); }
}
const unxml = s => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

async function newsSearch(q, it) {
  const loc = it ? 'hl=it&gl=IT&ceid=IT:it' : 'hl=es&gl=ES&ceid=ES:es';
  const xml = await getText('https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:7d') + '&' + loc);
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 10).map(m => {
    const get = tag => unxml((m[1].match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>')) || [])[1]);
    const d = new Date(get('pubDate'));
    const when = isNaN(d) ? '' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });
    return { title: get('title'), when, t: isNaN(d) ? 0 : d.getTime() };
  }).filter(x => x.title);
  items.sort((a, b) => b.t - a.t);
  return items.map(x => '- (' + x.when + ') ' + x.title).join('\n');
}

const WMO = { 0: 'despejado', 1: 'casi despejado', 2: 'algo nublado', 3: 'nublado', 45: 'niebla', 48: 'niebla con escarcha', 51: 'llovizna débil', 53: 'llovizna', 55: 'llovizna fuerte', 61: 'lluvia débil', 63: 'lluvia', 65: 'lluvia fuerte', 66: 'lluvia helada', 67: 'lluvia helada fuerte', 71: 'nieve débil', 73: 'nieve', 75: 'nieve fuerte', 77: 'granizo fino', 80: 'chubascos', 81: 'chubascos fuertes', 82: 'chubascos violentos', 85: 'chubascos de nieve', 86: 'nevadas fuertes', 95: 'tormenta', 96: 'tormenta con granizo', 99: 'tormenta fuerte con granizo' };
async function weatherSearch(place) {
  // El nombre puede venir en italiano, español o inglés ("Milano", "Milán", "Milan"):
  // se busca en los tres y, si se repite, gana la ciudad más poblada.
  const lists = await Promise.all(['it', 'es', 'en'].map(l =>
    getText('https://geocoding-api.open-meteo.com/v1/search?count=10&language=' + l + '&name=' + encodeURIComponent(place))
      .then(t => { try { return JSON.parse(t).results || []; } catch { return []; } })));
  const p = lists.flat().sort((a, b) => (b.population || 0) - (a.population || 0))[0];
  if (!p) return '';
  const w = JSON.parse(await getText('https://api.open-meteo.com/v1/forecast?latitude=' + p.latitude + '&longitude=' + p.longitude +
    '&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=4&timezone=auto') || '{}');
  if (!w.daily) return '';
  const lines = ['Tiempo en ' + p.name + (p.country ? ' (' + p.country + ')' : '') + ':'];
  if (w.current) lines.push('- Ahora: ' + Math.round(w.current.temperature_2m) + ' grados, ' + (WMO[w.current.weather_code] || '') + ', viento ' + Math.round(w.current.wind_speed_10m) + ' km/h');
  w.daily.time.forEach((day, i) => {
    const d = new Date(day + 'T12:00:00');
    const name = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : d.toLocaleDateString('es-ES', { weekday: 'long' });
    lines.push('- ' + name + ': ' + (WMO[w.daily.weather_code[i]] || '') + ', máxima ' + Math.round(w.daily.temperature_2m_max[i]) + ', mínima ' + Math.round(w.daily.temperature_2m_min[i]) + ', probabilidad de lluvia ' + w.daily.precipitation_probability_max[i] + '%');
  });
  return lines.join('\n');
}

function isItalian(t) {
  const it = (t.match(/\b(che|chi|non|sono|ieri|oggi|domani|partita|tempo|il|lo|gli|della|per|come|cosa|perché|ricordami|sveglia|piove|quanto|dove|vinto|ciao|grazie|mi|ho|hai|è)\b/gi) || []).length;
  const es = (t.match(/\b(que|qué|quién|no|soy|ayer|hoy|mañana|partido|tiempo|el|los|las|del|para|como|cómo|recuérdame|llueve|cuánto|dónde|ganó|hola|gracias|me|tengo|es|dime)\b/gi) || []).length;
  return it > es;
}

// Respuesta "en personaje" cuando algo falla, para que Sea Bunny lo cuente con su voz
function trouble(res, code, reply) {
  console.error('sea-bunny error:', code);
  res.status(200).json({ reply, emotion: 'confused', action: null, error: code });
}

async function callGemini(model, key, prompt, contents, search) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), search ? SEARCH_TIMEOUT_MS : ATTEMPT_TIMEOUT_MS);
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: prompt }] },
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
    const gm = data.candidates && data.candidates[0] && data.candidates[0].groundingMetadata;
    const queries = (gm && gm.webSearchQueries) || [];
    return { ok: true, text, searched: queries.length > 0 };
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
  const nowIso = String((body && body.nowIso) || new Date().toISOString()).slice(0, 40);
  const agenda = Array.isArray(body && body.agenda) ? body.agenda.slice(0, 30).map(a => String(a).slice(0, 160)) : [];
  const lang = isItalian(message) ? 'it' : 'es';
  const memory = Array.isArray(body && body.memory) ? body.memory.slice(-50).map(m => String(m).slice(0, 160)) : [];
  const lb = body && body.life && typeof body.life === 'object' ? body.life : null;
  const life = lb ? { days: Math.max(1, Math.min(9999, Number(lb.days) || 1)), stage: String(lb.stage || '').slice(0, 30), persona: String(lb.persona || '').slice(0, 120), yesterday: String(lb.yesterday || '').slice(0, 300) } : null;
  const prompt = systemPrompt(now, nowIso, agenda, null, lang, memory, life);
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
      const messages = [{ role: 'system', content: prompt }]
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
  const send = (out, meta) => {
    delete out.search; delete out.weather;
    if (!out.reply) out.reply = '…';
    out.meta = meta;
    res.status(200).json(out);
  };
  const fatal = r => (r.status === 400 && /api key/i.test(r.msg)) || r.status === 401 || r.status === 403;

  // Paso 1: el modelo contesta o decide que hay que buscar en internet (sin herramientas, rápido).
  let first = null;
  for (const model of MODELS) {
    const r = await callGemini(model, key, prompt, contents, false);
    if (r.ok) { first = { out: parse(r.text), model }; break; }
    errors.push(model + ':' + r.status + (r.msg ? ' ' + r.msg : ''));
    if (fatal(r)) break;
  }
  const PLACEY = /\b(reserv|resérv|prenot|mesa|tavol|pizzer|restaurant|ristorant|trattori|bar |aperitiv|farmac)/i;
  if (first && first.out.search && !first.out.weather && !(first.out.action) && PLACEY.test(message) && !/event|concier|concert|partid|risultat|resultad/i.test(message)) {
    const m = message.match(/\b(?:en|por|a|in|zona|cerca de|vicino a)\s+([A-ZÁÉÍÓÚ][\wÀ-ú' ]{2,30})/);
    first.out.action = { type: 'place', what: (message.match(/pizzer\w*|sushi|trattori\w*|restaurante|ristorante|bar|farmacia/i) || ['restaurante'])[0], area: m ? m[1].trim() : '' };
    first.out.reply = lang === 'it' ? 'Ti ho cercato qualche posto vero: prenota con un tocco dalla scheda.' : 'Te he buscado sitios reales: reserva, llama o escribe con un toque desde la tarjeta.';
    first.out.search = null;
  }
  if (first && first.out.action && first.out.action.type === 'place') { first.out.search = null; if (!first.out.reply) first.out.reply = 'Te he buscado sitios reales: reserva con un toque desde la tarjeta.'; }
  if (first && !first.out.search && first.out.reply) return send(first.out, { model: first.model, search: false });

  // Paso 2: busca de verdad (noticias y/o tiempo) y contesta con esos datos.
  if (first) {
    const q = first.out.search || message;
    const it = lang === 'it';
    const [news, weather] = await Promise.all([
      first.out.weather ? Promise.resolve('') : newsSearch(q, it),
      first.out.weather ? weatherSearch(first.out.weather) : Promise.resolve(''),
    ]);
    const found = [weather, news].filter(Boolean).join('\n');
    if (found) {
      const sPrompt = systemPrompt(now, nowIso, agenda, { q, found: found.slice(0, 3500) }, lang, memory, life);
      for (const model of MODELS) {
        const r = await callGemini(model, key, sPrompt, contents, false);
        if (r.ok) {
          const out = parse(r.text);
          if (out.reply) return send(out, { model, search: true, query: q, source: weather ? 'open-meteo' : 'google-news' });
        }
        errors.push(model + '+found:' + (r.ok ? 'empty' : r.status));
        if (!r.ok && fatal(r)) break;
      }
    } else errors.push('no_results:' + q);
    console.error('sea-bunny search failed:', errors.join(' | '));
    return send({
      reply: it ? 'Ho cercato "' + q + '" ma non ho trovato niente di chiaro. Provi a chiedermelo in un altro modo?'
                : 'He buscado "' + q + '" pero no he encontrado nada claro. ¿Me lo preguntas de otra forma?',
      emotion: 'confused', action: null,
    }, { search: false, failed: true, query: q });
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

// Prepara el contenido de una tarjeta-rutina de Sea Bunny.
// POST { kind: 'news' | 'topic', query, lang: 'es' | 'it' }
// -> { headline, items: [{ title, summary, url, source, when }] }
// Las noticias vienen de Google News (RSS, gratis y sin clave) y Gemini solo
// elige y resume: los enlaces salen siempre del RSS, nunca inventados.

const MODELS = (process.env.GEMINI_MODEL || 'gemini-flash-lite-latest,gemini-flash-latest')
  .split(',').map(s => s.trim()).filter(Boolean);

async function getText(url, ms = 7000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (SeaBunny)' } });
    return r.ok ? await r.text() : '';
  } catch { return ''; } finally { clearTimeout(t); }
}
const unxml = s => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

async function fetchNews(kind, query, lang) {
  const loc = lang === 'it' ? 'hl=it&gl=IT&ceid=IT:it' : 'hl=es&gl=ES&ceid=ES:es';
  const url = kind === 'news' && !query
    ? 'https://news.google.com/rss?' + loc
    : 'https://news.google.com/rss/search?q=' + encodeURIComponent(query + ' when:3d') + '&' + loc;
  const xml = await getText(url);
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = tag => unxml((m[1].match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>')) || [])[1]);
    let title = get('title');
    const source = get('source') || (title.match(/ - ([^-]+)$/) || [])[1] || '';
    if (source) title = title.replace(new RegExp('\\s*-\\s*' + source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), '');
    const d = new Date(get('pubDate'));
    out.push({ title, url: get('link'), source, t: isNaN(d) ? 0 : d.getTime() });
    if (out.length >= 25) break;
  }
  // Portada: se respeta el orden de Google (importancia). Temas: lo más reciente primero.
  if (!(kind === 'news' && !query)) out.sort((a, b) => b.t - a.t);
  return out.filter(x => x.title && /^https?:\/\//.test(x.url));
}

async function gemini(key, prompt) {
  for (const model of MODELS) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }),
      });
      if (!r.ok) continue;
      const data = await r.json();
      const text = ((data.candidates || [])[0]?.content?.parts || []).map(p => p.text || '').join('');
      return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    } catch { /* siguiente modelo */ } finally { clearTimeout(t); }
  }
  return null;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'method_not_allowed' }); return; }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const kind = body && body.kind === 'topic' ? 'topic' : 'news';
  const query = String((body && body.query) || '').slice(0, 160);
  const lang = body && body.lang === 'it' ? 'it' : 'es';
  const ask = String((body && body.ask) || '').slice(0, 240);
  const news = await fetchNews(kind, query, lang);
  if (!news.length) { res.status(200).json({ headline: '', items: [], error: 'no_results' }); return; }

  const pool = news.slice(0, 18);
  const fallback = () => ({ headline: pool[0].title, items: pool.slice(0, 5).map(n => ({ title: n.title, summary: '', url: n.url, source: n.source, when: n.t })) });
  const key = process.env.GEMINI_API_KEY;
  if (!key) { res.status(200).json(fallback()); return; }

  const list = pool.map((n, i) => `${i}. ${n.title} (${n.source})`).join('\n');
  const prompt = `Eres Sea Bunny, el asistente personal de un diseñador que vive en Milán. Prepara su tarjeta ${kind === 'news' ? '"Noticias del día"' : `de novedades sobre "${query}"`}.
Titulares disponibles (los más recientes primero):
${list}

${kind === 'topic' && ask ? `LO QUE QUIERE SABER EXACTAMENTE: «${ask}».
Primero escribe "answer": 1-3 frases que le respondan DIRECTAMENTE a eso usando solo los titulares (si pide un resultado, da el marcador y contra quién; si pide cuándo, da la fecha). Si los titulares no lo dicen, dilo con sinceridad ("Hoy no he encontrado…") y cuenta lo más cercano. Nada de rodeos ni saludos.
Luego elige como mucho 5 noticias que sirvan para ESO (no noticias sueltas del tema); si solo 1 o 2 sirven, pon solo esas.
` : ''}Elige las 5 noticias más importantes del día (prioriza actualidad, política, economía, sociedad, ciencia y deportes; evita curiosidades y publirreportajes) e interesantes${kind === 'topic' ? ' que de verdad traten sobre "' + query + '"' : ''}, sin repetir la misma historia.
Para cada una escribe un resumen de una frase clara (máx. 22 palabras) basado SOLO en el titular; no inventes datos.
Escribe en ${lang === 'it' ? 'italiano' : 'español'}.
Responde SOLO con JSON: {"answer": "${kind === 'topic' && ask ? 'respuesta directa' : ''}", "headline": "frase corta que resume lo más importante (máx. 12 palabras, sin saludos)", "items": [{"i": número, "summary": "…"}]}`;
  const ai = await gemini(key, prompt);
  if (!ai || !Array.isArray(ai.items)) { res.status(200).json(fallback()); return; }
  const items = ai.items
    .map(x => ({ n: pool[Number(x.i)], summary: String(x.summary || '').slice(0, 240) }))
    .filter(x => x.n)
    .slice(0, 6)
    .map(x => ({ title: x.n.title, summary: x.summary, url: x.n.url, source: x.n.source, when: x.n.t }));
  res.status(200).json({ answer: String(ai.answer || '').slice(0, 400), headline: String(ai.headline || '').slice(0, 120) || items[0]?.title || '', items: items.length ? items : fallback().items });
};

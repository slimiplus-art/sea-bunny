// Busca sitios reales cerca de una zona con OpenStreetMap (gratis, sin clave).
// POST { what: "pizzería", area: "Navigli", city: "Milano" }
// -> { area, places: [{ name, address, phone, website, lat, lon, dist }] }

const UA = 'SeaBunny/1.0 (https://sea-bunny.vercel.app)';

async function getJSON(url, opts = {}, ms = 9000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, Object.assign({ signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: 'application/json' } }, opts));
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}

// Palabras de la petición -> etiquetas de OpenStreetMap
const KINDS = [
  { re: /pizz/i, amenity: 'restaurant', cuisine: 'pizza' },
  { re: /sushi|japon|giappon/i, amenity: 'restaurant', cuisine: 'sushi|japanese' },
  { re: /hamburgues|burger/i, amenity: 'fast_food|restaurant', cuisine: 'burger' },
  { re: /chin|cines/i, amenity: 'restaurant', cuisine: 'chinese' },
  { re: /indi/i, amenity: 'restaurant', cuisine: 'indian' },
  { re: /mexic|messic/i, amenity: 'restaurant', cuisine: 'mexican' },
  { re: /vegan|vegetar/i, amenity: 'restaurant', diet: true },
  { re: /helad|gelat/i, amenity: 'ice_cream' },
  { re: /caf[eé]|desayun|colazion|brunch/i, amenity: 'cafe' },
  { re: /bar|copa|aperitiv|cocktail/i, amenity: 'bar|pub' },
  { re: /cine|cinema/i, amenity: 'cinema' },
  { re: /gimnas|palestra|gym/i, leisure: 'fitness_centre' },
  { re: /farmac/i, amenity: 'pharmacy' },
  { re: /super|mercado|spesa/i, shop: 'supermarket' },
];

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'method_not_allowed' }); return; }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const what = String((body && body.what) || 'restaurante').slice(0, 60);
  const area = String((body && body.area) || '').slice(0, 80);
  const city = String((body && body.city) || 'Milano').slice(0, 60);

  // 1) Dónde: la zona dentro de la ciudad
  const q = encodeURIComponent((area ? area + ', ' : '') + city);
  const geo = await getJSON(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`);
  const g = geo && geo[0];
  if (!g) { res.status(200).json({ area: area || city, places: [], error: 'no_area' }); return; }
  const lat = Number(g.lat), lon = Number(g.lon);
  const radius = area ? 1200 : 3000;

  // 2) Qué: sitios de ese tipo alrededor
  const k = KINDS.find(x => x.re.test(what)) || { amenity: 'restaurant' };
  const sel = [];
  const around = `(around:${radius},${lat},${lon})`;
  if (k.amenity) {
    let f = `["amenity"~"^(${k.amenity})$"]`;
    if (k.cuisine) f += `["cuisine"~"${k.cuisine}",i]`;
    if (k.diet) f += `["diet:vegetarian"~"yes|only"]`;
    sel.push(`node${f}${around};way${f}${around};`);
  }
  if (k.leisure) sel.push(`node["leisure"="${k.leisure}"]${around};way["leisure"="${k.leisure}"]${around};`);
  if (k.shop) sel.push(`node["shop"="${k.shop}"]${around};way["shop"="${k.shop}"]${around};`);
  // Varios servidores gratuitos: el principal bloquea a veces los servidores en la nube.
  const MIRRORS = [
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];
  const ask = async (sels) => {
    const query = `[out:json][timeout:12];(${sels.join('')});out center 60;`;
    for (const url of MIRRORS) {
      const d = await getJSON(url, {
        method: 'POST', body: 'data=' + encodeURIComponent(query),
        headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
      }, 12000);
      if (d && Array.isArray(d.elements)) return d;
    }
    return null;
  };
  let data = await ask(sel);
  // Si con la cocina exacta no sale nada, probamos por nombre (p. ej. "Pizzeria …")
  if (k.cuisine && !(data && data.elements && data.elements.length)) {
    const word = (what.match(/pizz|sushi|burger|ramen/i) || [what.split(' ')[0]])[0];
    data = await ask([`node["amenity"~"^(restaurant|fast_food)$"]["name"~"${word.replace(/"/g, '')}",i]${around};`]);
  }

  const R = 6371e3, rad = d => d * Math.PI / 180;
  const dist = (a, b) => {
    const dLa = rad(b.lat - a.lat), dLo = rad(b.lon - a.lon);
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };
  const places = ((data && data.elements) || [])
    .map(e => {
      const t = e.tags || {};
      const p = { lat: e.lat || (e.center && e.center.lat), lon: e.lon || (e.center && e.center.lon) };
      if (!t.name || !p.lat) return null;
      const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
      return {
        name: t.name,
        address: street || t['addr:city'] || '',
        phone: (t.phone || t['contact:phone'] || '').split(';')[0].trim(),
        website: (t.website || t['contact:website'] || '').split(';')[0].trim(),
        lat: p.lat, lon: p.lon,
        dist: Math.round(dist({ lat, lon }, p)),
        // los que tienen web o teléfono primero: se pueden reservar
        score: (t.website || t['contact:website'] ? 2 : 0) + (t.phone || t['contact:phone'] ? 2 : 0) + (t.opening_hours ? 1 : 0),
      };
    })
    .filter(Boolean)
    .sort((a, b) => (b.score - a.score) || (a.dist - b.dist))
    .slice(0, 5)
    .sort((a, b) => a.dist - b.dist)
    .map(({ score, ...p }) => p);

  res.status(200).json({ area: area || city, places });
};

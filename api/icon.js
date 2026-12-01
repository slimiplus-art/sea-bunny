// Genera el icono PNG de Sea Bunny (192 o 512 px) sin dependencias,
// para que Android permita instalar la app en la pantalla de inicio.
const zlib = require('zlib');

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const rad = d => d * Math.PI / 180;

// Formas en coordenadas del personaje (400x360), igual que el SVG de la app
function ellipse(cx, cy, rx, ry, rot, color, alpha = 1) {
  const c = Math.cos(-rad(rot)), s = Math.sin(-rad(rot));
  return { color: typeof color === 'string' ? hex(color) : color, alpha,
    hit: (x, y) => { const dx = x - cx, dy = y - cy; const u = dx * c - dy * s, v = dx * s + dy * c; return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1; } };
}
function attached(bx, by, rot, ox, oy, rx, ry, color) {
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  return ellipse(bx + ox * c - oy * s, by + ox * s + oy * c, rx, ry, rot, color);
}
const shapes = [];
[-152, -126, -100, -74, -48].forEach(a => shapes.push(attached(130, 164, a, 0, -34, 17, 36, '#F59A3E')));
shapes.push(attached(172, 142, -14, 0, -42, 21, 48, '#5E453F'));
shapes.push(attached(238, 138, 10, 0, -42, 21, 48, '#5E453F'));
const body = { body: true, hit: (x, y) => y <= 330 && ((x - 201) ** 2) / (136 ** 2) + ((y - 238) ** 2) / (118 ** 2) <= 1 };
shapes.push(body);
[[92, 232, 4.2], [106, 206, 3.6], [86, 260, 3.8], [118, 248, 3], [100, 284, 3.4], [306, 212, 3]]
  .forEach(([x, y, r]) => shapes.push(ellipse(x, y, r, r, 0, '#5A4545')));
shapes.push(ellipse(160, 250, 15, 8, 0, '#F4A6B2', .5));
shapes.push(ellipse(276, 248, 15, 8, 0, '#F4A6B2', .5));
shapes.push(ellipse(180, 222, 11.5, 13.5, 0, '#1C1514'));
shapes.push(ellipse(254, 220, 11.5, 13.5, 0, '#1C1514'));
shapes.push(ellipse(176.4, 217, 3.7, 3.7, 0, '#FFFFFF'));
shapes.push(ellipse(250.4, 215, 3.7, 3.7, 0, '#FFFFFF'));
shapes.push({ color: hex('#7A4E48'), alpha: 1, hit: (x, y) => x >= 212 && x <= 222 && y >= 242.3 && y <= 245.7 });

const LIGHT = hex('#FFFAF2'), DARK = hex('#E0C9AA');
function sample(x, y) {
  let col = [0, 0, 0];
  for (const sh of shapes) {
    if (!sh.hit(x, y)) continue;
    let c = sh.color, a = sh.alpha;
    if (sh.body) {
      const t = Math.min(1, Math.hypot(x - 150, y - 170) / 250);
      c = LIGHT.map((v, i) => v + (DARK[i] - v) * t); a = 1;
    }
    col = col.map((v, i) => v + (c[i] - v) * a);
  }
  return col;
}

const cache = {};
function render(size) {
  if (cache[size]) return cache[size];
  const rgb = Buffer.alloc(size * size * 3);
  const scale = 400 / (size * 0.86);          // el personaje ocupa ~86% del ancho
  const offX = (size - 400 / scale) / 2, offY = (size - 360 / scale) / 2 + size * .02;
  const ss = [.25, .75];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0;
      for (const sy of ss) for (const sx of ss) {
        const c = sample((px + sx - offX) * scale, (py + sy - offY) * scale);
        r += c[0]; g += c[1]; b += c[2];
      }
      const i = (py * size + px) * 3;
      rgb[i] = r / 4; rgb[i + 1] = g / 4; rgb[i + 2] = b / 4;
    }
  }
  return (cache[size] = png(size, size, rgb));
}

module.exports = (req, res) => {
  const size = String(req.query && req.query.size) === '512' ? 512 : 192;
  const buf = render(size);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
  res.status(200).send(buf);
};

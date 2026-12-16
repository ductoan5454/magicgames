#!/usr/bin/env node
// Builds every Magic Games Original into games/dist/<slug>/<version>/ (index.html, game.js, thumb.svg)
// plus games/dist/manifest.json. Bundles are content-hashed in the manifest for cache busting/integrity.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'games/originals/src');
const outDir = join(root, 'games/dist');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function thumb(m) {
  const a = m.accent;
  const motifs = {
    serpent: `<path d="M60 250 C120 180 180 300 240 230 S360 160 420 220" stroke="${a}" stroke-width="34" fill="none" stroke-linecap="round"/><circle cx="420" cy="220" r="24" fill="#C4B5FD"/><circle cx="150" cy="120" r="16" fill="#F59E0B"/>`,
    runes: [0, 1, 2].map((i) => `<rect x="${70 + i * 125}" y="95" width="105" height="140" rx="14" fill="${i === 1 ? '#1E2547' : a}"/>`).join('') + `<polygon points="242,130 275,190 209,190" stroke="#06B6D4" stroke-width="6" fill="none"/>`,
    tiles: [...Array(9)].map((_, i) => i === 8 ? '' : `<rect x="${130 + (i % 3) * 82}" y="${50 + Math.floor(i / 3) * 82}" width="74" height="74" rx="10" fill="${a}"/><text x="${167 + (i % 3) * 82}" y="${98 + Math.floor(i / 3) * 82}" font-size="34" font-family="sans-serif" font-weight="800" fill="#fff" text-anchor="middle">${i + 1}</text>`).join(''),
    merge: [[1, '#7C3AED'], [2, '#06B6D4'], [3, '#22C55E'], [4, a]].map(([n, c], i) => `<rect x="${60 + i * 95}" y="110" width="85" height="85" rx="12" fill="${c}"/><text x="${102 + i * 95}" y="166" font-size="40" font-family="sans-serif" font-weight="800" fill="#fff" text-anchor="middle">${n}</text>`).join(''),
    grid: [...Array(30)].map((_, i) => `<rect x="${95 + (i % 6) * 50}" y="${40 + Math.floor(i / 6) * 50}" width="44" height="44" rx="6" fill="${[3, 8, 14, 21].includes(i) ? '#1E2547' : '#312E81'}"/>`).join('') + `<polygon points="270,105 290,128 270,151 250,128" fill="#06B6D4"/><text x="170" y="182" font-size="30" font-family="sans-serif" font-weight="800" fill="${a}" text-anchor="middle">2</text>`,
    bricks: [...Array(18)].map((_, i) => `<rect x="${55 + (i % 6) * 64}" y="${45 + Math.floor(i / 6) * 32}" width="58" height="24" rx="5" fill="${['#8B5CF6', '#06B6D4', '#F59E0B'][Math.floor(i / 6)]}"/>`).join('') + `<circle cx="260" cy="210" r="12" fill="#FEF3C7"/><rect x="200" y="255" width="110" height="14" rx="7" fill="${a}"/>`,
    cards: [[0, '♠', '#0F172A', -12], [1, '♥', '#DC2626', 0], [2, '♣', '#0F172A', 12]].map(([i, g, c, r]) => `<g transform="rotate(${r} ${180 + i * 60} 230)"><rect x="${130 + i * 60}" y="70" width="110" height="155" rx="12" fill="#F8FAFC" stroke="${a}" stroke-width="4"/><text x="${185 + i * 60}" y="168" font-size="58" font-family="sans-serif" fill="${c}" text-anchor="middle">${g}</text></g>`).join('') + `<rect x="40" y="80" width="80" height="112" rx="10" fill="#4C1D95" stroke="#C4B5FD" stroke-width="3"/>`,
    potions: [...Array(15)].map((_, i) => { const c = ['#EF4444', '#3B82F6', '#22C55E', a, '#A855F7'][(i * 2 + Math.floor(i / 5)) % 5]; const x = 120 + (i % 5) * 60, y = 70 + Math.floor(i / 5) * 62; return `<rect x="${x - 6}" y="${y - 6}" width="56" height="56" rx="10" fill="#1A2142"/><circle cx="${x + 22}" cy="${y + 22}" r="20" fill="${c}"/><ellipse cx="${x + 15}" cy="${y + 14}" rx="6" ry="3.5" fill="rgba(255,255,255,0.4)"/>`; }).join(''),
    garden: `<rect x="130" y="40" width="220" height="220" rx="14" fill="#14361F"/>` + [...Array(25)].map((_, i) => { const on = [0, 1, 2, 5, 7, 10, 11, 12, 13, 14, 18, 23].includes(i); return `<rect x="${140 + (i % 5) * 41}" y="${50 + Math.floor(i / 5) * 41}" width="37" height="37" rx="7" fill="${on ? ['#F472B6', '#FACC15', a, '#38BDF8'][i % 4] : '#1C4A2A'}"/>`; }).join('') + `<rect x="80" y="110" width="30" height="30" rx="6" fill="#FB923C"/><rect x="80" y="144" width="30" height="30" rx="6" fill="#FB923C"/><rect x="370" y="127" width="30" height="30" rx="6" fill="#A78BFA"/><rect x="404" y="127" width="30" height="30" rx="6" fill="#A78BFA"/>`,
    bubbles: [...Array(26)].map((_, i) => { const r = Math.floor(i / 7), c = i % 7, cols = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7']; return r > 3 ? '' : `<circle cx="${96 + c * 48 + (r % 2) * 24}" cy="${40 + r * 42}" r="22" fill="${cols[(c + r * 2) % 5]}"/><circle cx="${89 + c * 48 + (r % 2) * 24}" cy="${32 + r * 42}" r="6" fill="#fff" opacity="0.55"/>`; }).join('') + `<circle cx="240" cy="232" r="24" fill="${a}"/><circle cx="232" cy="224" r="7" fill="#fff" opacity="0.6"/><path d="M240 232 L300 150" stroke="#fff" stroke-width="3" stroke-dasharray="6 8" opacity="0.7"/>`,
    temple: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0], [3, 1, 0], [0.5, 0.5, 1], [1.5, 0.5, 1], [2.5, 0.5, 1], [1, 0.5, 2], [2, 0.5, 2]].map(([x, y, z], i) => { const px = 112 + x * 66 - z * 8, py = 58 + y * 84 - z * 8, g = ['#F87171', '#60A5FA', '#34D399', '#FBBF24', '#C084FC'][i % 5]; return `<rect x="${px + 6}" y="${py + 6}" width="60" height="78" rx="9" fill="#3B2F1E"/><rect x="${px}" y="${py}" width="60" height="78" rx="9" fill="#F5EBD3"/><rect x="${px + 7}" y="${py + 9}" width="46" height="60" rx="6" fill="#2B2140"/><circle cx="${px + 30}" cy="${py + 39}" r="13" fill="${g}"/>`; }).join(''),
    nebula: `<circle cx="340" cy="90" r="110" fill="#A855F7" opacity="0.25"/>` + [[150, 70, '#F472B6'], [250, 50, '#22D3EE'], [340, 95, '#FBBF24'], [200, 120, '#F472B6']].map(([x, y, c]) => `<path d="M${x} ${y + 16} L${x + 16} ${y - 8} L${x + 6} ${y - 3} L${x} ${y - 13} L${x - 6} ${y - 3} L${x - 16} ${y - 8} Z" fill="${c}"/>`).join('') + `<rect x="236" y="150" width="4" height="16" fill="#A5F3FC"/><rect x="236" y="120" width="4" height="16" fill="#A5F3FC"/><path d="M238 182 L262 228 L238 218 L214 228 Z" fill="#C4B5FD"/><ellipse cx="238" cy="204" rx="5" ry="9" fill="#22D3EE"/><path d="M232 230 L238 248 L244 230 Z" fill="#F97316"/>`,
    sudoku: `<rect x="150" y="30" width="180" height="180" rx="10" fill="#141032"/>` + [...Array(9)].map((_, i) => { const v = [5, 0, 3, 0, 7, 0, 9, 1, 0][i]; return `<rect x="${154 + (i % 3) * 58}" y="${34 + Math.floor(i / 3) * 58}" width="56" height="56" fill="${i === 4 ? '#6D28D9' : '#1A1540'}"/>${v ? `<text x="${182 + (i % 3) * 58}" y="${72 + Math.floor(i / 3) * 58}" font-size="30" font-family="sans-serif" font-weight="800" fill="${i === 7 ? '#67E8F9' : '#E9D5FF'}" text-anchor="middle">${v}</text>` : ''}`; }).join('') + `<rect x="150" y="30" width="180" height="180" rx="10" fill="none" stroke="#A78BFA" stroke-width="3"/>`,
    runner: `<path d="M150 270 L215 110 H265 L330 270 Z" fill="#1E2150"/><path d="M198 270 L232 110 M282 270 L248 110" stroke="#A78BFA" stroke-width="3"/><rect x="250" y="150" width="34" height="34" fill="#7C3AED"/><rect x="198" y="180" width="40" height="10" fill="#F43F5E"/><circle cx="240" cy="235" r="30" fill="${a}" opacity="0.45"/><circle cx="240" cy="235" r="14" fill="#F8FAFC"/><path d="M240 92 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2z" fill="#FACC15"/>`,
    flasks: [['#EF4444', '#3B82F6', '#EF4444', '#22C55E'], ['#3B82F6', '#EAB308', '#22C55E', '#3B82F6'], ['#EAB308', '#EF4444', '#EAB308', '#22C55E'], []].map((layers, i) => `<rect x="${92 + i * 80}" y="60" width="56" height="190" rx="24" fill="#1E293B" stroke="#CBD5E1" stroke-width="4"/>` + layers.map((c, k) => `<rect x="${98 + i * 80}" y="${200 - k * 44}" width="44" height="40" rx="${k ? 6 : 18}" fill="${c}"/>`).join('')).join(''),
    caro: `<rect x="120" y="22" width="240" height="240" rx="12" fill="#F5E9D3"/>` + [...Array(7)].map((_, k) => `<path d="M${120 + k * 40} 22 V262 M120 ${22 + k * 40} H360" stroke="#94A3B8" stroke-width="2"/>`).join('') + [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]].map(([c, r]) => `<path d="M${128 + c * 40 + 2} ${30 + r * 40 + 2} l20 20 m0 -20 l-20 20" stroke="#DC2626" stroke-width="7" stroke-linecap="round"/>`).join('') + [[3, 0], [4, 1], [0, 3], [2, 4], [5, 2]].map(([c, r]) => `<circle cx="${140 + c * 40}" cy="${42 + r * 40}" r="12" stroke="#1D4ED8" stroke-width="6" fill="none"/>`).join(''),
    blocks: `<rect x="160" y="20" width="160" height="250" rx="10" fill="#0E1430"/>` + [[0, 7, 0], [1, 7, 0], [2, 7, 0], [3, 7, 1], [4, 7, 1], [5, 7, 2], [6, 7, 2], [0, 6, 3], [1, 6, 3], [5, 6, 2], [6, 6, 4], [0, 5, 4], [6, 5, 4], [6, 4, 4], [2, 1, 5], [3, 1, 5], [3, 2, 5], [4, 2, 5]].map(([x, y, c]) => `<rect x="${164 + x * 22}" y="${96 + y * 22}" width="20" height="20" rx="4" fill="${['#22D3EE', '#FACC15', '#C084FC', '#4ADE80', '#F87171', a][c]}"/>`).join(''),
    gemlines: `<rect x="130" y="30" width="220" height="220" rx="12" fill="#10163A"/>` + [...Array(25)].map((_, i) => `<rect x="${134 + (i % 5) * 43}" y="${34 + Math.floor(i / 5) * 43}" width="41" height="41" rx="6" fill="${(i + Math.floor(i / 5)) % 2 ? '#1A2150' : '#1D2558'}"/>`).join('') + [[0, 4, a], [1, 3, a], [2, 2, a], [3, 1, a], [4, 0, a], [0, 1, '#EF4444'], [3, 3, '#22C55E'], [1, 0, '#FACC15'], [4, 3, '#A855F7']].map(([x, y, c]) => `<circle cx="${155 + x * 43}" cy="${55 + y * 43}" r="16" fill="${c}"/><circle cx="${149 + x * 43}" cy="${49 + y * 43}" r="5" fill="#fff" opacity="0.6"/>`).join(''),
    pairlink: [...Array(15)].map((_, i) => { const x = 110 + (i % 5) * 54, y = 50 + Math.floor(i / 5) * 62; const hl = i === 0 || i === 13; return `<rect x="${x}" y="${y}" width="50" height="56" rx="9" fill="${hl ? '#FFFFFF' : ['#FDE68A', '#FBCFE8', '#BBF7D0', '#BAE6FD', '#DDD6FE'][(i * 3) % 5]}" stroke="${hl ? a : 'none'}" stroke-width="4"/><circle cx="${x + 25}" cy="${y + 26}" r="13" fill="${['#B45309', '#BE185D', '#15803D', '#0369A1', '#6D28D9'][(i * 2) % 5]}" opacity="0.8"/>`; }).join('') + `<path d="M135 78 V30 H352 V202 H335" stroke="${a}" stroke-width="5" fill="none" stroke-linejoin="round"/>`,
    wordguess: [['M', 0], ['A', 1], ['G', 2], ['I', 0], ['C', 0]].map(([ch, m], i) => `<rect x="${95 + i * 60}" y="70" width="52" height="52" rx="8" fill="${['#0891B2', '#D97706', '#1F2937'][m]}"/><text x="${121 + i * 60}" y="106" font-size="30" font-family="sans-serif" font-weight="800" fill="#fff" text-anchor="middle">${ch}</text>`).join('') + [...Array(5)].map((_, i) => `<rect x="${95 + i * 60}" y="130" width="52" height="52" rx="8" fill="#151B33" stroke="#2A3366" stroke-width="2"/>`).join(''),
    oanquan: `<rect x="40" y="80" width="400" height="150" rx="40" fill="#6B4423"/><path d="M110 88 A70 67 0 0 0 110 222 Z" fill="#D9B382"/><path d="M370 88 A70 67 0 0 1 370 222 Z" fill="#D9B382"/>` + [...Array(10)].map((_, i) => `<rect x="${114 + (i % 5) * 52}" y="${88 + Math.floor(i / 5) * 68}" width="48" height="64" rx="8" fill="#E8C99B"/>` + [0, 1, 2].map((k) => `<circle cx="${126 + (i % 5) * 52 + k * 12}" cy="${112 + Math.floor(i / 5) * 68 + (k % 2) * 14}" r="5" fill="#334155"/>`).join('')).join('') + `<circle cx="88" cy="155" r="14" fill="#7C2D12"/><circle cx="392" cy="155" r="14" fill="#7C2D12"/>`,
    xiangqi: `<rect x="110" y="25" width="260" height="235" rx="10" fill="#E9C98F"/>` + [...Array(5)].map((_, k) => `<path d="M130 ${45 + k * 48} H350" stroke="#6B3F1D" stroke-width="2"/>`).join('') + [...Array(5)].map((_, k) => `<path d="M${130 + k * 55} 45 V237" stroke="#6B3F1D" stroke-width="2"/>`).join('') + [[185, 93, '#B91C1C', '炮'], [240, 141, '#111827', '馬'], [295, 189, '#B91C1C', '俥'], [130, 237, '#B91C1C', '帥'], [350, 45, '#111827', '將']].map(([x, y, c, ch]) => `<circle cx="${x}" cy="${y}" r="21" fill="#F8EBD0" stroke="${c}" stroke-width="3"/><text x="${x}" y="${y + 8}" font-size="22" font-weight="800" fill="${c}" text-anchor="middle">${ch}</text>`).join(''),
    chess: `<rect x="130" y="25" width="220" height="220" rx="8" fill="#3B2A1A"/>` + [...Array(25)].map((_, i) => `<rect x="${140 + (i % 5) * 40}" y="${35 + Math.floor(i / 5) * 40}" width="40" height="40" fill="${(i % 5 + Math.floor(i / 5)) % 2 ? '#B58863' : '#F0D9B5'}"/>`).join('') + [[1, 1, '♛', '#111827'], [3, 0, '♚', '#111827'], [2, 3, '♞', '#fff'], [0, 4, '♜', '#fff'], [4, 3, '♝', '#fff']].map(([c, r, g, f]) => `<text x="${160 + c * 40}" y="${66 + r * 40}" font-size="34" text-anchor="middle" fill="${f}" stroke="${f === '#fff' ? '#1F2937' : '#F8FAFC'}" stroke-width="1.5">${g}</text>`).join(''),
    tienlen: `<rect x="60" y="30" width="360" height="230" rx="40" fill="#14532D"/>` + [['3', '♠', '#111827', -18], ['4', '♦', '#DC2626', -6], ['5', '♣', '#111827', 6], ['6', '♥', '#DC2626', 18]].map(([r, su, col, rot], i) => `<g transform="rotate(${rot} ${190 + i * 34} 230)"><rect x="${160 + i * 34}" y="80" width="70" height="100" rx="8" fill="#fff" stroke="#CBD5E1"/><text x="${168 + i * 34}" y="104" font-size="22" font-weight="800" fill="${col}">${r}</text><text x="${195 + i * 34}" y="160" font-size="34" text-anchor="middle" fill="${col}">${su}</text></g>`).join(''),
    cave: `<path d="M0 0 H480 V70 C400 110 330 40 260 80 S120 50 60 95 L0 110 Z" fill="#312E81" stroke="#8B5CF6" stroke-width="4"/><path d="M0 276 V210 C80 190 150 240 230 205 S380 230 480 190 V276 Z" fill="#312E81" stroke="#8B5CF6" stroke-width="4"/><polygon points="330,120 345,150 330,180 315,150" fill="#22D3EE"/><circle cx="420" cy="140" r="7" fill="#FDE68A"/><circle cx="150" cy="150" r="30" fill="${a}" opacity="0.35"/><circle cx="150" cy="150" r="14" fill="#F8FAFC"/>`,
  };
  // Deterministic star field per game so thumbnails differ but rebuilds are byte-identical.
  let seed = [...m.slug].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const stars = [...Array(26)].map(() => `<circle cx="${(rnd() * 480).toFixed(1)}" cy="${(rnd() * 270).toFixed(1)}" r="${(0.6 + rnd() * 1.4).toFixed(2)}" fill="#fff" opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320" width="480" height="320" role="img" aria-label="${esc(m.title)}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#070812"/><stop offset="1" stop-color="#1A1040"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="${a}" stop-opacity="0.55"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
<radialGradient id="rim" cx="0.5" cy="0.5" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070812" stop-opacity="0"/><stop offset="1" stop-color="#070812" stop-opacity="0.92"/></linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="#06B6D4"/></linearGradient></defs>
<rect width="480" height="320" fill="url(#bg)"/><rect width="480" height="320" fill="url(#glow)"/>${stars}${motifs[m.motif] ?? ''}
<rect width="480" height="320" fill="url(#rim)"/><rect x="0" y="238" width="480" height="82" fill="url(#fade)"/>
<rect x="20" y="284" width="44" height="4" rx="2" fill="url(#bar)"/>
<text x="20" y="274" font-size="26" font-family="'Exo 2', 'Segoe UI', sans-serif" font-weight="900" fill="#F8FAFC">${esc(m.title)}</text></svg>`;
}

function html(m) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>${esc(m.title)} – Magic Games</title>
<style>html,body{margin:0;height:100%;background:#0B1020}noscript{color:#fff;font-family:sans-serif}</style>
</head><body><noscript>This game needs JavaScript.</noscript><script src="game.js"></script></body></html>`;
}

await rm(outDir, { recursive: true, force: true });
const manifest = [];
for (const slug of (await readdir(srcDir)).sort()) {
  const m = JSON.parse(await readFile(join(srcDir, slug, 'game.json'), 'utf8'));
  const dest = join(outDir, slug, m.version);
  await mkdir(dest, { recursive: true });
  const res = await build({
    entryPoints: [join(srcDir, slug, 'main.ts')], bundle: true, minify: true, format: 'iife', target: ['es2020'],
    write: false, legalComments: 'none', logLevel: 'warning',
  });
  const js = res.outputFiles[0].contents;
  await writeFile(join(dest, 'game.js'), js);
  await writeFile(join(dest, 'index.html'), html(m));
  await writeFile(join(dest, 'thumb.svg'), thumb(m));
  const hash = createHash('sha256').update(js).digest('hex');
  manifest.push({ slug, version: m.version, entry: `${slug}/${m.version}/index.html`, thumbnail: `${slug}/${m.version}/thumb.svg`, sha256: hash, bytes: js.length });
  console.log(`built ${slug}@${m.version} (${(js.length / 1024).toFixed(1)} KiB)`);
}
await writeFile(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

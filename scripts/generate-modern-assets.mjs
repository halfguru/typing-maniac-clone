#!/usr/bin/env node
/**
 * Generates the modern HD vector backgrounds in `public/assets/modern/`.
 * Run from anywhere with: `node scripts/generate-modern-assets.mjs`.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'assets', 'modern');
mkdirSync(OUT, { recursive: true });

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BOOK_PALETTES = [
  ['#1d5c63', '#2d8a8a', '#0f3038'],
  ['#7a2e2a', '#b04a38', '#431713'],
  ['#2c4a6e', '#4d7aa8', '#16263c'],
  ['#8a5a24', '#cf9338', '#4a2d10'],
  ['#3f5a3c', '#6a8f55', '#1e2e1d'],
  ['#5b3a6e', '#8d63a8', '#2d1b38'],
  ['#7b4527', '#b87345', '#3e2010'],
  ['#244b55', '#3f7f85', '#10262c'],
];

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function shelfUnit(rng, x, y, w, h, shelves) {
  const parts = [];
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="url(#wood)" stroke="#160d09" stroke-width="2"/>`,
  );
  parts.push(
    `<rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="7" fill="#0a0b0d" opacity="0.72"/>`,
  );
  const shelfH = (h - 14) / shelves;
  for (let s = 0; s < shelves; s += 1) {
    const sy = y + 8 + s * shelfH;
    const baseY = sy + shelfH - 8;
    let bx = x + 9;
    while (bx < x + w - 14) {
      const bw = 7 + rng() * 9;
      if (bx + bw > x + w - 9) break;
      const bh = shelfH * (0.42 + rng() * 0.36);
      const [c1, c2, c3] = pick(rng, BOOK_PALETTES);
      const lean = rng() < 0.12 ? -3 - rng() * 5 : 0;
      parts.push(
        `<g transform="rotate(${lean.toFixed(1)} ${(bx + bw / 2).toFixed(1)} ${baseY.toFixed(1)})">` +
          `<rect x="${bx.toFixed(1)}" y="${(baseY - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="${c1}"/>` +
          `<rect x="${(bx + bw * 0.72).toFixed(1)}" y="${(baseY - bh).toFixed(1)}" width="${(bw * 0.18).toFixed(1)}" height="${bh.toFixed(1)}" fill="${c3}" opacity="0.8"/>` +
          `<rect x="${bx.toFixed(1)}" y="${(baseY - bh + 2).toFixed(1)}" width="${bw.toFixed(1)}" height="2.5" fill="${c2}" opacity="0.85"/>` +
          `<rect x="${bx.toFixed(1)}" y="${(baseY - bh * 0.58).toFixed(1)}" width="${bw.toFixed(1)}" height="2" fill="${c2}" opacity="0.55"/>` +
          `</g>`,
      );
      bx += bw + 1 + rng() * 3;
    }
    parts.push(
      `<rect x="${x + 3}" y="${(baseY + 1).toFixed(1)}" width="${w - 6}" height="7" rx="2" fill="#3a2114" stroke="#160d09" stroke-width="1"/>`,
    );
    parts.push(
      `<rect x="${x + 5}" y="${(baseY + 1.5).toFixed(1)}" width="${w - 10}" height="2" rx="1" fill="#8a5a32" opacity="0.45"/>`,
    );
  }
  return parts.join('');
}

function bookStack(rng, cx, baseY, width, count, opacity = 1) {
  const parts = [];
  let y = baseY;
  for (let i = 0; i < count; i += 1) {
    const th = 7 + rng() * 4;
    const w = width * (0.68 + rng() * 0.34);
    const x = cx - w / 2 + (rng() - 0.5) * width * 0.18;
    const [c1, c2, c3] = pick(rng, BOOK_PALETTES);
    parts.push(
      `<g opacity="${opacity}">` +
        `<rect x="${(x + 2).toFixed(1)}" y="${(y - th - 1).toFixed(1)}" width="${w.toFixed(1)}" height="${th.toFixed(1)}" rx="2" fill="#030708" opacity="0.5"/>` +
        `<rect x="${x.toFixed(1)}" y="${(y - th).toFixed(1)}" width="${w.toFixed(1)}" height="${th.toFixed(1)}" rx="2.2" fill="${c3}"/>` +
        `<rect x="${x.toFixed(1)}" y="${(y - th).toFixed(1)}" width="${w.toFixed(1)}" height="${(th * 0.42).toFixed(1)}" rx="2" fill="${c1}"/>` +
        `<rect x="${(x + 2).toFixed(1)}" y="${(y - th + 1).toFixed(1)}" width="${(w - 4).toFixed(1)}" height="1.5" rx="1" fill="${c2}" opacity="0.8"/>` +
        `<rect x="${(x + w * 0.2).toFixed(1)}" y="${(y - 1.5).toFixed(1)}" width="${(w * 0.6).toFixed(1)}" height="1.5" rx="0.7" fill="#f3e2bd" opacity="0.7"/>` +
        `</g>`,
    );
    y -= th + 0.6;
  }
  return parts.join('');
}

function lamp(x, y) {
  return (
    `<g>` +
    `<circle cx="${x}" cy="${y}" r="74" fill="url(#lampGlow)"/>` +
    `<path d="M${x - 11} ${y + 4} Q${x} ${y + 17} ${x + 11} ${y + 4} L${x + 7} ${y - 4} Q${x} ${y - 10} ${x - 7} ${y - 4} Z" fill="#c9782f" stroke="#3a1a0a" stroke-width="1.5"/>` +
    `<ellipse cx="${x}" cy="${y - 1}" rx="4.2" ry="7.2" fill="#ffd67a"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="2" ry="4.5" fill="#fff6d8"/>` +
    `<rect x="${x - 2.2}" y="${y + 12}" width="4.4" height="15" rx="2" fill="#5a2d16" stroke="#2a1408" stroke-width="1"/>` +
    `<ellipse cx="${x}" cy="${y + 28}" rx="10" ry="3.2" fill="#3a2114" stroke="#180c07" stroke-width="1"/>` +
    `</g>`
  );
}

function floatingPaper(x, y, w, h, rot, opacity = 0.9) {
  return (
    `<g transform="rotate(${rot} ${x} ${y})" opacity="${opacity}">` +
    `<rect x="${x - w / 2 + 3}" y="${y - h / 2 + 4}" width="${w}" height="${h}" rx="4" fill="#020506" opacity="0.45"/>` +
    `<path d="M${x - w / 2} ${y - h / 2} H${x + w / 2 - 9} L${x + w / 2} ${y - h / 2 + 9} V${y + h / 2} H${x - w / 2} Z" fill="url(#paper)" stroke="#b0834a" stroke-width="1"/>` +
    `<path d="M${x + w / 2 - 9} ${y - h / 2} V${y - h / 2 + 9} H${x + w / 2}" fill="#d8bd8b" opacity="0.85"/>` +
    [0, 1, 2]
      .map(
        (i) =>
          `<rect x="${x - w / 2 + 7}" y="${y - h / 2 + 12 + i * 7}" width="${w - 20 - i * 6}" height="2.2" rx="1.1" fill="#8a6b45" opacity="0.45"/>`,
      )
      .join('') +
    `</g>`
  );
}

function typewriter(x, y, scale = 1) {
  const g = [];
  g.push(`<g transform="translate(${x} ${y}) scale(${scale})">`);
  g.push(`<ellipse cx="0" cy="58" rx="118" ry="22" fill="#020607" opacity="0.55"/>`);
  // desk
  g.push(
    `<path d="M-160 28 Q-150 14 0 10 Q150 14 160 28 L152 74 Q0 88 -152 74 Z" fill="url(#deskWood)" stroke="#1b0d07" stroke-width="3"/>`,
  );
  g.push(
    `<path d="M-146 26 Q0 4 146 26" fill="none" stroke="#d39a55" stroke-width="3" opacity="0.55"/>`,
  );
  // typewriter body
  g.push(
    `<path d="M-82 10 Q-76 -4 -54 -8 L54 -8 Q76 -4 82 10 L92 32 Q70 46 0 48 Q-70 46 -92 32 Z" fill="url(#typewriterBody)" stroke="#082027" stroke-width="3"/>`,
  );
  g.push(
    `<path d="M-68 3 Q-40 -14 40 -14 Q68 -10 74 2 L66 16 Q0 26 -66 16 Z" fill="#1b4e59" stroke="#082027" stroke-width="2.5"/>`,
  );
  g.push(
    `<rect x="-60" y="-23" width="120" height="17" rx="8.5" fill="#0d2b33" stroke="#06161b" stroke-width="2.5"/>`,
  );
  g.push(`<rect x="-52" y="-20" width="104" height="5" rx="2.5" fill="#57b8b8" opacity="0.35"/>`);
  // paper coming out
  g.push(
    `<path d="M-42 -22 L-36 -82 Q0 -92 38 -80 L44 -22 Z" fill="url(#paper)" stroke="#b0834a" stroke-width="2"/>`,
  );
  g.push(`<path d="M-10 -86 Q4 -96 20 -86" fill="none" stroke="#b0834a" stroke-width="2"/>`);
  for (let i = 0; i < 4; i += 1) {
    g.push(
      `<rect x="-28" y="${-70 + i * 10}" width="${52 - (i % 2) * 9}" height="3" rx="1.5" fill="#8a6b45" opacity="0.42"/>`,
    );
  }
  // keys
  for (let row = 0; row < 3; row += 1) {
    const count = 7 - row;
    for (let i = 0; i < count; i += 1) {
      const kx = (i - (count - 1) / 2) * 17;
      const ky = 6 + row * 11;
      g.push(
        `<circle cx="${kx}" cy="${ky}" r="5.5" fill="#0a242b" stroke="#031216" stroke-width="1.5"/>`,
      );
      g.push(
        `<circle cx="${(kx - 1).toFixed(1)}" cy="${(ky - 1).toFixed(1)}" r="2" fill="#78d0cc" opacity="0.5"/>`,
      );
    }
  }
  g.push(`<rect x="-44" y="28" width="88" height="8" rx="4" fill="#061c22" opacity="0.65"/>`);
  g.push(`</g>`);
  return g.join('');
}

function commonDefs() {
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#07141a"/>
      <stop offset="0.55" stop-color="#0c2329"/>
      <stop offset="1" stop-color="#071014"/>
    </linearGradient>
    <radialGradient id="centerGlow" cx="50%" cy="42%" r="58%">
      <stop offset="0" stop-color="#1d6a70" stop-opacity="0.38"/>
      <stop offset="0.55" stop-color="#124049" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#020809" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffc76a" stop-opacity="0.72"/>
      <stop offset="0.35" stop-color="#ff9e3d" stop-opacity="0.32"/>
      <stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#3a2114"/>
      <stop offset="0.35" stop-color="#6b3d22"/>
      <stop offset="0.7" stop-color="#4a2a19"/>
      <stop offset="1" stop-color="#2b170e"/>
    </linearGradient>
    <linearGradient id="woodDark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a160d"/>
      <stop offset="1" stop-color="#160b07"/>
    </linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a1d12"/>
      <stop offset="0.25" stop-color="#29130c"/>
      <stop offset="1" stop-color="#120907"/>
    </linearGradient>
    <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff2d2"/>
      <stop offset="1" stop-color="#e7c892"/>
    </linearGradient>
    <linearGradient id="deskWood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c08543"/>
      <stop offset="1" stop-color="#7c4a22"/>
    </linearGradient>
    <linearGradient id="typewriterBody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a9a99"/>
      <stop offset="1" stop-color="#13444e"/>
    </linearGradient>
    <radialGradient id="vignette" cx="50%" cy="45%" r="72%">
      <stop offset="0" stop-color="#000000" stop-opacity="0"/>
      <stop offset="0.62" stop-color="#000000" stop-opacity="0"/>
      <stop offset="1" stop-color="#010405" stop-opacity="0.72"/>
    </radialGradient>
    <filter id="softBlur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="5"/>
    </filter>
  </defs>`;
}

function buildBackground(mode) {
  const rng = mulberry32(mode === 'menu' ? 20261230 : 19870411);
  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1250" height="1020" viewBox="0 0 625 510">`,
  );
  parts.push(commonDefs());

  // Base backdrop
  parts.push(`<rect width="625" height="510" fill="url(#bg)"/>`);
  // Back wall panels
  for (let i = 0; i < 7; i += 1) {
    parts.push(
      `<rect x="${68 + i * 70}" y="0" width="2" height="430" fill="#000000" opacity="0.18"/>`,
    );
  }
  parts.push(`<ellipse cx="312" cy="225" rx="300" ry="235" fill="url(#centerGlow)"/>`);

  // Central stacks (behind)
  const stackSpecs =
    mode === 'menu'
      ? [
          [160, 430, 96, 22, 0.42],
          [235, 430, 108, 30, 0.62],
          [315, 430, 112, 24, 0.34],
          [395, 430, 104, 32, 0.66],
          [468, 430, 94, 21, 0.46],
        ]
      : [
          [128, 400, 84, 24, 0.58],
          [190, 410, 104, 34, 0.86],
          [258, 420, 118, 39, 0.95],
          [326, 420, 122, 37, 0.95],
          [394, 414, 112, 34, 0.9],
          [462, 404, 96, 26, 0.76],
        ];
  for (const [cx, base, w, count, op] of stackSpecs) {
    parts.push(bookStack(rng, cx, base, w, count, op));
  }

  if (mode === 'game') {
    // Tone down the central stacks so falling word cards and the character pop.
    parts.push(`<rect x="68" y="0" width="489" height="430" fill="#061218" opacity="0.34"/>`);
  }

  // Deep shadow on floor
  parts.push(`<rect x="0" y="398" width="625" height="112" fill="url(#floor)"/>`);
  parts.push(`<rect x="0" y="398" width="625" height="8" fill="#000000" opacity="0.35"/>`);
  for (let i = 0; i < 6; i += 1) {
    parts.push(
      `<path d="M0 ${418 + i * 16} H625" stroke="#000000" stroke-width="1" opacity="0.22"/>`,
    );
  }
  parts.push(
    `<ellipse cx="312" cy="448" rx="240" ry="56" fill="#000000" opacity="0.32" filter="url(#softBlur)"/>`,
  );

  // Side shelf units
  parts.push(shelfUnit(rng, 4, 24, 58, 404, 6));
  parts.push(shelfUnit(rng, 563, 24, 58, 404, 6));

  // Lamps
  parts.push(lamp(92, 226));
  parts.push(lamp(514, 226));

  // Foreground floor stacks (left / right)
  parts.push(bookStack(rng, 52, 494, 96, 9, 0.96));
  parts.push(bookStack(rng, 573, 496, 96, 9, 0.96));

  if (mode === 'menu') {
    // Dark UI wash over the center so title/button stay readable
    parts.push(
      `<rect x="96" y="0" width="432" height="510" fill="url(#menuWash)" opacity="0.88"/>`,
    );
    parts.push(
      `<defs><linearGradient id="menuWash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#061015" stop-opacity="0.78"/><stop offset="0.5" stop-color="#07151a" stop-opacity="0.62"/><stop offset="1" stop-color="#050d11" stop-opacity="0.78"/></linearGradient></defs>`,
    );
    // decorative floating paper sheets
    parts.push(floatingPaper(128, 118, 44, 56, -12, 0.88));
    parts.push(floatingPaper(506, 148, 42, 54, 11, 0.82));
    parts.push(floatingPaper(548, 356, 38, 48, -8, 0.62));
    parts.push(floatingPaper(88, 330, 36, 46, 9, 0.55));
    // Desk and typewriter on lower right
    parts.push(typewriter(520, 418, 1.02));
    // Warm glow near typewriter
    parts.push(`<circle cx="520" cy="400" r="100" fill="url(#lampGlow)" opacity="0.35"/>`);
  } else {
    // Gameplay variant: add desk silhouette / central floor focus and side vignette
    parts.push(`<rect x="0" y="0" width="625" height="510" fill="url(#vignette)"/>`);
  }

  // Soft top gradient + bottom shadow for all modes
  parts.push(`<rect x="0" y="0" width="625" height="64" fill="url(#topShade)"/>`);
  parts.push(
    `<defs><linearGradient id="topShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#010405" stop-opacity="0.55"/><stop offset="1" stop-color="#010405" stop-opacity="0"/></linearGradient></defs>`,
  );

  parts.push(`</svg>`);
  return parts.join('\n');
}

writeFileSync(join(OUT, 'menu-background.svg'), buildBackground('menu'));
writeFileSync(join(OUT, 'game-background.svg'), buildBackground('game'));
console.log('Wrote modern SVG backgrounds');

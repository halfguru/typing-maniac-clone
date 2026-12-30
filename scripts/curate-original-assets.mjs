#!/usr/bin/env node
/**
 * Curates the required original Typing Maniac assets from `reference/extracted/`
 * into `public/assets/original/` and generates TypeScript manifests.
 *
 * Requires the local reference extraction produced from `reference/typing-maniac.swf`
 * (see docs/ORIGINAL_SPEC.md). `reference/` is git-ignored, so this script is only
 * needed when re-extracting or changing the curated asset selection.
 */

import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REF = join(ROOT, 'reference', 'extracted');
const OUT = join(ROOT, 'public', 'assets', 'original');
const GENERATED = join(ROOT, 'src', 'game', 'assets', 'generated');

const MUSIC_EXPORTS = new Set([
  'Typing_maniac_musica',
  'Typing_maniac_musica_nivel_2',
  'Typing_maniac_musica_nivel_3',
  'Typing_maniac_musica_ice_slow',
  'Typing_maniac_musica_estas_por_perder',
  'Musica_perdes',
  'Typing_maniac_musica_para_menu',
]);

/** Sound cues referenced by the runtime (keeps the curated audio set minimal). */
const USED_SOUND_CUES = new Set([
  'a3 2 1 start typing',
  'acertas power up',
  'acierta palabra b',
  'acierta palabra b great',
  'acierta palabra b perfect',
  'acierta palabra b fantastic',
  'activa power up fire b',
  'activa power up ice b',
  'activa power up slow b',
  'activa power up wind b',
  'baja fila libros',
  'borra letra',
  'cae cartel perdes',
  'cae libro a biblioteca',
  'carita feliz',
  'carita triste b',
  'destello libro antes de abrirse',
  'enter b',
  'erra palabra b',
  'explota palabra congelada a',
  'in a row c',
  'musica de interfaz',
  'musica perdes',
  'palabra se quema b',
  'pasa de nivel',
  'perdes animacion1 el tipo se agacha',
  'perdes animacion2 el tipo tira papeles',
  'se acaba ice',
  'se acaba slow',
  'sonido miss',
  'suma puntos a',
  'tipea letra',
  'typing maniac musica',
  'typing maniac musica estas por perder',
  'typing maniac musica ice_slow',
  'typing maniac musica nivel 2',
  'typing maniac musica nivel 3',
]);

function rangeFrames(count) {
  return Object.fromEntries(
    Array.from({ length: count }, (_, index) => [String(index + 1), index + 1]),
  );
}

function frameRange(from, to) {
  return Object.fromEntries(
    Array.from({ length: to - from + 1 }, (_, index) => [String(from + index), from + index]),
  );
}

/**
 * Curated original graphics.
 * `offsetX/offsetY` = symbol-local position of the PNG's top-left corner in pixels
 * (derived from the SWF symbol bounds; add to the symbol position to place the image).
 */
const SPRITE_GROUPS = [
  {
    group: 'world',
    spriteId: 1975,
    offsetX: 0,
    offsetY: 0,
    frames: { desk: 1 },
  },
  {
    group: 'world',
    spriteId: 852,
    offsetX: -35,
    offsetY: -18,
    frames: { typewriter: 1 },
  },
  {
    group: 'towerGood',
    spriteId: 845,
    offsetX: -43.45,
    offsetY: -147.65,
    frames: rangeFrames(15),
  },
  {
    group: 'towerBad',
    spriteId: 848,
    offsetX: -90,
    offsetY: -132.25,
    frames: rangeFrames(38),
  },
  {
    group: 'indicatorGood',
    spriteId: 2103,
    offsetX: -2.5,
    offsetY: -161.5,
    frames: rangeFrames(50),
  },
  {
    group: 'indicatorBad',
    spriteId: 2104,
    offsetX: -6,
    offsetY: -161.45,
    frames: rangeFrames(50),
  },
  {
    group: 'bonusPlane',
    spriteId: 727,
    offsetX: -99.5,
    offsetY: -78.66,
    frames: rangeFrames(24),
  },
  {
    group: 'bonusBook',
    spriteId: 727,
    offsetX: -99.5,
    offsetY: -78.66,
    frames: frameRange(94, 122),
  },
  {
    group: 'bonusCrash',
    spriteId: 727,
    offsetX: -99.5,
    offsetY: -78.66,
    frames: frameRange(123, 168),
  },
  {
    group: 'frostBurst',
    spriteId: 726,
    offsetX: -153.3,
    offsetY: -89.85,
    frames: rangeFrames(16),
  },
  {
    group: 'fireBurst',
    spriteId: 749,
    // FFDec canvas is 127x141; center the burst on the word position.
    offsetX: -63.5,
    offsetY: -70.5,
    frames: rangeFrames(25),
  },
  {
    group: 'thawEffect',
    spriteId: 644,
    offsetX: -89,
    offsetY: -16.7,
    frames: rangeFrames(33),
  },
  {
    group: 'paperFly',
    spriteId: 2100,
    offsetX: -180.1,
    offsetY: -50.4,
    frames: rangeFrames(25),
  },
  {
    group: 'handLeft',
    spriteId: 858,
    offsetX: -45.25,
    offsetY: -26,
    frames: rangeFrames(6),
  },
  {
    group: 'handRight',
    spriteId: 858,
    offsetX: -45.25,
    offsetY: -26,
    frames: frameRange(8, 13),
  },
  {
    group: 'handEnter',
    spriteId: 858,
    offsetX: -45.25,
    offsetY: -26,
    frames: frameRange(15, 24),
  },
  {
    group: 'handSingleRight',
    spriteId: 858,
    offsetX: -45.25,
    offsetY: -26,
    frames: frameRange(26, 31),
  },
  {
    group: 'handSingleLeft',
    spriteId: 858,
    offsetX: -45.25,
    offsetY: -26,
    frames: frameRange(33, 38),
  },
  {
    group: 'handSingleEnter',
    spriteId: 858,
    offsetX: -45.25,
    offsetY: -26,
    frames: frameRange(40, 53),
  },
  {
    group: 'characterNormal',
    spriteId: 430,
    offsetX: -119.14,
    offsetY: -77,
    frames: rangeFrames(19),
  },
  {
    group: 'characterCelebrate',
    spriteId: 430,
    offsetX: -119.14,
    offsetY: -77,
    frames: frameRange(162, 212),
  },
  {
    group: 'characterRelaxed',
    spriteId: 430,
    offsetX: -119.14,
    offsetY: -77,
    frames: frameRange(214, 255),
  },
  {
    group: 'characterAngry',
    spriteId: 430,
    offsetX: -119.14,
    offsetY: -77,
    frames: frameRange(256, 271),
  },
  {
    group: 'characterLoseBend',
    spriteId: 430,
    offsetX: -119.14,
    offsetY: -77,
    frames: frameRange(20, 50),
  },
  {
    group: 'characterLoseThrow',
    spriteId: 430,
    offsetX: -119.14,
    offsetY: -77,
    frames: frameRange(272, 296),
  },
  {
    group: 'characterLoseThrowPapers',
    spriteId: 430,
    offsetX: -119.14,
    offsetY: -77,
    frames: frameRange(297, 322),
  },
];

function ensureDir(path) {
  mkdirSync(path, { recursive: true });
}

function pngDimensions(buffer) {
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function findSpriteDir(spriteId) {
  const base = join(REF, 'graficos', 'sprites');
  const prefix = `DefineSprite_${spriteId}`;
  const dir = readdirSync(base).find((name) => name === prefix || name.startsWith(`${prefix}_`));
  if (!dir) {
    throw new Error(`Sprite directory not found for ${prefix}`);
  }
  return join(base, dir);
}

function copyData() {
  const dataOut = join(OUT, 'data');
  ensureDir(dataOut);

  const files = [
    ['dictionary.txt', 'dictionary.txt'],
    ['binaryData/26_TextosMindJolt_textosModo.bin', 'texts-mode.json'],
    ['binaryData/27_TextosMindJolt_textosJuego.bin', 'texts-game.json'],
  ];

  for (const [source, destination] of files) {
    copyFileSync(join(REF, source), join(dataOut, destination));
  }
}

function copyFonts() {
  const fontsOut = join(OUT, 'fonts');
  ensureDir(fontsOut);

  const fonts = [
    ['graficos/fonts/1637_HelveticaRounded LT Std Blk.ttf', 'helvetica-rounded-black.ttf'],
    ['graficos/fonts/818_Chaparral Pro.ttf', 'chaparral-pro-bold.ttf'],
    ['graficos/fonts/136_Myriad Pro.ttf', 'myriad-pro.ttf'],
  ];

  for (const [source, destination] of fonts) {
    copyFileSync(join(REF, source), join(fontsOut, destination));
  }
}

function writeGeneratedSounds() {
  const soundsSource = readFileSync(
    join(ROOT, 'reference', 'decompiled', 'scripts', 'SonidosMindJolt.as'),
    'utf8',
  );

  const cueToExport = new Map();
  for (const match of soundsSource.matchAll(
    /"([^"]+)"\s*:\s*domain\.getDefinition\("([^"]+)"\)/g,
  )) {
    // CargaEmbebida registers sound cues after stripping the "clase " prefix.
    const cue = match[1].replace(/^clase /, '');
    cueToExport.set(cue, match[2]);
  }

  const soundFiles = readdirSync(join(REF, 'sonidos', 'sounds'));
  const exportToFile = new Map();
  for (const fileName of soundFiles) {
    const match = /^(\d+)_(.+)\.(mp3|wav|flv)$/.exec(fileName);
    if (!match) {
      continue;
    }
    const [, , exportName, extension] = match;
    if (extension === 'flv') {
      continue;
    }
    exportToFile.set(exportName, `${exportName}.${extension}`);
  }

  const soundsOut = join(OUT, 'sounds');
  ensureDir(soundsOut);

  const entries = [];
  const missing = [];
  for (const cue of [...USED_SOUND_CUES].sort((a, b) => a.localeCompare(b))) {
    const exportName = cueToExport.get(cue);
    if (!exportName) {
      missing.push({ cue, reason: 'not mapped' });
      continue;
    }
    const fileName = exportToFile.get(exportName);
    if (!fileName) {
      missing.push({ cue, exportName, reason: 'no audio file' });
      continue;
    }
    const sourceName = soundFiles.find((candidate) => candidate.endsWith(`_${fileName}`));
    if (!sourceName) {
      throw new Error(`Could not resolve source file for sound ${fileName}`);
    }
    copyFileSync(join(REF, 'sonidos', 'sounds', sourceName), join(soundsOut, fileName));
    const kind = MUSIC_EXPORTS.has(exportName) ? 'music' : 'sfx';
    entries.push({ cue, file: `sounds/${fileName}`, kind });
  }

  if (missing.length > 0) {
    console.warn('Used sound cues without exported audio files:', missing);
  }

  const lines = [
    '// Auto-generated by scripts/curate-original-assets.mjs. Do not edit manually.',
    '',
    "export type OriginalSoundKind = 'music' | 'sfx';",
    '',
    'export interface OriginalSoundAsset {',
    '  readonly file: string;',
    '  readonly kind: OriginalSoundKind;',
    '}',
    '',
    'export const ORIGINAL_SOUNDS = {',
    ...entries.map(
      ({ cue, file, kind }) =>
        `  ${JSON.stringify(cue)}: { file: ${JSON.stringify(file)}, kind: ${JSON.stringify(kind)} },`,
    ),
    '} as const satisfies Record<string, OriginalSoundAsset>;',
    '',
  ];

  writeFileSync(join(GENERATED, 'originalSounds.generated.ts'), lines.join('\n'));
  const copiedFiles = new Set(entries.map((entry) => entry.file)).size;
  console.log(`Sounds: ${entries.length} cues, ${copiedFiles} files`);
}

const SPRITE_PIXEL_SCALE = 2;
const MAX_SHEET_SIZE = 4096;

const SHEET_NAMES_BY_SIZE = {
  '235x198': 'characters',
  '199x116': 'bonus',
  '108x24': 'hands',
  '9x165': 'indicators',
  '86x170': 'towerGood',
  '241x157': 'towerBad',
  '280x181': 'frostBurst',
  '127x141': 'fireBurst',
  '178x55': 'thawEffect',
  '217x60': 'paperFly',
  '145x84': 'desk',
  '74x36': 'typewriter',
};

function writeGeneratedSprites() {
  // Remove stale sheet files before repacking (e.g. split characters_*.png).
  const staleSheetsDir = join(OUT, 'sprites', 'sheets');
  if (existsSync(staleSheetsDir)) {
    rmSync(staleSheetsDir, { recursive: true, force: true });
  }
  const spriteEntries = [];
  const sheetsBySize = new Map();
  const sheets = [];

  for (const spec of SPRITE_GROUPS) {
    const spriteDir = findSpriteDir(spec.spriteId);
    for (const [name, frame] of Object.entries(spec.frames)) {
      const framePath = join(spriteDir, `${frame}.png`);
      if (!existsSync(framePath)) {
        throw new Error(`Missing sprite frame: ${framePath}`);
      }
      const buffer = readFileSync(framePath);
      const { width, height } = pngDimensions(buffer);
      const sizeKey = `${width}x${height}`;
      let sheet = sheetsBySize.get(sizeKey);
      if (!sheet) {
        sheet = {
          name: SHEET_NAMES_BY_SIZE[sizeKey] ?? `sheet_${sizeKey}`,
          frameWidth: width,
          frameHeight: height,
          frames: [],
        };
        sheetsBySize.set(sizeKey, sheet);
        sheets.push(sheet);
      }
      const frameIndex = sheet.frames.length;
      sheet.frames.push({ source: framePath });
      spriteEntries.push({
        key: `${spec.group}.${name}`,
        logicalSheet: sheet.name,
        logicalFrame: frameIndex,
        width,
        height,
        offsetX: spec.offsetX,
        offsetY: spec.offsetY,
      });
    }
  }

  const specPath = join(ROOT, '.tmp-sprite-pack-spec.json');
  writeFileSync(
    specPath,
    JSON.stringify({
      sheets: sheets.map((sheet) => ({
        ...sheet,
        pixelScale: SPRITE_PIXEL_SCALE,
        maxSheetSize: MAX_SHEET_SIZE,
      })),
    }),
  );
  const sheetsDir = join(OUT, 'sprites', 'sheets');
  const pack = spawnSync(
    'python',
    [join(ROOT, 'scripts', 'pack-original-sprites.py'), specPath, sheetsDir],
    { encoding: 'utf8' },
  );
  rmSync(specPath, { force: true });
  if (pack.error) {
    throw new Error(
      `Could not run scripts/pack-original-sprites.py (requires Python + Pillow): ${pack.error.message}`,
    );
  }
  if (pack.status !== 0) {
    throw new Error(`pack-original-sprites.py failed:\n${pack.stderr ?? ''}`);
  }

  /** @type {Record<string, Array<{ name: string, file: string, frameStart: number, frameCount: number }>>} */
  const packedParts = JSON.parse(pack.stdout);
  const logicalSheetsByName = new Map(sheets.map((sheet) => [sheet.name, sheet]));
  const packedSheetLines = [];
  for (const sheet of sheets) {
    const parts = packedParts[sheet.name] ?? [];
    for (const part of parts) {
      packedSheetLines.push(
        `  ${JSON.stringify(part.name)}: { file: ${JSON.stringify(`sprites/sheets/${part.file}`)}, frameWidth: ${sheet.frameWidth}, frameHeight: ${sheet.frameHeight}, frameCount: ${part.frameCount} },`,
      );
    }
  }

  const resolvedEntries = spriteEntries.map((entry) => {
    const logical = logicalSheetsByName.get(entry.logicalSheet);
    const parts = packedParts[entry.logicalSheet] ?? [];
    const part = parts.find(
      (candidate) =>
        entry.logicalFrame >= candidate.frameStart &&
        entry.logicalFrame < candidate.frameStart + candidate.frameCount,
    );
    if (!logical || !part) {
      throw new Error(
        `Could not map sprite ${entry.key} frame ${entry.logicalFrame} to a packed sheet part`,
      );
    }
    return {
      ...entry,
      sheet: part.name,
      frame: entry.logicalFrame - part.frameStart,
    };
  });

  const lines = [
    '// Auto-generated by scripts/curate-original-assets.mjs. Do not edit manually.',
    '',
    `export const ORIGINAL_SPRITE_PIXEL_SCALE = ${SPRITE_PIXEL_SCALE};`,
    '',
    'export interface OriginalSpriteSheet {',
    '  readonly file: string;',
    '  readonly frameWidth: number;',
    '  readonly frameHeight: number;',
    '  readonly frameCount: number;',
    '}',
    '',
    'export const ORIGINAL_SPRITE_SHEETS = {',
    ...packedSheetLines,
    '} as const satisfies Record<string, OriginalSpriteSheet>;',
    '',
    'export type OriginalSpriteSheetName = keyof typeof ORIGINAL_SPRITE_SHEETS;',
    '',
    'export interface OriginalSpriteFrame {',
    '  readonly sheet: OriginalSpriteSheetName;',
    '  readonly frame: number;',
    '  readonly width: number;',
    '  readonly height: number;',
    '  readonly offsetX: number;',
    '  readonly offsetY: number;',
    '}',
    '',
    'export const ORIGINAL_SPRITE_FRAMES = {',
    ...resolvedEntries.map(
      ({ key, sheet, frame, width, height, offsetX, offsetY }) =>
        `  ${JSON.stringify(key)}: { sheet: ${JSON.stringify(sheet)}, frame: ${frame}, width: ${width}, height: ${height}, offsetX: ${offsetX}, offsetY: ${offsetY} },`,
    ),
    '} as const satisfies Record<string, OriginalSpriteFrame>;',
    '',
    'export type OriginalSpriteName = keyof typeof ORIGINAL_SPRITE_FRAMES;',
    '',
  ];

  writeFileSync(join(GENERATED, 'originalSprites.generated.ts'), lines.join('\n'));
  console.log(
    `Sprites: ${resolvedEntries.length} frames packed into ${packedSheetLines.length} 2x sheets`,
  );
}

function main() {
  if (!existsSync(REF)) {
    throw new Error(`Reference extraction not found at ${REF}. See docs/ORIGINAL_SPEC.md.`);
  }

  rmSync(OUT, { recursive: true, force: true });
  ensureDir(OUT);
  ensureDir(GENERATED);

  copyData();
  copyFonts();
  writeGeneratedSounds();
  writeGeneratedSprites();

  console.log(`Curated original assets written to ${OUT}`);
}

main();

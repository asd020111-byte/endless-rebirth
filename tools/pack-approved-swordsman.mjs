import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const source = new URL('../art-reference/approved/', import.meta.url);
const published = new URL('../public/art/astral/', import.meta.url);
const directions = ['south', 'west', 'east', 'north'];

// Each row lists its vertical bounds, hand-selected cuts, and foot-center x positions.
const rows = {
  idle: [
    [8, 112, [33, 108, 185, 263, 335], [69, 147, 224, 301]],
    [114, 209, [35, 109, 184, 263, 335], [66, 143, 219, 296]],
    [210, 303, [33, 109, 185, 263, 334], [67, 146, 223, 303]],
    [305, 401, [34, 108, 184, 262, 335], [69, 146, 222, 297]],
  ],
  walk: [
    [8, 112, [380, 451, 525, 594, 666, 736, 809], [417, 489, 560, 630, 701, 774]],
    [114, 209, [380, 450, 521, 593, 665, 736, 809], [411, 488, 558, 630, 705, 777]],
    [210, 303, [376, 445, 519, 589, 665, 737, 809], [419, 487, 555, 629, 700, 772]],
    [305, 401, [380, 451, 522, 592, 664, 735, 809], [415, 484, 557, 626, 698, 770]],
  ],
  attack: [
    [410, 498, [30, 113, 209, 305, 379, 492, 608, 705, 805], [76, 173, 262, 355, 456, 568, 661, 752]],
    [498, 580, [30, 123, 214, 307, 440, 549, 623, 715, 813], [74, 166, 260, 365, 472, 570, 664, 753]],
    [580, 663, [34, 123, 223, 321, 397, 505, 604, 718, 806], [74, 167, 267, 370, 461, 554, 657, 752]],
    [665, 750, [40, 125, 220, 321, 401, 521, 613, 704, 805], [75, 170, 266, 363, 457, 553, 649, 747]],
  ],
  hit: [
    [412, 498, [1038, 1136, 1249, 1357, 1432], [1093, 1198, 1293, 1394]],
    [503, 580, [1057, 1148, 1254, 1353, 1439], [1095, 1200, 1300, 1399]],
    [582, 663, [1051, 1149, 1253, 1342, 1434], [1090, 1196, 1297, 1398]],
    [665, 750, [1053, 1144, 1244, 1344, 1441], [1090, 1189, 1284, 1380]],
  ],
  cast: [
    [753, 838, [929, 1015, 1103, 1232, 1331], [966, 1057, 1170, 1276]],
    [836, 901, [918, 1015, 1102, 1223, 1325], [969, 1066, 1173, 1278]],
    [900, 961, [929, 1016, 1105, 1225, 1328], [976, 1070, 1176, 1279]],
    [961, 1024, [929, 1016, 1106, 1225, 1328], [971, 1068, 1173, 1279]],
  ],
};
const timings = { idle: 180, walk: 85, attack: 29, hit: 49, cast: 80 };

export async function packApproved(page, output = published) {
  const [sheet, portrait] = await Promise.all(['swordsman-spritesheet.png', 'swordsman-reference.png']
    .map(file => fs.readFile(new URL(file, source))));
  const result = await page.evaluate(async ({ png, rows, directions, timings }) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + png;
    await image.decode();
    if (image.width !== 1536 || image.height !== 1024) throw Error('劍士原始圖集尺寸不符');
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const atlas = document.createElement('canvas');
    atlas.width = canvas.width;
    atlas.height = canvas.height;
    const output = atlas.getContext('2d');
    const hasAlpha = context.getImageData(0, 0, canvas.width, canvas.height).data
      .some((value, index) => index % 4 === 3 && value < 255);
    const animations = {};
    for (const [state, facing] of Object.entries(rows)) {
      const frames = {};
      for (const [direction, [y, endY, cuts, feet]] of facing.entries()) {
        frames[directions[direction]] = feet.flatMap((foot, frame) => {
          // The tall central spell overlaps adjacent directions in the source.
          if (state === 'cast' && frame === 2) return [];
          const x = cuts[frame], width = cuts[frame + 1] - x, height = endY - y;
          const pixels = context.getImageData(x, y, width, height);
          const { data } = pixels;
          // The uploaded sheet has a nearly neutral, opaque checkerboard. Keep chromatic
          // antialiasing and effects, and preserve the source alpha if a true-alpha crop is supplied.
          let sole = 0;
          for (let row = 0; row < height; row++) {
            for (let col = 0; col < width; col++) {
              const i = (row * width + col) * 4;
              const [r, g, b] = data.subarray(i, i + 3);
              const minimum = Math.min(r, g, b);
              const chroma = Math.max(r, g, b) - minimum;
              if (!hasAlpha && chroma < 18 && minimum >= 198) {
                data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, (228 - minimum + chroma * .45) / 30)));
              }
              if (data[i + 3] > 180 && minimum < 140 && Math.abs(x + col - foot) <= 23) sole = row + 1;
            }
          }
          if (!sole) throw Error(`影格無腳底位置：${state} ${directions[direction]} ${frame}`);
          output.putImageData(pixels, x, y);
          return { rect: [x, y, width, height], pivot: [foot - x, sole] };
        });
      }
      animations[state] = { ms: timings[state], loop: state === 'idle' || state === 'walk', frames };
    }
    return { png: atlas.toDataURL().split(',')[1], animations };
  }, { png: sheet.toString('base64'), rows, directions, timings });
  const png = Buffer.from(result.png, 'base64');
  const revision = createHash('sha256').update(png).update(portrait)
    .update(JSON.stringify(result.animations)).digest('hex').slice(0, 12);
  await fs.writeFile(new URL('swordsman-approved.png', output), png);
  await fs.writeFile(new URL('swordsman-reference.png', output), portrait);
  return {
    revision, scale: .7, directions, animations: result.animations,
    missing: { death: { directions, substitute: 'hit', hold: 'last' } },
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const browser = await chromium.launch();
  try {
    const file = new URL('swordsman.json', published);
    const atlas = JSON.parse(await fs.readFile(file, 'utf8'));
    atlas.approved = await packApproved(await browser.newPage());
    await fs.writeFile(file, JSON.stringify(atlas, null, 2) + '\n');
  } finally {
    await browser.close();
  }
}

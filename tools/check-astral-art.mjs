import fs from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

export const publishedArt = new URL('../public/art/astral/', import.meta.url);
export const artFiles = [
  'swordsman.png', 'cape.png', 'body.png', 'head.png', 'weapon.png',
  'forest.png', 'monsters.png', 'slash.png', 'equipment.png', 'concept.png', 'magic.png', 'townsfolk.png',
];

export async function validateArt(page, files, atlas) {
  for (const name of artFiles) {
    const signature = Buffer.from(files[name]?.slice(0, 12) || '', 'base64').subarray(0, 8);
    if (signature.toString('hex') !== '89504e470d0a1a0a') throw Error(`缺少有效 PNG：${name}`);
  }
  return page.evaluate(async ({ files, atlas, names }) => {
    const { size, pivot, directions, animations, layers, rearLayerOrder } = atlas;
    const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
    if (size !== 80 || !same(pivot, [40, 55]) ||
        !same(directions, ['south', 'west', 'east', 'north']) ||
        !same(layers, ['cape', 'body', 'head', 'weapon']) ||
        !same(rearLayerOrder, ['weapon', 'body', 'cape', 'head'])) {
      throw Error('劍士圖集座標、方向或圖層順序不符。');
    }
    const states = ['idle', 'walk', 'attack', 'hit', 'death', 'cast'];
    if (!same(Object.keys(animations), states)) throw Error('劍士動畫狀態不符。');
    for (const [index, name] of states.entries()) {
      const { frames, ms, row, loop } = animations[name];
      if (!Number.isInteger(frames) || frames < 2 || frames > 6 ||
          !Number.isInteger(ms) || ms < 16 || ms > 1000 ||
          row !== index * directions.length || loop !== (index < 2)) {
        throw Error(`劍士動畫資料錯誤：${name}`);
      }
    }
    const dimensions = {
      'forest.png': [256, 256], 'monsters.png': [192, 48], 'slash.png': [192, 192],
      'equipment.png': [48, 48], 'concept.png': [240, 240],
      'magic.png': [384, 128], 'townsfolk.png': [96, 48],
    };
    let cells = 0;
    for (const name of names) {
      const img = new Image();
      img.src = 'data:image/png;base64,' + files[name];
      try { await img.decode(); }
      catch { throw Error(`PNG 解碼失敗：${name}`); }
      const [width, height] = dimensions[name] || [size * 6, size * states.length * directions.length];
      if (img.width !== width || img.height !== height) throw Error(`PNG 尺寸不符：${name}`);
      if (name === 'magic.png' || name === 'townsfolk.png') {
        const cell = height;
        const strip = Object.assign(document.createElement('canvas'), { width, height });
        const context = strip.getContext('2d');
        context.drawImage(img, 0, 0);
        for (let x = 0; x < width; x += cell) {
          const alpha = context.getImageData(x, 0, cell, height).data;
          let visible = 0;
          for (let i = 3; i < alpha.length; i += 4) if (alpha[i] > 32) visible++;
          if (visible < cell * cell * .04 || visible > cell * cell * .72) {
            throw Error(`特效或角色影格透明度異常：${name} ${x / cell}`);
          }
        }
      }
      if (Object.hasOwn(dimensions, name)) continue;

      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      for (const [state, animation] of Object.entries(animations)) {
        for (let direction = 0; direction < directions.length; direction++) {
          for (let frame = 0; frame < 6; frame++) {
            const pixels = ctx.getImageData(frame * size, (animation.row + direction) * size, size, size).data;
            let ink = 0;
            for (let y = 0; y < size; y++) {
              for (let x = 0; x < size; x++) {
                if (!pixels[(y * size + x) * 4 + 3]) continue;
                ink++;
                if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2) {
                  throw Error(`影格超出安全區：${name} ${state} ${directions[direction]} ${frame}`);
                }
              }
            }
            if (frame >= animation.frames ? ink !== 0 : ink < (name === 'swordsman.png' ? 300 : 20) || ink > 2200) {
              throw Error(`影格透明度異常：${name} ${state} ${directions[direction]} ${frame}`);
            }
            if (frame < animation.frames) cells++;
          }
        }
      }
    }
    return { png: names.length, spriteFrames: cells };
  }, { files, atlas, names: artFiles });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const directory = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + sep) : publishedArt;
  const paths = await Promise.all(artFiles.map(async name => [name, await fs.readFile(new URL(name, directory), 'base64')]));
  const atlas = JSON.parse(await fs.readFile(new URL('swordsman.json', directory), 'utf8'));
  const browser = await chromium.launch();
  try { console.log(JSON.stringify(await validateArt(await browser.newPage(), Object.fromEntries(paths), atlas))); }
  finally { await browser.close(); }
}

import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { packApproved } from './pack-approved-swordsman.mjs';
import { artCache } from './astral-art-paths.mjs';
import { publishedArt, validateArt } from './check-astral-art.mjs';

const output = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + sep) : publishedArt;
const factory = artCache();
const readImage = (directory, file) => fs.readFile(new URL(file, directory), 'base64').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
const [generatedHero, legacyHero, forest, packagedConcept, packagedForest, petCandidate, packagedTownsfolk] = await Promise.all([
  readImage(factory, 'swordsman.generated.png'), readImage(factory, 'swordsman.png'),
  readImage(factory, 'forest.generated.png'), readImage(publishedArt, 'concept.png'),
  readImage(publishedArt, 'forest.png'),
  readImage(factory, 'pet.generated.png'), readImage(publishedArt, 'townsfolk.png'),
]);
const approvedFox = petCandidate && createHash('sha256').update(Buffer.from(petCandidate, 'base64')).digest('hex') ===
  '12af68e0916c6650e6abbf97cb1e4b4f320b9bddcc08d37ed0d2ba6f7462c75f' ? petCandidate : null;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const { files, atlas } = await page.evaluate(async ({ illustration, forest, fox }) => {
    const files = {};
    const make = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
    const exportImage = (name, canvas) => { files[name] = canvas.toDataURL().split(',')[1]; };
    function polygon(ctx, points, color, edge = '#152638') {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (edge) {
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.25;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }
    function oval(ctx, x, y, rx, ry, color) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    function sword(ctx) {
      polygon(ctx, [[-3,5],[3,5],[4,-21],[0,-31],[-4,-21]], '#d9f1fb');
      polygon(ctx, [[0,-29],[3,-21],[2,3],[0,3]], '#779aac', null);
      polygon(ctx, [[-7,3],[0,1],[7,3],[6,7],[1,6],[1,13],[-2,13],[-2,6],[-6,7]], '#dcb776');
      oval(ctx, 0, 4, 2.1, 2.1, '#48cbcb');
    }
    const size = 80;
    const directions = ['south', 'west', 'east', 'north'];
    const animations = {
      idle: { frames: 4, ms: 180, loop: true },
      walk: { frames: 6, ms: 90, loop: true },
      attack: { frames: 5, ms: 46, loop: false },
      hit: { frames: 3, ms: 65, loop: false },
      death: { frames: 5, ms: 100, loop: false },
      cast: { frames: 4, ms: 80, loop: false },
    };
    let rows = 0;
    for (const animation of Object.values(animations)) {
      animation.row = rows;
      rows += directions.length;
    }
    const sheet = make(size * 6, size * rows);
    const layers = Object.fromEntries(['cape', 'body', 'head', 'weapon'].map(name => [name, make(sheet.width, sheet.height)]));
    const ctx = sheet.getContext('2d', { willReadFrequently: true });
    for (const [state, animation] of Object.entries(animations)) {
      directions.forEach((direction, directionIndex) => {
        for (let frame = 0; frame < animation.frames; frame++) {
          const x = frame * size;
          const y = (animation.row + directionIndex) * size;
          const phase = frame / animation.frames * 2 * Math.PI;
          const stride = state === 'walk' ? Math.sin(phase) * 4 : 0;
          const bob = state === 'walk' ? -Math.abs(stride) / 2 : Math.sin(phase) * .8;
          const side = direction === 'west' || direction === 'east';
          const rear = direction === 'north';
          const turn = direction === 'west' ? -1 : 1;
          const hit = state === 'hit' ? [0, .24, -.12][frame] : 0;
          const fall = state === 'death' ? [0, .26, .75, 1.22, 1.48][frame] : 0;
          const attack = state === 'attack' ? [-1.05, -.8, .3, 1.36, .68][frame] :
            state === 'cast' ? [.5, -.25, -.72, -.34][frame] : .6;
          for (const [name, layer] of Object.entries(layers)) {
            const pen = layer.getContext('2d');
            pen.save();
            pen.translate(x + 40, y + 61 + bob);
            pen.scale(turn, 1);
            pen.rotate(hit);
            if (fall) {
              pen.translate(-13 * Math.sin(fall), -3 * Math.sin(fall));
              pen.rotate(fall);
            }
            if (name === 'cape') {
              polygon(pen, [[-8,-23],[7,-22],[11 + stride,-5],[5,-2],[-12,-8]], '#1a365b');
              polygon(pen, [[-7,-20],[-1,-20],[-4,-9],[-9,-7]], '#30567b', null);
            } else if (name === 'body') {
              oval(pen, -5, -4 + stride, 4, 4, '#182a3e');
              oval(pen, 5, -4 - stride, 4, 4, '#182a3e');
              polygon(pen, [[-9,-26],[7,-26],[10,-18],[7,-8],[-7,-8],[-10,-18]], rear ? '#416985' : '#7199ad');
              polygon(pen, [[-7,-23],[-2,-25],[6,-22],[3,-16],[-3,-15]], '#cfebed', null);
              polygon(pen, [[-8,-13],[7,-13],[6,-9],[-7,-9]], '#223650');
              oval(pen, 0, -11, 2.4, 1.5, '#e4c58e');
              oval(pen, -9, -21, 4, 3, '#b7d4df');
              oval(pen, 8, -21, 4, 3, '#b7d4df');
              polygon(pen, [[-8,-27],[7,-28],[6,-23],[-4,-22]], '#3caea8');
              if (state === 'cast') {
                oval(pen, -12, -17 - Math.sin(phase / 2) * 8, 4, 3, '#b7d4df');
              }
            } else if (name === 'head') {
              polygon(pen, [[-8,-43],[6,-45],[10,-38],[8,-30],[3,-26],[-4,-27],[-9,-33]], rear ? '#25354b' : '#edc2a2');
              polygon(pen, [[-11,-36],[-10,-43],[-4,-48],[5,-48],[10,-44],[11,-38],[6,-39],[2,-43],[-1,-37],[-5,-35],[-4,-40],[-9,-34]], '#25354b');
              polygon(pen, [[-8,-43],[-3,-47],[6,-46],[8,-44],[0,-45],[-5,-41]], '#466080', null);
              if (!rear) {
                if (!side) oval(pen, -4, -35, 1.5, 2, '#186d77');
                oval(pen, side ? 6 : 4, -35, 1.5, 2, '#186d77');
                oval(pen, side ? 7 : 1, -30, 1.3, .55, '#965d58');
              }
            } else {
              pen.translate(side ? 9 : 10, -13);
              pen.rotate(rear ? -attack : attack);
              pen.scale(.76, .76);
              sword(pen);
            }
            pen.restore();
          }
          const order = rear ? ['weapon', 'body', 'cape', 'head'] : ['cape', 'body', 'head', 'weapon'];
          for (const name of order) ctx.drawImage(layers[name], x, y, size, size, x, y, size, size);
          const pixels = ctx.getImageData(x, y, size, size).data;
          let ink = 0;
          for (let i = 3; i < pixels.length; i += 4) {
            if (!pixels[i]) continue;
            ink++;
            const at = (i - 3) / 4;
            if (at % size < 2 || at % size >= size - 2 || at < size * 2 || at >= size * (size - 2)) {
              throw Error(`角色影格超出安全區 ${direction} ${state} ${frame}`);
            }
          }
          if (ink < 300 || ink > 2200) throw Error(`角色影格面積異常 ${direction} ${state} ${frame}`);
        }
      });
    }
    exportImage('swordsman.png', sheet);
    for (const [name, layer] of Object.entries(layers)) exportImage(name + '.png', layer);

    const terrain = make(256, 256);
    const ground = terrain.getContext('2d');
    ground.fillStyle = '#294c42';
    ground.fillRect(0, 0, 256, 256);
    if (forest) {
      const texture = make(256, 256);
      const wash = texture.getContext('2d');
      const img = new Image();
      img.src = 'data:image/png;base64,' + forest;
      await img.decode();
      if (img.width !== 512 || img.height !== 512) throw Error('ComfyUI 森林原始尺寸錯誤。');
      wash.drawImage(img, 0, 0, 256, 256);
      const pixels = wash.getImageData(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const edge = Math.min(x, y, 255 - x, 255 - y);
          pixels.data[(y * 256 + x) * 4 + 3] = Math.round(44 * Math.min(1, edge / 24));
        }
      }
      wash.putImageData(pixels, 0, 0);
      ground.drawImage(texture, 0, 0);
    }
    let seed = 1109;
    const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 580; i++) {
      const x = random() * 256, y = random() * 256, radius = 1 + random() * 9;
      const color = ['#41665360', '#20393170', '#78935c29', '#55776477'][i % 4];
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        oval(ground, x + ox, y + oy, radius, radius * .54, color);
      }
      if (i % 17 === 0 && x > 10 && x < 246 && y > 10 && y < 246) {
        polygon(ground, [[x-7,y+4],[x-4,y-3],[x,y-1],[x+1,y-8],[x+4,y-2],[x+8,y-2],[x+4,y+4]], '#79a575', '#305346');
      }
    }
    exportImage('forest.png', terrain);

    const monsters = make(192, 48);
    const m = monsters.getContext('2d');
    const colors = [['#41776e','#89c5a1'],['#775b87','#c49bd0'],['#8b684b','#e7a772'],['#294e49','#c5d58c']];
    colors.forEach(([coat, tip], i) => {
      m.save();
      m.translate(i * 48 + 24, 25);
      oval(m, 0, 13, 15, 4, '#10271d80');
      polygon(m, [[-13,4],[-16,-10],[-9,-8],[-7,-18],[0,-11],[7,-18],[9,-8],[16,-10],[13,4],[10,12],[-10,12]], coat);
      polygon(m, [[-13,-8],[-5,-6],[0,-12],[5,-6],[13,-8],[8,0],[-8,0]], tip);
      oval(m, -5, 3, 2.2, 3, '#ffe7a2');
      oval(m, 5, 3, 2.2, 3, '#ffe7a2');
      m.restore();
    });
    exportImage('monsters.png', monsters);

    const slash = make(192, 192);
    const glow = slash.getContext('2d');
    for (let i = 0; i < 3; i++) {
      glow.beginPath();
      glow.arc(96, 96, 68 + i * 6, -.95 + i * .13, 2.2 - i * .25);
      glow.strokeStyle = ['#6ceada66', '#a1f4f1', '#fff1ae'][i];
      glow.lineWidth = [10, 5, 2][i];
      glow.stroke();
    }
    exportImage('slash.png', slash);
    const magic = make(384, 128);
    const effects = magic.getContext('2d');
    for (let i = 0; i < 3; i++) {
      effects.save();
      effects.translate(i * 128 + 64, 64);
      effects.lineCap = effects.lineJoin = 'round';
      for (const [stroke, width] of [[['#f64b2866', '#658bff77', '#59ccbd66'][i], 14],
        [['#ff812d', '#7dccff', '#94e3d4'][i], 7], [['#ffe4a1', '#f1fbff', '#eaffef'][i], 2]]) {
        effects.strokeStyle = stroke;
        effects.lineWidth = width;
        effects.beginPath();
        if (i === 0) {
          for (let j = -1; j <= 1; j++) {
            effects.moveTo(j * 24 - 8, 44);
            effects.quadraticCurveTo(j * 24 - 24, 17, j * 24, -6);
            effects.quadraticCurveTo(j * 24 + 13, -24, j * 24 + 6, -47 + Math.abs(j) * 14);
          }
        } else if (i === 1) {
          effects.moveTo(13, -49);
          for (const point of [[-10,-22],[6,-19],[-12,4],[5,2],[-18,48]]) effects.lineTo(...point);
          effects.moveTo(-10,-22); effects.lineTo(-36,-14); effects.lineTo(-44,7);
          effects.moveTo(5,2); effects.lineTo(24,19); effects.lineTo(42,17);
        } else {
          for (const [y, radius, angle] of [[-23,11,.3],[0,28,2.1],[23,44,.2]]) {
            effects.moveTo(radius * Math.cos(angle), y + radius * .38 * Math.sin(angle));
            effects.ellipse(0, y, radius, radius * .38, 0, angle, angle + 4.65);
          }
        }
        effects.stroke();
      }
      effects.restore();
    }
    exportImage('magic.png', magic);

    const townsfolk = make(96, 48);
    const actor = townsfolk.getContext('2d');
    actor.translate(24, 29);
    oval(actor, 0, 11, 15, 4, '#1e243380');
    polygon(actor, [[-14,4],[-14,-13],[-6,-7],[0,-4],[6,-7],[14,-13],[14,5],[8,11],[-8,11]], '#c87342');
    polygon(actor, [[-12,3],[-3,6],[0,10],[5,5],[12,2],[8,10],[-8,10]], '#fbe1b6');
    oval(actor, -6, 0, 1.5, 2, '#2e3540');
    oval(actor, 6, 0, 1.5, 2, '#2e3540');
    polygon(actor, [[11,7],[18,2],[20,-6],[22,0],[20,8],[15,11]], '#5ac5b6');
    actor.translate(48, 0);
    oval(actor, 0, 11, 13, 4, '#1e243380');
    polygon(actor, [[-8,-8],[7,-8],[10,10],[-10,10]], '#394568');
    polygon(actor, [[-9,-10],[-6,-23],[5,-23],[10,-10],[5,-8],[-6,-8]], '#cbbb86');
    oval(actor, 0, -13, 5, 6, '#e9ba99');
    polygon(actor, [[-5,-8],[1,-5],[6,-8],[4,5],[0,8],[-3,5]], '#eee0b6');
    polygon(actor, [[10,0],[16,0],[17,8],[9,8]], '#f9c369');
    if (fox) {
      const original = make(512, 512);
      const paint = original.getContext('2d');
      const img = new Image();
      img.src = 'data:image/png;base64,' + fox;
      await img.decode();
      paint.drawImage(img, 0, 0);
      const rgba = paint.getImageData(0, 0, 512, 512);
      for (let i = 0; i < rgba.data.length; i += 4) {
        const [r, g, b] = rgba.data.subarray(i, i + 3);
        if (g > r - 4 && b > r - 4) rgba.data[i + 3] = 0;
      }
      paint.putImageData(rgba, 0, 0);
      actor.setTransform(1, 0, 0, 1, 0, 0);
      actor.clearRect(0, 0, 48, 48);
      oval(actor, 24, 40, 16, 3, '#1e243366');
      actor.drawImage(original, 81, 57, 415, 379, 4, 5, 39, 36);
    }
    exportImage('townsfolk.png', townsfolk);
    const icon = make(48, 48);
    const mark = icon.getContext('2d');
    mark.fillStyle = '#253c51';
    mark.fillRect(2, 2, 44, 44);
    mark.strokeStyle = '#ad9a68';
    mark.strokeRect(2, 2, 44, 44);
    mark.translate(21, 27);
    mark.rotate(.65);
    mark.scale(.8, .8);
    sword(mark);
    exportImage('equipment.png', icon);
    if (illustration) {
      const img = new Image();
      img.src = 'data:image/png;base64,' + illustration;
      await img.decode();
      if (img.width !== 512 || img.height !== 512) throw Error('ComfyUI 概念原始尺寸錯誤。');
      const concept = make(240, 240);
      concept.getContext('2d').drawImage(img, 0, 0, 240, 240);
      exportImage('concept.png', concept);
    }
    return { files, atlas: { size, pivot: [40, 55], directions, animations,
      layers: Object.keys(layers), rearLayerOrder: ['weapon', 'body', 'cape', 'head'] } };
  }, { illustration: generatedHero || legacyHero, forest, fox: approvedFox });
  if (!files['concept.png']) files['concept.png'] = packagedConcept;
  if (!forest && packagedForest) files['forest.png'] = packagedForest;
  if (!approvedFox && packagedTownsfolk) files['townsfolk.png'] = packagedTownsfolk;
  const report = await validateArt(page, files, atlas);
  await fs.mkdir(output, { recursive: true });
  for (const [name, contents] of Object.entries(files)) {
    const previous = await readImage(output, name);
    if (previous !== contents) await fs.writeFile(new URL(name, output), Buffer.from(contents, 'base64'));
  }
  atlas.approved = await packApproved(page, output);
  await fs.writeFile(new URL('swordsman.json', output), JSON.stringify(atlas, null, 2) + '\n');
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}

import fs from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { artCache } from './astral-art-paths.mjs';
import { actions, directions, guidedCache, guidedJobs } from './astral-guided.mjs';

const cache = artCache();
const staging = new URL('guided/', cache);
await fs.mkdir(staging, { recursive: true });
const inputs = Object.fromEntries(await Promise.all(Object.keys(guidedJobs).map(async name => {
  const candidates = await Promise.all([name, name + '-qc'].map(candidate =>
    fs.readFile(new URL(candidate + '.generated.png', guidedCache(cache)), 'base64').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    })));
  return [name, candidates];
})));
const browser = await chromium.launch();
let result;
try {
  const page = await browser.newPage();
  result = await page.evaluate(async ({ inputs, jobs, actions, directions }) => {
    const size = 224;
    const sheet = Object.assign(document.createElement('canvas'), { width: size * 2, height: size * 24 });
    const target = sheet.getContext('2d', { willReadFrequently: true });
    const frame = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
    const context = frame.getContext('2d', { willReadFrequently: true });
    const accepted = [], rejected = [];
    for (const [name, candidates] of Object.entries(inputs)) {
      const [original, retry] = candidates;
      const file = retry || original;
      if (!file) { rejected.push({ name, reason: 'missing' }); continue; }
      const image = new Image();
      image.src = 'data:image/png;base64,' + file;
      await image.decode();
      context.clearRect(0, 0, 512, 512);
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, 512, 512);
      const colors = [];
      for (const x of [4, 256, 507]) for (const y of [4, 507]) {
        colors.push(Array.from(pixels.data.slice((y * 512 + x) * 4, (y * 512 + x) * 4 + 3)));
      }
      const colorDistance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      const key = colors.find(color => colors.filter(other => colorDistance(color, other) < 30).length >= 5);
      if (!key) { rejected.push({ name, reason: 'non-uniform background', attemptedRetry: Boolean(retry) }); continue; }
      let left = 512, right = 0, top = 512, bottom = 0, area = 0;
      for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
        const i = (y * 512 + x) * 4;
        const distance = Math.hypot(pixels.data[i] - key[0], pixels.data[i + 1] - key[1], pixels.data[i + 2] - key[2]);
        pixels.data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, (distance - 22) / 20)));
        if (pixels.data[i + 3] < 64) { pixels.data[i + 3] = 0; continue; }
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        area++;
      }
      const w = right - left + 1, h = bottom - top + 1;
      if (area < 8000 || area > 130000 || left < 3 || top < 3 || right > 508 || bottom > 508) {
        rejected.push({ name, reason: 'clipped or invalid silhouette', area, bounds: [left, top, right, bottom], attemptedRetry: Boolean(retry) });
        continue;
      }
      if (jobs[name].action === 'death' && w < h * .9) {
        rejected.push({ name, reason: 'defeated pose is upright', bounds: [left, top, right, bottom], attemptedRetry: Boolean(retry) });
        continue;
      }
      context.putImageData(pixels, 0, 0);
      const scale = Math.min(1, 204 / w, 190 / h);
      const { action, direction, frame: slot } = jobs[name];
      const row = actions.indexOf(action) * directions.length + directions.indexOf(direction);
      target.drawImage(frame, left, top, w, h, slot * size + (size - w * scale) / 2,
        row * size + 201 - h * scale, w * scale, h * scale);
      accepted.push({ name, row, frame: slot, area, bounds: [left, top, right, bottom] });
    }
    return { png: sheet.toDataURL().split(',')[1], accepted, rejected };
  }, { inputs, jobs: guidedJobs, actions, directions });
} finally {
  await browser.close();
}
await fs.writeFile(new URL('swordsman-guided.png', staging), Buffer.from(result.png, 'base64'));
const report = { size: 224, pivot: [112, 201], directions, actions, framesPerAction: 2, accepted: result.accepted, rejected: result.rejected };
await fs.writeFile(new URL('report.json', staging), JSON.stringify(report, null, 2) + '\n');
console.log(`Guided atlas: ${result.accepted.length} accepted, ${result.rejected.length} rejected. ${staging.href}`);

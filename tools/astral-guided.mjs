import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { chromium } from '@playwright/test';

export const directions = ['south', 'west', 'east', 'north'];
export const actions = ['idle', 'walk', 'attack', 'cast', 'hit', 'death'];
const descriptions = {
  idle: 'standing ready, relaxed knees', walk: 'walking mid-stride', attack: 'swinging a silver sword',
  cast: 'casting a turquoise spell with raised hands', hit: 'recoiling from a hit', death: 'lying down, defeated, no injuries',
};
export const guidedJobs = Object.fromEntries(directions.flatMap(direction => actions.flatMap(action =>
  [0, 1].map(frame => [`pose-${action}-${direction}-${frame}`, { action, direction, frame }]))));
export const guidedCache = cache => new URL('approved-swordsman-v1/', cache);
export const missingGuidedJobs = Object.keys(guidedJobs).filter(name => guidedJobs[name].action === 'death');
export const weights = {
  adapter: 'ip-adapter-plus_sd15.safetensors',
  vision: 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',
  control: 'control_v11p_sd15_openpose.pth',
};

export function guidedGraph(graph, job, inputs) {
  const n = (class_type, inputs) => ({ class_type, inputs });
  const views = { south: 'front view', west: 'left side profile facing left', east: 'right side profile facing right', north: 'back view facing away' };
  graph[2].inputs.text = `full body original chibi anime RPG swordsman game sprite, ${views[job.direction]}, ${descriptions[job.action]}, tousled chestnut brown hair, silver and brown leather armor, navy cape with red lining and gold trim, matching the reference, single isolated character, centered, flat bright magenta backdrop, clean outlines, solid cel shadows`;
  graph[3].inputs.text += ', multiple panels, character sheet, scenery, ground shadow, gradients, photographic';
  graph[8] = n('LoadImage', { image: inputs.reference });
  graph[9] = n('IPAdapterModelLoader', { ipadapter_file: weights.adapter });
  graph[10] = n('CLIPVisionLoader', { clip_name: weights.vision });
  graph[11] = n('IPAdapterAdvanced', {
    model: ['1', 0], ipadapter: ['9', 0], image: ['8', 0], clip_vision: ['10', 0],
    weight: .78, weight_type: 'linear', combine_embeds: 'concat', start_at: 0, end_at: .88, embeds_scaling: 'V only',
  });
  graph[12] = n('LoadImage', { image: inputs.pose });
  graph[13] = n('ControlNetLoader', { control_net_name: weights.control });
  graph[14] = n('ControlNetApplyAdvanced', {
    positive: ['2', 0], negative: ['3', 0], control_net: ['13', 0], image: ['12', 0],
    strength: .83, start_percent: 0, end_percent: .84, vae: ['1', 2],
  });
  Object.assign(graph[5].inputs, { model: ['11', 0], positive: ['14', 0], negative: ['14', 1], steps: 16, cfg: 6 });
  return graph;
}

export async function prepareGuides(base, jobs) {
  const source = await fs.readFile(new URL('../art-reference/approved/swordsman-reference.png', import.meta.url), 'base64');
  const browser = await chromium.launch();
  let images;
  try {
    const page = await browser.newPage();
    images = await page.evaluate(async ({ source, jobs }) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 512;
      const ctx = canvas.getContext('2d');
      const artwork = new Image();
      artwork.src = 'data:image/png;base64,' + source;
      await artwork.decode();
      ctx.fillStyle = '#252542';
      ctx.fillRect(0, 0, 512, 512);
      const width = 512 * artwork.width / artwork.height;
      ctx.drawImage(artwork, (512 - width) / 2, 0, width, 512);
      const encode = () => canvas.toDataURL().split(',')[1];
      const images = { reference: encode() };
      const bones = [[1,2],[1,5],[2,3],[3,4],[5,6],[6,7],[1,8],[8,9],[9,10],[1,11],[11,12],[12,13],[1,0],[0,14],[14,16],[0,15],[15,17]];
      const colors = ['#ff0000','#ff5500','#ffaa00','#ffff00','#aaff00','#55ff00','#00ff00','#00ff55','#00ffaa',
        '#00ffff','#00aaff','#0055ff','#0000ff','#5500ff','#aa00ff','#ff00ff','#ff00aa','#ff0055'];
      for (const [name, { action, direction, frame }] of Object.entries(jobs)) {
        const side = direction === 'east' || direction === 'west';
        const sign = direction === 'west' ? -1 : 1;
        const stride = action === 'walk' ? frame ? -38 : 38 : 0;
        const raised = action === 'cast', strike = action === 'attack';
        const hands = strike ? (frame ? -32 : 85) : raised ? 90 : stride / 2;
        const joints = [[0,110],[0,176],[-49,182],[-63,242],[-75,raised ? 132 : 260],
          [49,182],[72,raised || strike ? 156 : 235],[68+hands,strike && frame ? 203 : raised || strike ? 123 : 269],
          [-32,273],[-38+stride/2,324],[-46+stride,396],
          [32,273],[38-stride/2,324],[46-stride,396],[-13,104],[13,104],[-23,110],[23,110]];
        if (direction === 'north') for (const i of [0,14,15,16,17]) joints[i] = null;
        const points = joints.map((joint, i) => {
          if (!joint) return null;
          let [x, y] = joint;
          if (side) x = x * .36 + (i === 0 ? 14 : 0) + (i === 4 || i === 7 ? hands * .33 : 0);
          if (action === 'hit') x -= (270-y)*(.17+frame*.09);
          if (action === 'death') return [411-y*.78, 345+x*.62];
          return [256+x*sign, y];
        });
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 512, 512);
        ctx.lineCap = 'round';
        ctx.lineWidth = 9;
        bones.forEach(([a, b], i) => {
          if (!points[a] || !points[b]) return;
          ctx.globalAlpha = .65;
          ctx.strokeStyle = colors[i];
          ctx.beginPath();
          ctx.moveTo(...points[a]);
          ctx.lineTo(...points[b]);
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
        points.forEach((point, i) => {
          if (!point) return;
          ctx.fillStyle = colors[i];
          ctx.beginPath();
          ctx.arc(...point, 4, 0, Math.PI*2);
          ctx.fill();
        });
        images[name] = encode();
      }
      return images;
    }, { source, jobs });
  } finally {
    await browser.close();
  }
  const uploads = {};
  for (const [name, data] of Object.entries(images)) {
    uploads[name] = await uploadGuide(base, Buffer.from(data, 'base64'));
  }
  return uploads;
}

export async function uploadGuide(base, bytes) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const form = new FormData();
  form.append('image', new Blob([bytes], { type: 'image/png' }), `astral-${hash}.png`);
  form.append('subfolder', 'astral-guides');
  const response = await fetch(new URL('/upload/image', base), {
    method: 'POST', body: form, signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw Error(`ComfyUI guide upload HTTP ${response.status}`);
  const { name, subfolder } = await response.json();
  return subfolder ? `${subfolder}/${name}` : name;
}

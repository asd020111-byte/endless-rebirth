import fs from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { acquireDispatch, artCache, dispatchOwner, recoverDispatch } from './astral-art-paths.mjs';
import { guidedCache, guidedGraph, guidedJobs, missingGuidedJobs, prepareGuides, uploadGuide, weights } from './astral-guided.mjs';

const base = process.env.ASTRAL_COMFY_URL || 'http://127.0.0.1:8188';
const cache = artCache();
const client = 'astral-art-factory-v1';
const preferredModel = 'v1-5-pruned-emaonly.safetensors';
const style = 'original anime fantasy RPG game asset, crisp ink contour, hand-painted cel shading, compact silhouette, no text';
const hero = 'adult chibi swordsman, tapered face, teal eyes, ebony side-swept short hair, silver blue armor, turquoise scarf, navy cape, straight silver sword with gold crossguard and turquoise gem';
const jobs = {
  swordsman: hero + ', full body front view, solid bright magenta background',
  forest: 'seamless top down mossy forest floor texture, tiny ferns and stone flecks, muted jade',
  monster: 'small forest spirit, jade leaf ears, amber eyes, dark moss mantle, solid bright magenta background',
  slash: 'single blue crescent slash with gold sparks, solid black background',
  equipment: 'one straight silver sword with turquoise gem and gold crossguard, centered on solid dark navy background',
  pet: 'one small burnt-orange fox familiar with a luminous teal tail tip, whole body, bright magenta background',
  npc: 'one stargazer librarian in a cream and indigo robe carrying a brass lantern, whole body, bright magenta background',
};

async function api(path, body) {
  const result = await fetch(new URL(path, base), {
    signal: AbortSignal.timeout(10_000),
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!result.ok) throw Error(`${path} HTTP ${result.status}: ${(await result.text()).slice(0, 500)}`);
  return result;
}

const json = async (path, body) => (await api(path, body)).json();
const nodes = ['CheckpointLoaderSimple', 'CLIPTextEncode', 'EmptyLatentImage', 'KSampler', 'VAEDecode', 'SaveImage'];
const [stats, info, queue] = await Promise.all([
  json('/system_stats'), json('/object_info'), json('/queue'),
]);
const models = info.CheckpointLoaderSimple?.input.required.ckpt_name[0] || [];
const device = stats.devices.find(item => item.type === 'cuda');
const serverArgs = stats.system.argv || [];
const lowVram = serverArgs.includes('--lowvram');
const missing = nodes.filter(name => !info[name]);
const matching = pattern => Object.keys(info).filter(name => pattern.test(name));
const choices = (node, option) => {
  const entry = info[node]?.input?.required?.[option];
  return Array.isArray(entry?.[0]) ? entry[0] : entry?.[1]?.options || [];
};
const extensions = {
  ipAdapter: matching(/IPAdapter/i),
  ipAdapterModels: choices('IPAdapterModelLoader', 'ipadapter_file'),
  controlNet: {
    nodes: matching(/ControlNet/i),
    models: choices('ControlNetLoader', 'control_net_name'),
    poseNodes: matching(/OpenPose|DWPose|DWPreprocessor/i),
  },
  clipVisionModels: choices('CLIPVisionLoader', 'clip_name'),
  backgroundRemoval: {
    nodes: matching(/Rembg|remove.?background|background.?remov/i),
    models: choices('LoadBackgroundRemovalModel', 'bg_removal_name'),
  },
  animation: {
    nodes: matching(/AnimateDiff|FrameInterpolat|VHS_VideoCombine/i),
    models: choices('FrameInterpolationModelLoader', 'model_name'),
  },
};
console.log(JSON.stringify({ server: stats.system.comfyui_version, device, models, lowVram,
  running: queue.queue_running.length, pending: queue.queue_pending.length,
  extensions, missing, cache: cache.href, dispatchOwner: await dispatchOwner(cache),
}, null, 2));

function graph(model, name, seed, prefix) {
  const node = (class_type, inputs) => ({ class_type, inputs });
  return {
    1: node('CheckpointLoaderSimple', { ckpt_name: model }),
    2: node('CLIPTextEncode', { clip: ['1', 1], text: `${style}, ${jobs[name]}` }),
    3: node('CLIPTextEncode', { clip: ['1', 1], text: 'cropped, duplicate, extra limbs, watermark, letters, blurry' }),
    4: node('EmptyLatentImage', { batch_size: 1, width: 512, height: 512 }),
    5: node('KSampler', { model: ['1', 0], positive: ['2', 0], negative: ['3', 0],
      latent_image: ['4', 0], seed, steps: 20, cfg: 7, sampler_name: 'euler', scheduler: 'normal', denoise: 1 }),
    6: node('VAEDecode', { samples: ['5', 0], vae: ['1', 2] }),
    7: node('SaveImage', { images: ['6', 0], filename_prefix: prefix }),
  };
}

async function readProgress(file) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return {}; }
}

async function writeProgress(file, value) {
  const temp = new URL(file.pathname.split('/').at(-1) + '.tmp', cache);
  await fs.writeFile(temp, JSON.stringify(value, null, 2));
  await fs.rename(temp, file);
}

async function ensureGpuAvailable() {
  const deadline = Date.now() + 10 * 60_000;
  while (true) {
    const current = await json('/queue');
    if (!current.queue_running.length && !current.queue_pending.length) break;
    if (Date.now() >= deadline) throw Error('等待 ComfyUI 佇列逾時。再次執行會接續工作。');
    await wait(2500);
  }
  const currentDevice = (await json('/system_stats')).devices.find(item => item.type === 'cuda');
  if (!currentDevice || currentDevice.vram_free < 3 * 1024 ** 3) throw Error('GPU 可用顯存低於 3 GiB。');
}

async function findJob(prefix) {
  const matches = job => job[2]?.['7']?.inputs?.filename_prefix === prefix && job[3]?.client_id === client;
  const current = await json('/queue');
  const queued = [...current.queue_running, ...current.queue_pending].find(matches);
  if (queued) return queued[1];
  const history = await json('/history?max_items=100');
  return Object.entries(history).find(([, result]) => matches(result.prompt))?.[0];
}

async function finish(id, target) {
  for (let poll = 0; poll < 300; poll++) {
    const result = (await json('/history/' + encodeURIComponent(id)))[id];
    if (result) {
      const images = result.outputs?.['7']?.images;
      if (result.status?.status_str !== 'success' || images?.length !== 1) {
        return { error: JSON.stringify(result.status) };
      }
      const { filename, subfolder, type } = images[0];
      const query = new URLSearchParams({ filename, subfolder, type });
      const png = Buffer.from(await (await api('/view?' + query)).arrayBuffer());
      if (png.length < 1024 || png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
          png.readUInt32BE(16) !== 512 || png.readUInt32BE(20) !== 512) return { error: 'PNG 檢查失敗' };
      await fs.writeFile(target, png);
      return { filename, sha256: createHash('sha256').update(png).digest('hex') };
    }
    if (poll % 15 === 0) console.log(`等待 ${id}`);
    await wait(2000);
  }
  throw Error(`等候逾時，已保存 prompt ID ${id}，下次執行會接續。`);
}

async function generate(names, guided = false, qualityRetry = false) {
  const model = process.env.ASTRAL_CHECKPOINT || preferredModel;
  if (!models.includes(model) || missing.length || !device) {
    throw Error('請確認 ComfyUI 已提供指定模型、CUDA 裝置及工作流程節點。');
  }
  const source = guided ? guidedJobs : jobs;
  if (names.some(name => !Object.hasOwn(source, name))) throw Error('未知素材工作。');
  if (guided && (!info.IPAdapterAdvanced || !info.ControlNetApplyAdvanced ||
    !extensions.ipAdapterModels.includes(weights.adapter) ||
    !extensions.clipVisionModels.includes(weights.vision) ||
    !extensions.controlNet.models.includes(weights.control))) {
    throw Error('缺少 IPAdapter Plus、CLIP Vision 或 ControlNet OpenPose 權重或節點。');
  }
  const release = await acquireDispatch(cache);
  try {
    const guides = guided && await prepareGuides(base, Object.fromEntries(names.map(name => [name, source[name]])));
    const workflow = (name, seed, prefix) => {
      const result = graph(model, guided ? 'swordsman' : name, seed, prefix);
      if (!guided) return result;
      const conditioned = guidedGraph(result, source[name], { reference: guides.reference, pose: guides[name] });
      if (qualityRetry) {
        conditioned[11].inputs.weight = .55;
        conditioned[14].inputs.strength = 1.05;
        conditioned[14].inputs.end_percent = .96;
      }
      return conditioned;
    };
    const destination = guided ? guidedCache(cache) : cache;
    await fs.mkdir(destination, { recursive: true });
    for (const name of names) {
      const key = name + (qualityRetry ? '-qc' : '');
      const stateFile = new URL(key + '.progress.json', destination);
      const target = new URL(key + '.generated.png', destination);
      const state = await readProgress(stateFile);
      const recipe = createHash('sha256').update(JSON.stringify(workflow(name, 0, ''))).digest('hex');
      if (state.recipe && state.recipe !== recipe) throw Error(`${name} 生產配方已改，請先封存該工作的進度。`);
      state.recipe = recipe;
      if (state.sha256) {
        const existing = await fs.readFile(target).catch(error => { if (error.code !== 'ENOENT') throw error; });
        if (existing && createHash('sha256').update(existing).digest('hex') === state.sha256) {
          console.log(`${name} 已驗證 SHA-256 快取。`);
          continue;
        }
      }
      if (state.attempt > 2) throw Error(`${name} 已用完兩次生成嘗試：${state.lastError}`);
      for (let attempt = state.attempt || 1; attempt <= 2; attempt++) {
        const seed = guided ? (qualityRetry ? 165113 : 164002) + attempt - 1 :
          123456 + Object.keys(jobs).indexOf(name) * 100 + attempt - 1;
        state.prefix ||= `AstralFactory_${key}_${randomUUID()}`;
        await writeProgress(stateFile, { ...state, attempt, seed, model });
        state.id ||= await findJob(state.prefix);
        if (!state.id) {
          await ensureGpuAvailable();
          const result = await json('/prompt', {
            prompt: workflow(name, seed, state.prefix), client_id: client,
          });
          state.id = result.prompt_id;
        }
        await writeProgress(stateFile, { ...state, attempt, seed, model });
        const output = await finish(state.id, target);
        if (!output.error) {
          await writeProgress(stateFile, { ...state, ...output, attempt, seed, model });
          console.log(`${name} 通過 PNG 檢查，等待美術審核。`);
          break;
        }
        await writeProgress(stateFile, { recipe, attempt: attempt + 1, lastError: output.error });
        delete state.id;
        delete state.prefix;
        if (attempt === 2) throw Error(output.error);
        await wait(2500);
      }
    }
  } finally {
    await release();
  }
}

async function probePose(sample) {
  const release = await acquireDispatch(cache);
  const failures = [];
  try {
    const reference = sample ? await uploadGuide(base, await fs.readFile(sample)) : (await prepareGuides(base, {})).reference;
    for (const detector of ['DWPreprocessor', 'OpenposePreprocessor']) {
      if (!info[detector]) { failures.push(detector + ': missing node'); continue; }
      await ensureGpuAvailable();
      const result = await json('/prompt', {
        client_id: client,
        prompt: {
          1: { class_type: 'LoadImage', inputs: { image: reference } },
          2: { class_type: detector, inputs: {
            image: ['1', 0], detect_body: 'enable', detect_face: 'disable', detect_hand: 'disable', resolution: 512,
          } },
          7: { class_type: 'SaveImage', inputs: { images: ['2', 0], filename_prefix: `AstralProbe_${detector}` } },
        },
      });
      console.log(`${detector}: ${result.prompt_id}`);
      const output = await finish(result.prompt_id, new URL(`probe-${detector}.png`, cache));
      if (output.error) failures.push(detector + ': ' + output.error);
      else console.log(`${detector}: ${output.sha256}`);
    }
  } finally {
    await release();
  }
  if (failures.length) throw Error(failures.join('\n'));
}

const [command = 'status', ...names] = process.argv.slice(2);
if (command === 'generate') await generate(names.length ? names : Object.keys(jobs));
else if (command === 'guided') await generate(names.length ? names : missingGuidedJobs, true);
else if (command === 'guided-retry' && names.length) await generate(names, true, true);
else if (command === 'probe-pose') await probePose(names[0]);
else if (command === 'recover') console.log((await recoverDispatch(cache)) ? '已清理中斷的 GPU 派發鎖。' : 'GPU 派發鎖已清空。');
else if (command !== 'status') throw Error('使用 status、generate [素材名稱]、guided [影格名稱]、probe-pose 或 recover。');

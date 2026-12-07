import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';

async function profileFiles(directory, relative = '') {
  const files = new Map();
  const entries = await fs.readdir(path.join(directory, relative), { withFileTypes: true });
  for (const entry of entries) {
    const name = path.join(relative, entry.name);
    if (entry.isDirectory()) {
      for (const [child, hash] of await profileFiles(directory, name)) files.set(child, hash);
    } else if (entry.isFile()) {
      const digest = createHash('sha256');
      for await (const chunk of createReadStream(path.join(directory, name))) digest.update(chunk);
      files.set(name, digest.digest('hex'));
    } else {
      throw Error('驗收設定檔含有非一般檔案：' + name);
    }
  }
  return files;
}

export async function prepareProfile(root, state, log) {
  const local = process.env.LOCALAPPDATA;
  if (!local || !path.isAbsolute(local)) throw Error('找不到 Windows 本機應用程式資料目錄。');
  const key = createHash('sha256').update(path.resolve(root).toLowerCase()).digest('hex').slice(0, 16);
  const runtime = path.join(local, 'AstralAdventureDev', key);
  const profile = path.join(runtime, 'acceptance-browser');
  const legacy = path.join(state, 'acceptance-browser');

  await fs.mkdir(runtime, { recursive: true });
  const realRuntime = await fs.realpath(runtime);
  const realRoot = await fs.realpath(root);
  const relative = path.relative(realRoot.toLowerCase(), realRuntime.toLowerCase());
  if (!relative || (!relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))) {
    throw Error('驗收設定檔目錄必須位於專案外。');
  }
  const existing = await fs.lstat(profile).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (existing) {
    if (!existing.isDirectory() || existing.isSymbolicLink()) throw Error('驗收設定檔路徑不是一般目錄。');
    return profile;
  }

  const source = await fs.lstat(legacy).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!source) return profile;
  if (!source.isDirectory() || source.isSymbolicLink()) throw Error('舊驗收設定檔路徑不是一般目錄。');

  // Publish only a verified copy. Keep the original, even if the browser still holds a file.
  const staging = path.join(runtime, 'migration-' + randomUUID());
  try {
    const original = await profileFiles(legacy);
    await fs.cp(legacy, staging, { recursive: true, errorOnExist: true, force: false });
    const [copied, current] = await Promise.all([profileFiles(staging), profileFiles(legacy)]);
    if (original.size !== copied.size || original.size !== current.size ||
        [...original].some(([file, hash]) => copied.get(file) !== hash || current.get(file) !== hash)) {
      throw Error('複製期間舊設定檔有變動，或檔案雜湊不符。');
    }
    await fs.rename(staging, profile);
    await log('驗收設定檔已遷移並逐檔驗證 SHA-256：' + original.size + ' 個檔案，包含 Cookies 與本機存儲（如原本存在）。');
  } catch (error) {
    throw Error('驗收設定檔遷移未完成。請關閉舊驗收瀏覽器後再試。' + error.message, { cause: error });
  }
  return profile;
}

export async function launchAcceptanceBrowser(profile) {
  const { chromium } = await import('@playwright/test');
  const lastBrowser = await fs.readFile(path.join(profile, 'Last Browser'), 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  const channel = /chrome\.exe/i.test(lastBrowser) ? 'chrome' : 'msedge';
  return chromium.launchPersistentContext(profile, {
    channel, headless: false, viewport: null, args: ['--no-first-run', '--disable-sync'],
  });
}

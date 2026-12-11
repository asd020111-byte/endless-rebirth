import {test, expect, type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS = '/home/hatch/workspace/goals/2-5d/hidden_files/town-map-art-2026-12-11/';
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
};
async function createCharacter(page: Page, name: string) {
  await page.goto('http://127.0.0.1:4173');
  await expect(page.locator('#creation')).toBeVisible();
  await page.getByPlaceholder('冒險者').fill(name);
  await page.getByRole('button', {name: '建立角色'}).click();
  await expect(page.locator('#creation')).toHaveCount(0);
  await expect(page.getByRole('button', {name: '副本', exact: true})).toBeVisible();
}
// 讀小地圖 canvas 上某一點的像素（小地圖為 2D canvas，可直接取色）。
async function mapPixel(page: Page, x: number, y: number) {
  return page.evaluate(
    ([x, y]) => {
      const canvas = document.querySelector('.town-map canvas') as HTMLCanvasElement;
      const c = canvas.getContext('2d')!;
      const d = c.getImageData(x, y, 1, 1).data;
      return [d[0], d[1], d[2]];
    },
    [x, y] as [number, number],
  );
}
const isBlue = (p: number[]) => p[2] > 120 && p[2] > p[0] + 30;
const isBrown = (p: number[]) => p[0] > 100 && p[0] > p[2] + 20 && p[1] > 60;

test('town map art: desktop town shows hand-drawn ground and mini-map', async ({page}) => {
  const errors = errorsOf(page);
  const t0 = Date.now();
  await createCharacter(page, '阿光');
  // manifest 列出兩張主城圖，皆可下載。
  const manifest = await page.evaluate(async () => {
    const res = await fetch('/assets/manifest.json');
    return res.json();
  });
  expect(manifest.effects['town-ground']).toBe('assets/town/ground.png');
  expect(manifest.effects['town-map']).toBe('assets/town/map.png');
  const res = await page.evaluate(async () => {
    const s = Date.now();
    const r = await fetch('/assets/town/ground.png');
    return {ok: r.ok, ms: Date.now() - s, bytes: Number(r.headers.get('content-length') ?? 0)};
  });
  expect(res.ok).toBe(true);
  expect(res.bytes).toBeGreaterThan(1_000_000);
  // 小地圖載入手繪圖：北側土路應為棕色、左緣為河水藍色，不再是舊平色 #243e32。
  await expect
    .poll(async () => isBrown(await mapPixel(page, 160, 40)), {timeout: 60000})
    .toBe(true);
  await expect
    .poll(async () => isBlue(await mapPixel(page, 10, 110)), {timeout: 60000})
    .toBe(true);
  const loadMs = Date.now() - t0;
  // 等 Phaser 貼圖載入（正式美術全數載入後主城背景才換圖），再截圖。
  await page.waitForTimeout(20000);
  await page.screenshot({path: SHOTS + 'desktop-town.png'});
  // 主城面板與存檔按鈕仍在、未被新地圖蓋住。
  await expect(page.getByRole('button', {name: '副本', exact: true})).toBeVisible();
  await expect(page.getByRole('button', {name: '匯出存檔'})).toBeVisible();
  expect(errors).toEqual([]);
  console.log('town map image loaded in ms:', loadMs, 'ground fetch ms:', res.ms);
});

test('town map art: world click-to-move, river/house collision, NPC interaction', async ({page}) => {
  const errors = errorsOf(page);
  await createCharacter(page, '阿光');
  await expect
    .poll(async () => isBrown(await mapPixel(page, 160, 40)), {timeout: 60000})
    .toBe(true);
  // R1：小地圖唯讀，不再負責移動。點世界地面移動：小地圖上的玩家藍點應向東移動。
  // 藍點是 #83c9ed 實心圓（約 150px 集中）；河水也有亮藍像素，故用 21px 滑動
  // 窗口取最多藍點的 x，而不是全部藍點的質心（會被河水拉偏）。
  const dotX = async () =>
    page.evaluate(() => {
      const canvas = document.querySelector('#town-minimap canvas') as HTMLCanvasElement;
      const c = canvas.getContext('2d')!;
      const d = c.getImageData(0, 0, 320, 220).data;
      const hist = new Array(320).fill(0);
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        if (Math.abs(r - 131) < 15 && Math.abs(g - 201) < 15 && Math.abs(b - 237) < 15) hist[(i / 4) % 320]++;
      }
      let best = -1;
      let bestN = 0;
      for (let x = 0; x < 320; x++) {
        let n = 0;
        for (let k = Math.max(0, x - 10); k <= Math.min(319, x + 10); k++) n += hist[k];
        if (n > bestN) {
          bestN = n;
          best = x;
        }
      }
      return bestN > 20 ? best : -1;
    });
  await expect.poll(async () => dotX(), {timeout: 15000}).toBeGreaterThan(150);
  const before = await dotX();
  await page.mouse.click(900, 400); // 世界地面東側（Phaser 畫布）
  await expect.poll(async () => dotX(), {timeout: 10000}).toBeGreaterThan(before + 20);
  const hint = page.locator('#town-interact p');
  const interact = page.locator('#town-interact button');
  // 方向鍵向左走：河（地圖 x<30）擋住，玩家停在河岸，提示不變、互動仍禁用。
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(2600);
  await page.keyboard.up('ArrowLeft');
  await expect(hint).toHaveText('點擊地圖或方向鍵移動');
  await expect(interact).toBeDisabled();
  // R1：小地圖藍點的（x,y）地圖座標（21px 滑動窗口取最多藍點的格）。
  // 無頭軟體渲染下幀率不穩，固定秒數的方向鍵移動不可靠，故以下改為
  // 按藍點位置／互動提示輪詢，走到位才放開按鍵。
  const dotPos = async () =>
    page.evaluate(() => {
      const canvas = document.querySelector('#town-minimap canvas') as HTMLCanvasElement;
      const c = canvas.getContext('2d')!;
      const d = c.getImageData(0, 0, 320, 220).data;
      const hx = new Array(320).fill(0);
      const hy = new Array(220).fill(0);
      for (let i = 0; i < d.length; i += 4) {
        if (Math.abs(d[i] - 131) < 15 && Math.abs(d[i + 1] - 201) < 15 && Math.abs(d[i + 2] - 237) < 15) {
          const px = (i / 4) % 320;
          const py = Math.floor(i / 4 / 320);
          hx[px]++;
          hy[py]++;
        }
      }
      const best = (h: number[], n: number) => {
        let bi = -1;
        let bn = 0;
        for (let x = 0; x < n; x++) {
          let s = 0;
          for (let k = Math.max(0, x - 10); k <= Math.min(n - 1, x + 10); k++) s += h[k];
          if (s > bn) {
            bn = s;
            bi = x;
          }
        }
        return bn > 20 ? bi : -1;
      };
      return {x: best(hx, 320), y: best(hy, 220)};
    });
  // 方向鍵向北走到 y<60 再向東：商店房子西牆擋住，進入 35px 互動範圍。
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await dotPos()).y, {timeout: 10000}).toBeLessThan(60);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowRight');
  await expect(hint).toHaveText('附近：商店', {timeout: 10000});
  await page.keyboard.up('ArrowRight');
  await expect(interact).toBeEnabled();
  await page.screenshot({path: SHOTS + 'town-map-near-shop.png'});
  await interact.click();
  await expect(page.locator('#town section h3')).toHaveText('商店');
  // 收起面板後向南（避開旅館房子）→向西到河岸→向南到 y>165→向東到公會房子西牆，互動開啟公會面板。
  await page.getByRole('button', {name: '收起'}).click();
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await dotPos()).y, {timeout: 10000}).toBeGreaterThan(90);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await dotPos()).x, {timeout: 10000}).toBeLessThan(40);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await dotPos()).y, {timeout: 10000}).toBeGreaterThan(165);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowRight');
  await expect(hint).toHaveText('附近：公會委託', {timeout: 10000});
  await page.keyboard.up('ArrowRight');
  await interact.click();
  await expect(page.locator('#town section')).toContainText('每日目標');
  expect(errors).toEqual([]);
});

test('town map art: portrait mobile town', async ({page}) => {
  const errors = errorsOf(page);
  await page.setViewportSize({width: 390, height: 844});
  await createCharacter(page, '阿光');
  await expect
    .poll(async () => isBrown(await mapPixel(page, 160, 40)), {timeout: 60000})
    .toBe(true);
  await page.waitForTimeout(15000);
  await page.screenshot({path: SHOTS + 'portrait-town.png'});
  // 無橫向溢出，主城面板與存檔按鈕仍可見。
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.getByRole('button', {name: '副本', exact: true})).toBeVisible();
  expect(errors).toEqual([]);
});

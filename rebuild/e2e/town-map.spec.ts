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
  // 小地圖載入手繪圖：中央十字路口應為土路棕色、左緣為河水藍色，不再是舊平色 #243e32。
  await expect
    .poll(async () => isBrown(await mapPixel(page, 200, 120)), {timeout: 60000})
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

test('town map art: mini-map walking, river/house collision, NPC interaction', async ({page}) => {
  const errors = errorsOf(page);
  await createCharacter(page, '阿光');
  await expect
    .poll(async () => isBrown(await mapPixel(page, 200, 120)), {timeout: 60000})
    .toBe(true);
  const canvas = page.locator('.town-map canvas');
  const box = (await canvas.boundingBox())!;
  const clickAt = async (mx: number, my: number) => {
    await page.mouse.click(box.x + (mx / 320) * box.width, box.y + (my / 220) * box.height);
    await page.waitForTimeout(2500);
  };
  const hint = page.locator('.town-map p');
  const interact = page.getByRole('button', {name: '與附近NPC互動'});
  // 點河流（15,110）應被擋下：玩家仍在中央十字路口，提示不變、互動仍禁用。
  await clickAt(15, 110);
  await expect(hint).toHaveText('點擊地圖或方向鍵移動');
  await expect(interact).toBeDisabled();
  // 點商店房子正下方 (160,60)：可走到、進入 35px 互動範圍，點互動開啟商店面板。
  await clickAt(160, 60);
  await expect(hint).toHaveText('附近：商店');
  await expect(interact).toBeEnabled();
  await page.screenshot({path: SHOTS + 'town-map-near-shop.png'});
  await interact.click();
  await expect(page.locator('#town section h3')).toHaveText('商店');
  // 方向鍵移動：向左走 20px 後再點公會委託附近 (95,175)，互動開啟公會面板。
  await canvas.focus();
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(800);
  await clickAt(95, 175);
  await expect(hint).toHaveText('附近：公會委託', {timeout: 15000});
  await interact.click();
  await expect(page.locator('#town section')).toContainText('每日目標');
  expect(errors).toEqual([]);
});

test('town map art: portrait mobile town', async ({page}) => {
  const errors = errorsOf(page);
  await page.setViewportSize({width: 390, height: 844});
  await createCharacter(page, '阿光');
  await expect
    .poll(async () => isBrown(await mapPixel(page, 200, 120)), {timeout: 60000})
    .toBe(true);
  await page.waitForTimeout(15000);
  await page.screenshot({path: SHOTS + 'portrait-town.png'});
  // 無橫向溢出，主城面板與存檔按鈕仍可見。
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.getByRole('button', {name: '副本', exact: true})).toBeVisible();
  expect(errors).toEqual([]);
});

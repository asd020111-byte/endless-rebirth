import {test, expect, type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS = '/home/hatch/workspace/goals/2-5d/hidden_files/town-fullscreen-r1-2026-12-11/';
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
};
async function createCharacter(page: Page, name: string, body: '男性' | '女性' = '男性') {
  await page.goto('http://127.0.0.1:4173');
  await expect(page.locator('#creation')).toBeVisible();
  await page.getByRole('button', {name: body, exact: true}).click();
  await page.getByPlaceholder('冒險者').fill(name);
  await page.getByRole('button', {name: '建立角色'}).click();
  await expect(page.locator('#creation')).toHaveCount(0);
  await expect(page.getByRole('button', {name: '副本', exact: true})).toBeVisible();
}
// 讀小地圖 canvas 上某一點的像素（小地圖為 2D canvas，可直接取色）。
async function mapPixel(page: Page, x: number, y: number) {
  return page.evaluate(
    ([x, y]) => {
      const canvas = document.querySelector('#town-minimap canvas') as HTMLCanvasElement;
      const c = canvas.getContext('2d')!;
      const d = c.getImageData(x, y, 1, 1).data;
      return [d[0], d[1], d[2]];
    },
    [x, y] as [number, number],
  );
}
const isBlue = (p: number[]) => p[2] > 120 && p[2] > p[0] + 30;
const isBrown = (p: number[]) => p[0] > 100 && p[0] > p[2] + 20 && p[1] > 60;
async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
// R1 驗收：滿版主城、無黑色側邊／底部大面板、只有一張小地圖（右上）、左上文字不重疊。
async function checkFullscreen(page: Page) {
  await expect
    .poll(async () => isBrown(await mapPixel(page, 160, 40)), {timeout: 60000})
    .toBe(true);
  await expect
    .poll(async () => isBlue(await mapPixel(page, 10, 110)), {timeout: 60000})
    .toBe(true);
  await page.waitForTimeout(15000); // 等 Phaser 貼圖載入，主城背景換成手繪石板廣場
  const status = page.locator('#town-status');
  await expect(status).toBeVisible();
  await expect(status).toContainText('星界營地');
  const statusBox = (await status.boundingBox())!;
  expect(statusBox.height).toBeLessThan(40); // 單行，不再是舊版兩行重疊文字
  const mini = page.locator('#town-minimap');
  await expect(mini).toBeVisible();
  const miniBox = (await mini.boundingBox())!;
  expect(statusBox.x + statusBox.width).toBeLessThanOrEqual(miniBox.x - 4); // 狀態條與小地圖不重疊
  // 只有一張小地圖：#town 內沒有第二張小地圖，也沒有常駐角色預覽。
  await expect(page.locator('#town .town-map canvas')).toHaveCount(0);
  await expect(page.locator('.town-preview')).toHaveCount(0);
  // 主城面板收起時，畫面中央是遊戲畫布而非黑色面板。
  const el = await page.evaluate(() => {
    const e = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    return e ? e.tagName + '.' + String(e.className) : '';
  });
  expect(el).toContain('CANVAS');
  // 左側直排功能鍵在左緣，底部互動鍵在底部中央。
  await expect(page.getByRole('button', {name: '副本', exact: true})).toBeVisible();
  const interact = page.locator('#town-interact');
  await expect(interact).toBeVisible();
  const iBox = (await interact.boundingBox())!;
  expect(Math.abs(iBox.x + iBox.width / 2 - (await page.viewportSize())!.width / 2)).toBeLessThan(120);
  expect(await overflow(page)).toBeLessThanOrEqual(1);
}

test('R1 desktop 1280x800: fullscreen town, single minimap, no side panel', async ({page}) => {
  const errors = errorsOf(page);
  await page.setViewportSize({width: 1280, height: 800});
  await createCharacter(page, '小星');
  await checkFullscreen(page);
  await page.screenshot({path: SHOTS + 'desktop-town.png'});
  expect(errors).toEqual([]);
});

test('R1 portrait mobile 390x844: fullscreen town, HUD does not overlap', async ({page}) => {
  const errors = errorsOf(page);
  await page.setViewportSize({width: 390, height: 844});
  await createCharacter(page, '小月', '女性');
  await checkFullscreen(page);
  await page.screenshot({path: SHOTS + 'portrait-town.png'});
  expect(errors).toEqual([]);
});

test('R1 landscape mobile 844x390: fullscreen town', async ({page}) => {
  const errors = errorsOf(page);
  await page.setViewportSize({width: 844, height: 390});
  await createCharacter(page, '阿光');
  await checkFullscreen(page);
  await page.screenshot({path: SHOTS + 'landscape-town.png'});
  expect(errors).toEqual([]);
});

test('R1 world movement: click-to-move, keyboard to shop, occlusion behind inn roof', async ({page}) => {
  const errors = errorsOf(page);
  await page.setViewportSize({width: 1280, height: 800});
  await createCharacter(page, '小星');
  await expect
    .poll(async () => isBrown(await mapPixel(page, 160, 40)), {timeout: 60000})
    .toBe(true);
  await page.waitForTimeout(15000);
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
  // 點世界地面向東移動（小地圖藍點東移），等走到目標附近再按方向鍵。
  const before = await dotX();
  await page.mouse.click(900, 400);
  await expect.poll(async () => dotX(), {timeout: 10000}).toBeGreaterThan(before + 20);
  await expect.poll(async () => dotX(), {timeout: 10000}).toBeGreaterThan(205);
  // 方向鍵向西再向北，走到商店門口：玩家在商店前方完整可見，互動鍵出現。
  const hint = page.locator('#town-interact p');
  const interact = page.locator('#town-interact button');
  // 依小地圖位置輪詢停鍵（固定秒數在 FPS 變化時會過衝，素材壓縮後移動更順）。
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => dotX(), {timeout: 10000}).toBeLessThan(188);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowUp');
  try { await expect(hint).toHaveText('附近：商店', {timeout: 15000}); }
  finally { await page.keyboard.up('ArrowUp'); }
  await expect(interact).toBeEnabled();
  await page.screenshot({path: SHOTS + 'near-shop.png'});
  // 向左再向下，走到旅館屋頂東側後方：屋頂遮住玩家下半身（Y 排序遮擋），
  // 互動距離內仍可認出旅館，頭部露出屋頂邊緣。
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => dotX(), {timeout: 10000}).toBeLessThan(105);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowDown');
  await expect(hint).toHaveText('附近：旅館／補給', {timeout: 15000});
  await page.screenshot({path: SHOTS + 'occluded-behind-roof.png'});
  expect(errors).toEqual([]);
});

test('R1 panel state memory: picking a title keeps the achievements panel open', async ({page}) => {
  const errors = errorsOf(page);
  await page.setViewportSize({width: 1280, height: 800});
  await createCharacter(page, '小星');
  // 種入已解鎖的精靈獵手稱號（舊 bug：選稱號後面板跳回預設頁）。
  await page.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
    const a = v.profile.achievements ?? {};
    v.profile.achievements = {
      ...a,
      elfKingdomClears: 1,
      unlocked: {...(a.unlocked ?? {}), 'elf-hunter': Date.now()},
      titles: ['精靈獵手'],
    };
    v.profile.lastSeen = Date.now();
    localStorage.setItem('endless-rebirth-v1', JSON.stringify(v));
    location.reload();
  });
  await expect(page.getByRole('button', {name: '副本', exact: true})).toBeVisible();
  await page.getByRole('button', {name: '成就', exact: true}).click();
  await expect(page.locator('#town section h3')).toContainText('成就');
  // 面板展開時底部互動鍵隱藏（不壓到卡片角落）。
  await expect(page.locator('#town-interact')).toBeHidden();
  await page.getByRole('button', {name: '精靈獵手', exact: true}).click();
  await expect(page.locator('#town section h3')).toContainText('成就', {timeout: 10000});
  await expect(page.locator('#town')).toContainText('稱號「精靈獵手」');
  await page.screenshot({path: SHOTS + 'panel-state-memory.png'});
  // 收起後互動鍵回到畫面。
  await page.getByRole('button', {name: '收起'}).click();
  await expect(page.locator('#town')).toBeHidden();
  await expect(page.locator('#town-interact')).toBeVisible();
  expect(errors).toEqual([]);
});

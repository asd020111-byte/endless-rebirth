const { test, expect } = require('@playwright/test');

test('the later dungeons render a crowded encounter and cull distant enemies', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const report = await page.evaluate(() => {
    meta.gold = 60;
    meta.guildXP = 60;
    auto = false;
    const original = drawMonster;
    let drawn = 0;
    drawMonster = enemy => { drawn++; original(enemy); };
    return [1, 2].map(index => {
      enterDungeon(index);
      const start = { x: p.x, y: p.y };
      en = Array.from({ length: 100 }, (_, i) => ({
        x: i < 40 ? p.x + 85 + i % 8 * 5 : 250 + i % 8 * 5,
        y: i < 40 ? p.y + Math.floor(i / 8) * 12 : 300 + i % 7 * 4,
        type: i % 3,
        hp: 1000,
      }));
      const before = drawn;
      draw(0);
      const visible = drawn - before;
      for (let frame = 0; frame < 60; frame++) {
        tick(1 / 60);
        draw(1 / 60);
      }
      return { start, visible, enemies: en.length };
    });
  });
  expect(report).toEqual([
    { start: { x: 1800, y: 1400 }, visible: 40, enemies: 100 },
    { start: { x: 2000, y: 1600 }, visible: 40, enemies: 100 },
  ]);
  expect(errors).toEqual([]);
});

async function enterForest(page) {
  await page.getByRole('button', { name: '回城', exact: true }).click();
  await page.getByRole('button', { name: /選擇副本/ }).click();
  await page.getByRole('button', { name: /翠語森林/ }).click();
}

test('dungeon camera follows input, zooms and preserves the legacy character', async ({ page, isMobile }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('er01')) localStorage.setItem('er01', JSON.stringify({
      gold: 47, gear: 2, level: 8, xp: 1, job: '劍士', stamp: Date.now(),
    }));
  });
  await page.goto('/');
  await expect(page.locator('#minimap')).toBeHidden();
  await enterForest(page);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(errors).toEqual([]);
  await expect(page.locator('#minimap')).toBeVisible();
  await expect(page.locator('#hud')).toContainText('Lv.8');
  await page.getByRole('button', { name: '自動 ON' }).click();
  const readPosition = () => page.evaluate(() => {
    const transform = {};
    dungeonWorld.transform({
      scale(zoom) { transform.zoom = zoom; },
      translate(x, y) { transform.left = -x; transform.top = -y; },
    });
    return { ...transform, x: p.x, y: p.y };
  });
  const coordinates = page.locator('#map-coordinates');
  await expect(coordinates).toHaveText(/^X \d+ · Y \d+$/);
  const start = await readPosition();

  if (isMobile) {
    const box = await page.locator('#joy').boundingBox();
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width - 5, y: box.y + box.height / 2 }],
    });
    await expect.poll(async () => (await readPosition()).x).toBeGreaterThan(start.x + 60);
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  } else {
    await page.keyboard.down('d');
    await expect.poll(async () => (await readPosition()).x).toBeGreaterThan(start.x + 60);
    await page.keyboard.up('d');
  }
  await expect.poll(async () => (await readPosition()).left).toBeGreaterThan(start.left + 40);
  const stopped = await readPosition();
  await expect(coordinates).toHaveText('X ' + Math.round(stopped.x) + ' · Y ' + Math.round(stopped.y));
  const zoom = page.getByRole('button', { name: '切換鏡頭縮放' });
  for (const [label, ratio] of [['75%', 0.75], ['125%', 1.25], ['100%', 1]]) {
    await zoom.click();
    await expect(zoom).toHaveText(label);
    await expect.poll(async () => Math.abs((await readPosition()).zoom - ratio)).toBeLessThan(0.02);
  }
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: viewport.width - 35, height: viewport.height - 90 });
  await expect.poll(async () => (await readPosition()).x).toBeCloseTo(stopped.x, 1);
  expect((await readPosition()).y).toBeCloseTo(stopped.y, 1);

  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '回城', exact: true }).click();
  await expect(page.locator('#minimap')).toBeHidden();
  const beforeReload = await page.evaluate(() => JSON.parse(localStorage.getItem('er01')));
  await page.reload();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('er01')));
  expect(saved).toMatchObject({ job: '劍士', level: 8, gear: 2, gold: beforeReload.gold });
  expect(saved.gold).toBeGreaterThanOrEqual(47);
  expect(saved).not.toHaveProperty('camera');
  expect(errors).toEqual([]);
});

test('spawn ring covers all directions and respects the map edges', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const width = 900, height = 600;
    const player = dungeonWorld.start();
    dungeonWorld.follow(player, width, height, 0, true);
    const ring = Array.from({ length: 8 }, (_, i) =>
      dungeonWorld.spawn(player, width, height, () => i / 8));
    const corner = { x: -20, y: -20 };
    dungeonWorld.keepInside(corner);
    dungeonWorld.follow(corner, width, height, 0, true);
    const nearEdge = Array.from({ length: 8 }, (_, i) =>
      dungeonWorld.spawn(corner, width, height, () => i / 8));
    return { player, ring, corner, nearEdge };
  });
  for (const [i, point] of result.ring.entries()) {
    const dx = point.x - result.player.x, dy = point.y - result.player.y;
    expect(Math.abs(dx) > 450 || Math.abs(dy) > 300).toBe(true);
    const angle = (Math.atan2(dy, dx) + 2 * Math.PI) % (2 * Math.PI);
    expect(angle).toBeCloseTo(i * Math.PI / 4);
  }
  expect(result.corner).toEqual({ x: 12, y: 12 });
  for (const point of result.nearEdge) {
    expect(point.x).toBeGreaterThanOrEqual(12);
    expect(point.y).toBeGreaterThanOrEqual(12);
    expect(point.x).toBeLessThanOrEqual(3188);
    expect(point.y).toBeLessThanOrEqual(2388);
    expect(point.x > 900 || point.y > 600).toBe(true);
  }
});

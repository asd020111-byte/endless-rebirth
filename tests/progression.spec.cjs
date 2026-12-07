const { test, expect } = require('@playwright/test');

test('save menu imports and exports the existing JSON contract', async ({ page }) => {
  await page.goto('/');
  const openSave = () => page.getByRole('button', { name: '存檔', exact: true }).click();
  await openSave();
  await page.getByLabel('匯入存檔').setInputFiles({
    name: 'legacy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      job: '遊俠', gold: 73, gear: 3, level: 8, skills: { 火焰: 4 }, materials: { 翠凝膠: 12 },
    })),
  });
  await expect(page.getByRole('heading', { name: '存檔管理' })).toBeHidden();
  await openSave();
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: '匯出 JSON' }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe('endless-rebirth-save.json');
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  expect(JSON.parse(Buffer.concat(chunks).toString('utf8'))).toMatchObject({
    job: '遊俠', gold: 73, gear: 3, level: 8, skills: { 火焰: 4 }, materials: { 翠凝膠: 12 },
  });
});

test('auto combat pursues natural spawns and collects loot without player input', async ({ page }) => {
  await page.goto('/');
  const run = await page.evaluate(() => {
    meta.autoChoices = true;
    enterDungeon(0);
    let state = 733;
    const random = Math.random;
    Math.random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
    try {
      for (let i = 0; i < 1800 && !inTown; i++) {
        tick(1 / 30);
        dungeonWorld.follow(p, W, H, 1 / 30);
      }
    } finally {
      Math.random = random;
    }
    return { kills: p.kills, gold: meta.gold, level: p.lv, paused, pending: meta.pendingSkills };
  });
  expect(run.kills).toBeGreaterThanOrEqual(5);
  expect(run.gold).toBeGreaterThanOrEqual(5);
  expect(run.level).toBeGreaterThanOrEqual(2);
  expect(run.paused).toBe(false);
  expect(run.pending).toBe(0);
});

test('legacy progression survives and auto choices collect, upgrade and heal', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('er01')) return;
    localStorage.setItem('er01', JSON.stringify({
      job: '劍士', gold: 77, gear: 2, level: 4, xp: 19, potions: 1,
      skills: { 火焰: 3, 旋風: 1, 雷電: 2 }, stamp: Date.now(),
    }));
  });
  await page.goto('/');
  await page.getByRole('button', { name: '養成', exact: true }).click();
  await page.getByRole('button', { name: '冒險進度與技能' }).click();
  await page.getByRole('button', { name: '自動選技能及喝藥 OFF' }).click();
  const saved = await page.evaluate(() => {
    enterDungeon(0);
    p.hp = 35;
    meta.adventureXP = 11;
    loot.push({ x: p.x, y: p.y, chest: true, boss: true });
    tick(.01);
    return JSON.parse(localStorage.getItem('er01'));
  });
  expect(saved).toMatchObject({
    level: 5, gold: 87, gear: 2, adventureLevel: 2, adventureXP: 7, shards: 5,
    potions: 0, pendingSkills: 0, autoChoices: true,
    skills: { 火焰: 3, 旋風: 1, 雷電: 2, 流星: 1 },
  });
  await page.reload();
  await page.getByRole('button', { name: '養成', exact: true }).click();
  await page.getByRole('button', { name: '冒險進度與技能' }).click();
  await expect(page.getByText(/冒險 Lv.2.*星晶 5/)).toBeVisible();
  await page.getByRole('button', { name: '購買生命藥水 · 3 星晶' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('er01'))))
    .toMatchObject({ shards: 2, potions: 1, level: 5 });
});

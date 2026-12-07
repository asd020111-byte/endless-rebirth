const { test, expect } = require('@playwright/test');

test('forest presentation renders the packaged art and plays the combat states', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => astralArt.ready())).toBe(true);
  await page.evaluate(() => {
    const original = astralArt.hero;
    window.townAnimations = {};
    astralArt.hero = (...args) => {
      const drawn = original(...args);
      if (inTown && drawn) window.townAnimations[args[2]] = args[1].facing;
      return drawn;
    };
  });
  await expect.poll(() => page.evaluate(() => window.townAnimations.idle)).toBe('south');
  await page.keyboard.down('d');
  try {
    await expect.poll(() => page.evaluate(() => window.townAnimations.walk)).toBe('east');
  } finally {
    await page.keyboard.up('d');
  }
  await page.evaluate(() => { townActor().x = W * .5; townActor().y = H * .65; });
  const preview = await page.context().newPage();
  await preview.goto('/art/astral/animation.html');
  await expect(preview.getByRole('status')).toContainText('原圖擷取');
  await preview.getByLabel('動作').selectOption('death');
  await expect(preview.getByRole('status')).toContainText('缺少正式倒地影格');
  expect(await preview.evaluate(() => astralArt.metadata().revision)).toBe(
    await page.evaluate(() => astralArt.metadata().revision));
  await preview.close();
  await page.getByRole('button', { name: '養成', exact: true }).click();
  await page.getByRole('button', { name: '角色外觀', exact: true }).click();
  await expect.poll(() => page.getByAltText('銀甲劍士').evaluate(img => img.naturalWidth)).toBe(1086);
  await page.getByRole('button', { name: /髮色/ }).click();
  await page.getByRole('button', { name: /服裝染色/ }).click();
  await expect.poll(() => page.getByRole('img', { name: '劍士目前外觀' }).evaluate(canvas =>
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) =>
      index % 4 === 3 && value > 0))).toBe(true);
  await page.getByRole('button', { name: '套用並返回戰鬥' }).click();
  await page.getByRole('button', { name: '回城', exact: true }).click();
  await page.getByRole('button', { name: /選擇副本/ }).click();
  await page.getByRole('button', { name: /翠語森林/ }).click();
  await page.getByRole('button', { name: '自動 ON' }).click();
  await expect.poll(() => page.evaluate(() => astralArt.ready())).toBe(true);
  await expect.poll(() => page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 80;
    const context = canvas.getContext('2d');
    const actor = { x: 40, y: 55, facing: 'south' };
    astralArt.hero(context, actor, 'idle', 0);
    const base = canvas.toDataURL();
    context.clearRect(0, 0, 80, 80);
    astralArt.hero(context, actor, 'idle', 0, appearance());
    return canvas.toDataURL() !== base;
  })).toBe(true);
  const atlas = await (await page.request.get('/art/astral/swordsman.json')).json();
  const source = await page.request.get('/art/astral/swordsman-approved.png?v=' + atlas.approved.revision);
  expect(source.ok()).toBe(true);
  const png = await source.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([1536, 1024, 6]);
  expect(atlas.approved.missing.death.substitute).toBe('hit');
  expect(atlas.directions).toEqual(['south', 'west', 'east', 'north']);
  expect(Object.values(atlas.animations).map(animation => animation.frames)).toEqual([4, 6, 5, 3, 5, 4]);
  await page.evaluate(() => {
    window.rendered = {};
    for (const key of ['hero', 'terrain', 'monster', 'slash', 'spell', 'familiar']) {
      const original = astralArt[key];
      astralArt[key] = (...args) => {
        const drawn = original(...args);
        if (drawn) window.rendered[key === 'hero' ? args[2] : key === 'spell' ? args[1].kind : key] = true;
        return drawn;
      };
    }
    // Seed nearby enemies without waiting for the edge-spawned wave to cross the map.
    en.push({ x: p.x + 37, y: p.y, hp: 2000, type: 0 });
    p.skills.雷電 = p.skills.旋風 = 1;
    attack = 0;
  });
  await expect.poll(() => page.evaluate(() => ['idle', 'attack', 'terrain', 'monster', 'slash', 'flame',
    'lightning', 'whirlwind', 'familiar']
    .every(state => window.rendered[state]))).toBe(true);
  await page.evaluate(() => { meta.advanced = '魔劍士'; awakeningSkill(); });
  await expect.poll(() => page.evaluate(() => window.rendered.cast)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('forest.png') });
  await page.evaluate(() => {
    p.hp = 2;
    en.push({ x: p.x, y: p.y, hp: 2000, type: 1 });
  });
  await expect.poll(() => page.evaluate(() => window.rendered.hit)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.rendered.death)).toBe(true);
  await expect(page.locator('#minimap')).toBeHidden();
  expect(errors).toEqual([]);
});

const { test, expect } = require('@playwright/test');

test('the forest boss wave awards its chest through the normal combat loop', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('er01', JSON.stringify({
    job: '劍士', level: 12, gear: 12, gold: 0, stamp: Date.now(), autoChoices: true,
    skills: { 火焰: 6, 旋風: 5, 雷電: 2 },
  })));
  await page.goto('/');
  await page.getByRole('button', { name: '回城', exact: true }).click();
  await page.getByRole('button', { name: /選擇副本/ }).click();
  await page.getByRole('button', { name: /翠語森林/ }).click();
  const encounter = await page.evaluate(() => {
    p.t = 89.99;
    const random = Math.random;
    Math.random = () => .5;
    try {
      tick(1 / 30);
      const boss = en.find(enemy => enemy.boss);
      const spawnedOutside = boss && !dungeonWorld.visible(boss, 0);
      for (let i = 0; i < 1200 && !inTown && !meta.materials?.星界印記; i++) {
        tick(1 / 30);
        dungeonWorld.follow(p, W, H, 1 / 30);
      }
      for (let i = 0; i < 300 && !inTown && loot.some(item => item.boss); i++) tick(1 / 30);
      return {
        spawnedOutside, defeated: Boolean(boss && boss.hp <= 0),
        mark: meta.materials?.星界印記, shards: meta.shards,
        bossChestRemaining: loot.some(item => item.boss),
      };
    } finally {
      Math.random = random;
    }
  });
  expect(encounter).toMatchObject({ spawnedOutside: true, defeated: true, mark: 3, bossChestRemaining: false });
  expect(encounter.shards).toBeGreaterThanOrEqual(5);
});

import {test, expect, type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS = '/home/hatch/workspace/goals/2-5d/hidden_files/abyss-elf-2026-12-12/';
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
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
async function seedAbyss(page: Page, id: string, enemies: Record<string, unknown>[]) {
  await page.evaluate(({id, enemies}) => {
    const v = JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
    v.profile = {...v.profile, character: {level: 20, xp: 0}, lastSeen: Date.now(),
      run: {id, phase: 'active', progress: {level: 1, xp: 0}, gold: 0, hp: 500, maxHp: 500, skillXp: 0, characterXp: 0, dungeon: 'abyss', difficulty: 'normal', affix: null, chosen: 0}};
    v.battle = {player: {x: 400, y: 360}, enemies, drops: [], chests: [], time: 65, spawn: 99, attack: 0, kills: 10,
      region: 2, dungeonId: 'abyss', difficulty: 'normal', affix: null, miniBosses: 0, bigBossSpawned: true,
      elf: {planned: true, spawnAt: 300, state: 'active', countdown: 30}, report: {player: 100},
      loot: {opened: 0, offers: [], banished: [], rerolls: 2, owned: {}}};
    localStorage.setItem('endless-rebirth-v1', JSON.stringify(v));
    location.reload();
  }, {id, enemies});
  await expect(page.locator('#town')).toBeHidden({timeout: 30000});
}

test('abyss ground + elf sprite assets load', async ({page}) => {
  const errors = errorsOf(page);
  await page.goto('http://127.0.0.1:4173');
  const results = await page.evaluate(async () => {
    const out: Record<string, number> = {};
    for (const p of ['/assets/dungeons/abyss.jpg', '/assets/monsters/elf-thief.png']) {
      const r = await fetch(p);
      out[p] = r.status;
    }
    return out;
  });
  for (const v of Object.values(results)) expect(v).toBe(200);
  expect(errors).toEqual([]);
});

test('abyss dungeon ground renders (seamless themed ground)', async ({page}) => {
  const errors = errorsOf(page);
  await createCharacter(page, '阿光');
  await seedAbyss(page, 'e2e-abyss-ground', []);
  await expect(page.locator('#asset-loading')).toHaveAttribute('data-ready', 'true', {timeout: 90000});
  await page.waitForTimeout(1500);
  await page.screenshot({path: SHOTS + 'abyss-ground.png'});
  expect(errors).toEqual([]);
});

test('elf thief / kingdom minis / kingdom boss use formal sprite', async ({page}) => {
  const errors = errorsOf(page);
  await createCharacter(page, '阿光');
  await seedAbyss(page, 'e2e-abyss-elf', [
    {x: 475, y: 330, hp: 9999, maxHp: 9999, type: 0, elf: true, cd: 0},
    {x: 320, y: 300, hp: 9999, maxHp: 9999, type: 0, elfColor: 0, kingdomMini: true, cd: 0},
    {x: 330, y: 420, hp: 9999, maxHp: 9999, type: 0, elfColor: 1, kingdomMini: true, cd: 0},
    {x: 520, y: 430, hp: 99999, maxHp: 99999, type: 0, boss: true, kingdomBoss: true, phase: 2, cd: 0},
  ]);
  await expect(page.locator('#asset-loading')).toHaveAttribute('data-ready', 'true', {timeout: 90000});
  await page.waitForTimeout(1500);
  await page.screenshot({path: SHOTS + 'abyss-elf.png'});
  expect(errors).toEqual([]);
});

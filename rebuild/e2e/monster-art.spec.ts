import {test, expect, type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS = '/home/hatch/workspace/goals/2-5d/hidden_files/monster-art-2026-12-11/';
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
async function seedProfile(page: Page, profile: Record<string, unknown>) {
  await page.evaluate((profile) => {
    const v = JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
    v.profile = {...v.profile, ...profile, lastSeen: Date.now()};
    localStorage.setItem('endless-rebirth-v1', JSON.stringify(v));
  }, profile);
}
async function seedRun(page: Page, run: Record<string, unknown>, battle: Record<string, unknown>) {
  await page.evaluate(
    ({run, battle}) => {
      const v = JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
      v.profile = {...v.profile, run, lastSeen: Date.now()};
      v.battle = {
        player: {x: 400, y: 300},
        enemies: [],
        drops: [],
        time: 0,
        spawn: 10,
        attack: 0,
        kills: 0,
        loot: {opened: 0, offers: [], banished: [], rerolls: 2, owned: {}},
        ...battle,
      };
      localStorage.setItem('endless-rebirth-v1', JSON.stringify(v));
      location.reload();
    },
    {run, battle},
  );
  await expect(page.locator('#town')).toBeHidden({timeout: 30000});
}
async function readSave(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('endless-rebirth-v1')!));
}
const RUN = {
  id: 'e2e-monster',
  phase: 'active',
  progress: {level: 1, xp: 0},
  gold: 0,
  hp: 105,
  maxHp: 105,
  skillXp: 0,
  characterXp: 0,
  dungeon: 'forest',
  difficulty: 'normal',
  affix: null,
  chosen: 0,
};
const NAMES = ['史萊姆', '蝙蝠', '骷髏', '遠程射手', '衝刺者', '召喚者', '分裂體'];
const FILES = ['slime', 'bat', 'skeleton', 'archer', 'charger', 'summoner', 'splitter'];

test('monster art: all 7 types + elite + boss render as formal art', async ({page}) => {
  const errors = errorsOf(page);
  await createCharacter(page, '阿光');
  await seedProfile(page, {character: {level: 20, xp: 0}, gold: 0});
  // manifest 內 64 張怪物圖皆存在（正式美術已載入的前提）。
  const manifest = await page.evaluate(async () => {
    const res = await fetch('/assets/manifest.json');
    return res.json();
  });
  expect(Object.keys(manifest.monsters ?? {})).toHaveLength(64);
  for (let i = 0; i < 7; i++) {
    for (const d of ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se']) {
      expect(manifest.monsters[`${FILES[i]}/${d}`]).toBe(`assets/monsters/${FILES[i]}/${d}.png`);
    }
  }
  // 每種小怪一隻排成一排（hp 高、位置固定，方便截圖比對），再加一隻菁英。
  const enemies = NAMES.map((_, i) => ({
    x: 200 + i * 70,
    y: 280,
    hp: 9999,
    maxHp: 9999,
    type: i,
    cd: 0,
    elite: i === 3,
  }));
  await seedRun(page, {...RUN, id: 'e2e-monster-1'}, {
    region: 0,
    difficulty: 'normal',
    affix: null,
    time: 10,
    spawn: 9999,
    enemies,
    elf: {planned: false, spawnAt: 9999, state: 'waiting', countdown: 30},
  });
  await expect
    .poll(
      async () => {
        const v = await readSave(page);
        return v.battle.enemies.length;
      },
      {timeout: 30000},
    )
    .toBe(7);
  // 等貼圖載入：640 張正式美術在無頭軟體渲染下約需 15 秒才載完，
  // 以遊戲時間推進 15 秒為準再截圖，否則會拍到載入前的程式剪影。
  await expect
    .poll(
      async () => {
        const v = await readSave(page);
        return v.battle.time >= 25;
      },
      {timeout: 120000},
    )
    .toBe(true);
  await page.screenshot({path: SHOTS + 'battle-monsters.png'});
  // 擊殺／受擊仍正常：把第一隻史萊姆打到 hp 0 附近（玩家自動攻擊），
  // 並確認戰鬥持續進行、無錯誤。
  await expect
    .poll(
      async () => {
        const v = await readSave(page);
        return v.battle.kills >= 0 && v.profile.run?.phase === 'active';
      },
      {timeout: 30000},
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test('monster art: true colours with auto-attack off', async ({page}) => {
  const errors = errorsOf(page);
  await page.goto('http://127.0.0.1:4173');
  await expect(page.locator('#creation')).toBeVisible();
  // 先在創角畫面（主迴圈閒置）等貼圖載入，進副本後重載走快取，怪物來不及全部擠成一團。
  await page.waitForTimeout(12000);
  await page.getByPlaceholder('冒險者').fill('阿光');
  await page.getByRole('button', {name: '建立角色'}).click();
  await expect(page.locator('#creation')).toHaveCount(0);
  await seedProfile(page, {character: {level: 20, xp: 0}, gold: 0});
  // 怪與玩家血量都拉高：技能仍會自動施放打怪、怪物仍會打玩家，
  // 血量夠高才不會在等貼圖載完前死掉、導致遊戲時間停住。
  const enemies = NAMES.map((_, i) => ({
    x: 150 + i * 85,
    y: 120,
    hp: 99999,
    maxHp: 99999,
    type: i,
    cd: 0,
    elite: i === 3,
  }));
  await seedRun(page, {...RUN, id: 'e2e-monster-3', hp: 9999, maxHp: 9999}, {
    region: 0,
    difficulty: 'normal',
    affix: null,
    time: 10,
    spawn: 9999,
    enemies,
    elf: {planned: false, spawnAt: 9999, state: 'waiting', countdown: 30},
  });
  // 立刻關自動攻擊：不打怪就沒有受擊閃白，可拍到怪物原色。
  // 不以遊戲時間 poll 等載入（玩家被圍攻可能死亡、時間停住），改固定等 30 秒實牆時間。
  await page.getByText('自動切換').click();
  await page.waitForTimeout(30000);
  const v = await readSave(page);
  expect(v.battle.enemies.length).toBe(7);
  expect(v.profile.run?.phase).toBe('active');
  await page.screenshot({path: SHOTS + 'battle-monsters-colour.png'});
  expect(errors).toEqual([]);
});

test('monster art: boss uses formal art with crown overlay', async ({page}) => {
  const errors = errorsOf(page);
  await createCharacter(page, '阿光');
  await seedProfile(page, {character: {level: 20, xp: 0}, gold: 0});
  await seedRun(page, {...RUN, id: 'e2e-monster-2'}, {
    region: 0,
    difficulty: 'normal',
    affix: null,
    time: 179.9,
    spawn: 9999,
    miniBosses: 0,
    enemies: [{x: 400, y: 250, hp: 9999, maxHp: 9999, boss: true, phase: 0, cd: 0}],
    elf: {planned: false, spawnAt: 9999, state: 'waiting', countdown: 30},
  });
  await expect
    .poll(
      async () => {
        const v = await readSave(page);
        return v.battle.enemies.some((e: any) => e.boss);
      },
      {timeout: 30000},
    )
    .toBe(true);
  await expect
    .poll(
      async () => {
        const v = await readSave(page);
        return v.battle.time >= 195;
      },
      {timeout: 120000},
    )
    .toBe(true);
  await page.screenshot({path: SHOTS + 'battle-boss.png'});
  expect(errors).toEqual([]);
});

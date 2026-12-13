import {describe,it,expect,vi} from 'vitest';
import {profile,enter} from './domain';
import {enterRun} from './town';
import {freshBattle,step,type Battle} from './combat';
import {miniBossTimes,bigBossTime,chestCostFor,rollElf,elfSpawnAt,miniBossHp,bigBossHp,kingdomMiniHp,kingdomBossHp,grantElfKingdomRewards,ELF_COLLECTION_OUTFIT_ID} from './timed';
import {BALANCE} from './balance';
import {freshAchievements} from './achievements';
import {check} from './persistence';

function runProfile() {
  return enterRun(profile(), 'r', 'forest', 'normal', null);
}
function noElf(b: Battle): Battle {
  return {...b, elf: {planned: false, spawnAt: 9999, state: 'waiting' as const, countdown: 30}};
}

describe('timed dungeon table', () => {
  it('schedules mini bosses at 3/6/9/12 min and the big boss at 15 min', () => {
    expect(miniBossTimes(null)).toEqual([180, 360, 540, 720]);
    expect(bigBossTime(null)).toBe(900);
    expect(BALANCE.timed.runDurationSec).toBe(900);
    expect(BALANCE.timed.settleDelaySec).toBe(5);
  });
  it('brings the big boss early to 12 min under the timed affix', () => {
    expect(miniBossTimes('timed')).toEqual([150, 300, 450, 600]);
    expect(bigBossTime('timed')).toBe(720);
  });
  it('scales boss HP by region and difficulty', () => {
    expect(miniBossHp(0, 'normal')).toBe(5400);
    expect(bigBossHp(0, 'normal')).toBe(14400);
    expect(bigBossHp(0, 'hard')).toBe(23040);
    expect(bigBossHp(2, 'abyss')).toBe(76032);
    expect(kingdomMiniHp(0, 'normal')).toBe(5400);
    expect(kingdomBossHp(0, 'normal')).toBe(13500);
  });
  it('rolls the elf at 5% and spawns it between 5 and 10 minutes', () => {
    expect(rollElf(() => 0.04)).toBe(true);
    expect(rollElf(() => 0.05)).toBe(false);
    expect(elfSpawnAt(() => 0)).toBe(300);
    expect(elfSpawnAt(() => 1)).toBe(600);
    expect(elfSpawnAt(() => 0.5)).toBe(450);
  });
  it('escalates chest costs 5/10/15/20 per chest opened in the run', () => {
    expect([0, 1, 2, 3].map(chestCostFor)).toEqual([5, 10, 15, 20]);
  });
});

describe('timed boss spawns', () => {
  it('spawns a mini boss at 3 minutes and not before', () => {
    const p = runProfile();
    const early = step(p, noElf({...freshBattle(), time: 100, spawn: 10}), 0.05, {x: 0, y: 0}, false);
    expect(early.battle.enemies.some(e => e.boss)).toBe(false);
    const n = step(p, noElf({...freshBattle(), time: 179.96, spawn: 10}), 0.05, {x: 0, y: 0}, false);
    expect(n.events).toContain('miniBoss');
    expect(n.battle.miniBosses).toBe(1);
    const boss = n.battle.enemies.find(e => e.boss)!;
    expect(boss.bigBoss).toBeUndefined();
    expect(boss.level).toBe(7); // 森林3分鐘小王 Lv.3+4
    expect(boss.hp).toBe(6210); // 5400×等級血量倍率1.15
  });
  it('spawns the big boss at 15 minutes', () => {
    const p = runProfile();
    const n = step(p, noElf({...freshBattle(), time: 899.96, spawn: 10, miniBosses: 4}), 0.05, {x: 0, y: 0}, false);
    expect(n.events).toContain('bigBoss');
    expect(n.battle.bigBossSpawned).toBe(true);
    const boss = n.battle.enemies.find(e => e.bigBoss)!;
    expect(boss.level).toBe(16); // 森林15分鐘大王 Lv.10+6
    expect(boss.hp).toBe(17640); // 720×等級血量倍率1.225(封頂)
  });
  it('killing the big boss settles the run clear within 5 seconds', () => {
    let p = runProfile();
    let b = noElf({...freshBattle(), time: 800, spawn: 10, miniBosses: 4, bigBossSpawned: true, enemies: [{x: 400, y: 100, hp: 0, maxHp: 525, boss: true, bigBoss: true, phase: 2, cd: 0}]});
    const n = step(p, b, 0.05, {x: 0, y: 0}, false);
    expect(n.events).toContain('bossDown');
    expect(n.battle.settleAt).toBeGreaterThanOrEqual(800);
    expect(n.profile.run?.phase).toBe('active');
    p = n.profile; b = n.battle;
    // 結算窗口內不生成新怪、不推進通關，直到 5 秒到。
    for (let i = 0; i < 90; i++) { const r = step(p, b, 0.05, {x: 0, y: 0}, false); p = r.profile; b = r.battle; }
    expect(p.run?.phase).toBe('active');
    expect(b.enemies.some(e=>e.boss)).toBe(false); // 暴動小怪可殘留，王已死
    for (let i = 0; i < 20; i++) { const r = step(p, b, 0.05, {x: 0, y: 0}, false); p = r.profile; b = r.battle; }
    expect(p.run?.phase).toBe('finished');
    expect(p.run?.outcome).toBe('clear');
  });
});

describe('chest drops', () => {
  it('drops a chest on 20% of kills at the kill position', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    try {
      const p = runProfile();
      const b = noElf({...freshBattle(), spawn: 10, attack: 10, enemies: [{x: 500, y: 300, hp: 0, type: 0, cd: 0}]});
      const n = step(p, b, 0.05, {x: 0, y: 0}, false);
      // 寶箱掉在擊殺位置（怪物死前一瞬會先朝玩家移動一小段，故用近似值）。
      expect(n.battle.chests).toHaveLength(1);
      expect(Math.abs(n.battle.chests[0].x - 500)).toBeLessThan(5);
      expect(n.battle.chests[0].y).toBe(300);
    } finally { spy.mockRestore(); }
  });
  it('drops no chest when the 20% roll fails', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    try {
      const p = runProfile();
      const b = noElf({...freshBattle(), spawn: 10, attack: 10, enemies: [{x: 500, y: 300, hp: 0, type: 0, cd: 0}]});
      const n = step(p, b, 0.05, {x: 0, y: 0}, false);
      expect(n.battle.chests).toEqual([]);
    } finally { spy.mockRestore(); }
  });
  it('leaves the chest in place when the player cannot afford the escalating cost', () => {
    const poor = enter(profile(), 'a');
    const p = {...poor, run: {...poor.run!, gold: 4}};
    const b = noElf({...freshBattle(), spawn: 10, attack: 10, chests: [{x: 400, y: 300}]});
    const n = step(p, b, 0.05, {x: 0, y: 0}, false);
    expect(n.battle.chests).toEqual([{x: 400, y: 300}]);
    expect(n.profile.run?.gold).toBe(4);
    expect(n.battle.loot?.opened).toBe(0);
  });
  it('opens the chest at the escalating cost when affordable', () => {
    const rich = enter(profile(), 'a');
    const p = {...rich, run: {...rich.run!, gold: 12}};
    const b = noElf({...freshBattle(), spawn: 10, attack: 10, chests: [{x: 400, y: 300}], loot: {opened: 1, offers: [], banished: [], rerolls: 2, owned: {}}});
    const n = step(p, b, 0.05, {x: 0, y: 0}, false);
    expect(n.battle.chests).toEqual([]);
    expect(n.profile.run?.gold).toBe(2);
    expect(n.battle.loot?.opened).toBe(2);
    expect(n.battle.loot?.offers).toHaveLength(3);
  });
});

describe('elf easter egg', () => {
  it('spawns the elf after 5 minutes when planned', () => {
    const p = runProfile();
    const b = {...freshBattle(), time: 299.96, spawn: 10, elf: {planned: true, spawnAt: 300, state: 'waiting' as const, countdown: 30}};
    const n = step(p, b, 0.05, {x: 0, y: 0}, false);
    expect(n.events).toContain('elfSpawn');
    expect(n.battle.elf?.state).toBe('active');
    const elf = n.battle.enemies.find(e => e.elf)!;
    expect(elf.hp).toBe(15);
    expect(elf.maxHp).toBe(15);
  });
  it('counts one hit per attack regardless of damage and flees away from the player', () => {
    const p = runProfile();
    const b: Battle = {...freshBattle(), spawn: 10, attack: 0, player: {x: 400, y: 300}, elf: {planned: true, spawnAt: 300, state: 'active' as const, countdown: 30}, enemies: [{x: 440, y: 300, hp: 15, maxHp: 15, type: 0, elf: true, cd: 0}]};
    const n = step(p, b, 0.05, {x: 0, y: 0}, false);
    const elf = n.battle.enemies.find(e => e.elf)!;
    // 第一步：玩家普攻 1 下＋預設寵物火攻 1 下，各算 1 下（不論傷害數字）。
    expect(elf.hp).toBe(13);
    expect(elf.fleeUntil).toBeGreaterThan(n.battle.time);
    const d0 = Math.hypot(440 - 400, 0);
    const n2 = step(n.profile, {...n.battle, spawn: 10, attack: 10}, 0.05, {x: 0, y: 0}, false);
    const elf2 = n2.battle.enemies.find(e => e.elf)!;
    expect(Math.hypot(elf2.x - n2.battle.player.x, elf2.y - n2.battle.player.y)).toBeGreaterThan(d0);
    expect(elf2.x).toBeGreaterThan(440);
  });
  it('auto mode chases and kills the elf in 15 hits, then a portal opens', () => {
    let p = runProfile();
    let b: Battle = {...freshBattle(), spawn: 10, attack: 0, player: {x: 400, y: 300}, elf: {planned: true, spawnAt: 300, state: 'active' as const, countdown: 30}, enemies: [{x: 440, y: 300, hp: 15, maxHp: 15, type: 0, elf: true, cd: 0}]};
    let steps = 0;
    // 小精靈死後自動模式會直接走進傳送門進王國，所以以 elf 狀態為結束條件。
    while (b.elf?.state === 'active' && steps < 600) { const n = step(p, b, 0.05, {x: 0, y: 0}, true); p = n.profile; b = n.battle; steps++; }
    expect(b.elf?.state).toBe('killed');
    expect(b.portal !== undefined || b.kingdom !== undefined).toBe(true);
    expect(steps).toBeLessThan(600);
  }, 30000);
  it('escapes with a taunt when the 30 second countdown runs out', () => {
    const p = runProfile();
    const b: Battle = {...freshBattle(), spawn: 10, player: {x: 400, y: 300}, elf: {planned: true, spawnAt: 300, state: 'active' as const, countdown: 0.1}, enemies: [{x: 440, y: 300, hp: 15, maxHp: 15, type: 0, elf: true, cd: 0}]};
    let cur = step(p, b, 0.05, {x: 0, y: 0}, false);
    for (let i = 0; i < 4 && cur.battle.elf?.state === 'active'; i++) cur = step(cur.profile, {...cur.battle, spawn: 10, attack: 10}, 0.05, {x: 0, y: 0}, false);
    expect(cur.battle.elf?.state).toBe('escaped');
    expect(cur.battle.elf?.countdown).toBe(0);
    expect(cur.battle.enemies.some(e => e.elf)).toBe(false);
    expect(cur.events).toContain('elfEscape');
    // 回歸：倒數若變負數，persistence.check() 會拒收快照、autosave 失敗、遊戲凍結。
    expect(() => check({schema: 1, profile: cur.profile, battle: cur.battle})).not.toThrow();
  });
  it('entering the portal freezes the dungeon timer in the elf kingdom', () => {
    const p = runProfile();
    const b: Battle = {...freshBattle(), time: 500, spawn: 10, player: {x: 400, y: 300}, elf: {planned: true, spawnAt: 300, state: 'killed' as const, countdown: 30}, portal: {x: 400, y: 300}};
    const n = step(p, b, 0.05, {x: 0, y: 0}, false);
    expect(n.events).toContain('kingdomEnter');
    expect(n.battle.kingdom).toEqual({minisSpawned: 0, minisKilled: 0, bigSpawned: false});
    expect(n.battle.kingdomReturn?.time).toBeCloseTo(500, 0);
    expect(n.battle.time).toBeLessThan(1);
    expect(n.battle.enemies).toEqual([]);
  });
  it('spawns kingdom minis, then the big boss after 20 are killed, and returns to the dungeon on boss kill', () => {
    const ach = {...freshAchievements(), kills: 1, unlocked: {'first-blood': Date.now()}};
    let p = {...runProfile(), achievements: ach};
    const saved: Battle = {...freshBattle(), time: 500, kills: 5, loot: {opened: 0, offers: [], banished: [], rerolls: 2, owned: {}}, elf: {planned: true, spawnAt: 300, state: 'done' as const, countdown: 30}};
    const b: Battle = {...freshBattle(), time: 30, spawn: 10, dungeonId: 'forest', region: 0, difficulty: 'normal', affix: null, kingdom: {minisSpawned: 20, minisKilled: 20, bigSpawned: true}, kingdomReturn: {time: 500, battle: saved}, elf: {planned: true, spawnAt: 300, state: 'done' as const, countdown: 30}, enemies: [{x: 400, y: 100, hp: 0, maxHp: 525, boss: true, kingdomBoss: true, phase: 2, cd: 0}]};
    const goldBefore = p.gold;
    // 王國獎勵用 Math.random 選套裝件（0–3），抽到與 BOSS 掉落相同的「森王之心」時
    // setPieces 只計不同名稱，會少 20G 而偶發失敗；此測固定為 0.1（索引 0「翠木長劍」）。
    const rnd = Math.random; Math.random = () => 0.1;
    let n; try { n = step(p, b, 0.05, {x: 0, y: 0}, false); } finally { Math.random = rnd; }
    expect(n.events).toContain('kingdomReturn');
    expect(n.battle.kingdom).toBeUndefined();
    expect(n.battle.time).toBe(500);
    expect(n.battle.kills).toBe(6);
    // ＋50 精靈金幣＋60 精靈獵手成就＋20 套裝收藏家（BOSS 掉落＋王國獎勵共 2 件套裝件）＋15 每日首領目標。
    expect(n.profile.gold - goldBefore).toBe(125);/* 50精靈金幣+60成就+15每日首領；王只掉一件傳說 */
    expect(n.profile.achievements?.titles).toContain('精靈獵手');
    expect(n.profile.achievements?.elfKingdomClears).toBe(1);
    expect(n.profile.wardrobe?.outfits.some(o => o.id === ELF_COLLECTION_OUTFIT_ID)).toBe(true);
    expect(n.profile.supplies?.materials['精靈粉末']).toBe(3);
    expect(n.profile.inventory?.items.filter(i => i.quality === 'legendary')).toHaveLength(1);/* 精靈王只掉一件 */
  });
  it('dying in the kingdom ends the run with a dead settlement', () => {
    let p = runProfile();
    p = {...p, run: {...p.run!, hp: 1}};
    const saved: Battle = {...freshBattle(), time: 500, elf: {planned: true, spawnAt: 300, state: 'done' as const, countdown: 30}};
    let b: Battle = {...freshBattle(), time: 30, spawn: 10, kingdom: {minisSpawned: 1, minisKilled: 0, bigSpawned: false}, kingdomReturn: {time: 500, battle: saved}, elf: {planned: true, spawnAt: 300, state: 'done' as const, countdown: 30}, enemies: [{x: 410, y: 300, hp: 210, maxHp: 210, type: 0, elfColor: 0, kingdomMini: true, cd: 0}]};
    let cur = {profile: p, battle: b};
    for (let i = 0; i < 40 && cur.profile.run?.phase === 'active'; i++) cur = step(cur.profile, {...cur.battle, spawn: 10}, 0.05, {x: 0, y: 0}, false);
    expect(cur.profile.run?.phase).toBe('finished');
    expect(cur.profile.run?.outcome).toBe('dead');
  });
});

describe('elf kingdom rewards', () => {
  it('grants gold, powder, the collection outfit and the hunter title', () => {
    const p = runProfile();
    const q = grantElfKingdomRewards(p, 0, () => 0);
    expect(q.gold).toBe(110);
    expect(q.supplies?.materials['精靈粉末']).toBe(3);
    expect(q.inventory?.items.length??0).toBe(0);/* 裝備只掉一件，由擊殺時發放 */
    expect(q.wardrobe?.outfits.some(o => o.id === ELF_COLLECTION_OUTFIT_ID && o.name === '精靈之森')).toBe(true);
    expect(q.achievements?.titles).toContain('精靈獵手');
    expect(q.achievements?.elfKingdomClears).toBe(1);
    // 冪等：重複發放不重複給造型。
    const q2 = grantElfKingdomRewards(q, 0, () => 0);
    expect(q2.wardrobe?.outfits.filter(o => o.id === ELF_COLLECTION_OUTFIT_ID)).toHaveLength(1);
  });
});

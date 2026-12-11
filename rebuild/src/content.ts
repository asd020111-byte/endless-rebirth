import type {Profile} from './domain';
import {BALANCE,type Difficulty} from './balance';

// 階段 B：內容深度資料表（難度／詞綴／怪物）。難度倍率、精英機率、限時秒數等
// 經濟／平衡數值已抽到 balance.ts，本檔只保留內容定義並轉發；升級門檻不動
// （副本 level×5、永久 level×10）。

export type {Difficulty};
export const difficulties = BALANCE.difficulties;
export const ELITE_CHANCE = BALANCE.elite.chance;
export const difficultyIds = Object.keys(difficulties) as Difficulty[];
// 解鎖條件（已套用建議值）：困難需通關同一副本普通，深淵需通關同一副本困難。
export function difficultyUnlocked(p: Profile, dungeonId: string, d: Difficulty): boolean {
  if (d === 'normal') return true;
  const prev: Difficulty = d === 'hard' ? 'normal' : 'hard';
  return (p.records?.clears?.[`${dungeonId}:${prev}`] ?? 0) >= 1;
}

export type AffixId = 'swift' | 'rich' | 'timed';
export const affixes: Record<AffixId, {name: string; desc: string}> = {
  swift: {name: '怪物加速', desc: `怪物移動速度 ×${BALANCE.affix.swiftSpeedMul}`},
  rich: {name: '掉落加倍', desc: `副本金幣掉落 ×${BALANCE.affix.richGoldMul}`},
  // 限時副本制（2026-12-11 新設計）：限時挑戰改為大 BOSS 提前至 12 分鐘出現，
  // 小 BOSS 也提前，通關獎勵仍 ×2；舊的「150 秒內通關否則失敗」已廢除。
  timed: {name: '限時挑戰', desc: `大 BOSS 提前至 ${BALANCE.affix.timedBigBossSec / 60} 分鐘出現，通關獎勵 ×${BALANCE.affix.timedGoldMul}`},
};
export const affixIds = Object.keys(affixes) as AffixId[];
// 詞綴隨機指派（已套用建議值）：普通 50% 無詞綴，困難／深淵必有一個詞綴。
export function rollAffix(rng: () => number, difficulty: Difficulty): AffixId | null {
  if (difficulty === 'normal' && rng() < BALANCE.affix.normalNoAffixChance) return null;
  return affixIds[Math.floor(rng() * affixIds.length)];
}

export type MonsterBehavior = 'chase' | 'ranged' | 'charger' | 'summoner' | 'splitter';
export const monsterTypes: {name: string; hp: number; speed: number; behavior: MonsterBehavior}[] = [
  {name: '史萊姆', hp: 20, speed: 1, behavior: 'chase'},
  {name: '蝙蝠', hp: 20, speed: 1, behavior: 'chase'},
  {name: '骷髏', hp: 20, speed: 1, behavior: 'chase'},
  {name: '遠程射手', hp: 16, speed: 0.9, behavior: 'ranged'},
  {name: '衝刺者', hp: 24, speed: 1, behavior: 'charger'},
  {name: '召喚者', hp: 30, speed: 0.8, behavior: 'summoner'},
  {name: '分裂體', hp: 26, speed: 1, behavior: 'splitter'},
];
// 召喚／分裂產生的小怪血量（階段 B 內容數值，與怪物表放同一處）。
export const MINION_HP = { summoner: 20, splitter: 10 };
export const spawnPools: Record<number, number[]> = {
  0: [0, 1, 2, 3],
  1: [0, 1, 2, 3, 4, 5],
  2: [0, 1, 2, 3, 4, 5, 6],
};
export function spawnType(rng: () => number, region: number): number {
  const pool = spawnPools[region] ?? spawnPools[0];
  return pool[Math.floor(rng() * pool.length)];
}
// 限時副本制（2026-12-11 新設計）：每個副本固定 5 種小怪，各副本組合不同，
// 皆由現有 7 種怪物行為組成（不新增怪物類型）。town.ts 的副本定義引用本表。
export const dungeonMonsterPools: Record<string, number[]> = {
  forest: [0, 1, 2, 3, 4],
  mist: [0, 1, 2, 5, 6],
  ruins: [0, 2, 3, 4, 5],
  ember: [1, 3, 4, 5, 6],
  abyss: [2, 3, 4, 5, 6],
};
export function spawnTypeForDungeon(rng: () => number, dungeonId: string | undefined, region: number): number {
  const pool = (dungeonId !== undefined ? dungeonMonsterPools[dungeonId] : undefined) ?? spawnPools[region] ?? spawnPools[0];
  return pool[Math.floor(rng() * pool.length)];
}

import type {Profile} from './domain';
import {BALANCE,type Difficulty} from './balance';

// 階段 B：內容深度資料表（難度／詞綴／怪物）。難度倍率、精英機率、限時秒數等
// 經濟／平衡數值已抽到 balance.ts，本檔只保留內容定義並轉發；升級門檻不動
// （副本 level×5、永久 level×10）。

export type {Difficulty};
export const difficulties = BALANCE.difficulties;
export const ELITE_CHANCE = BALANCE.elite.chance;
export const TIMED_LIMIT = BALANCE.affix.timedLimitSec;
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
  timed: {name: '限時挑戰', desc: `${BALANCE.affix.timedLimitSec} 秒內通關，超時失敗；通關獎勵 ×${BALANCE.affix.timedGoldMul}`},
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

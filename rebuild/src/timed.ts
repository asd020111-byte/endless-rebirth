import {BALANCE,type Difficulty} from './balance';
import type {AffixId} from './content';
import {difficulties} from './content';
import type {Profile} from './domain';
import {grant} from './equipment';
import {regionalReward} from './forge';
import {supplies} from './supplies';
import {MAX_OUTFITS} from './wardrobe';
import {trackElfKingdom} from './achievements';

// 限時副本＋小精靈彩蛋（2026-12-11 使用者新設計）的純邏輯。
// 數值全部讀 BALANCE 表；本檔不依賴 Phaser、不碰戰鬥迴圈，方便單元測試。

/** 小 BOSS 出現時刻（秒）。限時挑戰詞綴：大 BOSS 提前至 12 分鐘，小 BOSS 也提前。 */
export function miniBossTimes(affix: AffixId | null): number[] {
  return affix === 'timed' ? [...BALANCE.affix.timedMiniAtSec] : [...BALANCE.timed.miniBossAtSec];
}
/** 大 BOSS 出現時刻（秒）。 */
export function bigBossTime(affix: AffixId | null): number {
  return affix === 'timed' ? BALANCE.affix.timedBigBossSec : BALANCE.timed.bigBossAtSec;
}
/** 本局第 opened 個已開寶箱之後，下一個寶箱的開箱費（副本金幣）。 */
export function chestCostFor(opened: number): number {
  return BALANCE.chest.baseCost + Math.max(0, opened) * BALANCE.chest.costStep;
}
/** 進副本時擲一次：本局是否會出現小精靈彩蛋。 */
export function rollElf(rng: () => number): boolean {
  return rng() < BALANCE.elf.chance;
}
/** 小精靈生成時刻（秒）：遊戲進行 5 分鐘過後隨機，落在 5–10 分鐘之間。 */
export function elfSpawnAt(rng: () => number): number {
  return BALANCE.elf.earliestSpawnSec + rng() * (BALANCE.elf.latestSpawnSec - BALANCE.elf.earliestSpawnSec);
}

function hpMul(region: number, difficulty: Difficulty): number {
  return (BALANCE.boss.regionHpMul[region] ?? 1) * difficulties[difficulty].hpMul;
}
/** 定時小 BOSS 血量。 */
export function miniBossHp(region: number, difficulty: Difficulty): number {
  return Math.round(BALANCE.boss.baseHp * BALANCE.boss.miniBossHpMul * hpMul(region, difficulty));
}
/** 15 分鐘大 BOSS 血量。 */
export function bigBossHp(region: number, difficulty: Difficulty): number {
  return Math.round(BALANCE.boss.baseHp * BALANCE.boss.bigBossHpMul * hpMul(region, difficulty));
}
/** 精靈國度小精靈（小 BOSS 強度）血量。 */
export function kingdomMiniHp(region: number, difficulty: Difficulty): number {
  return Math.round(BALANCE.boss.baseHp * BALANCE.elf.kingdomMiniHpMul * hpMul(region, difficulty));
}
/** 精靈國度大 BOSS 血量。 */
export function kingdomBossHp(region: number, difficulty: Difficulty): number {
  return Math.round(BALANCE.boss.baseHp * BALANCE.elf.kingdomBossHpMul * hpMul(region, difficulty));
}

/** 精靈國度小精靈配色（6 色循環）。 */
export const ELF_COLORS = [0xff8ab1, 0x8ab8ff, 0x8affc9, 0xffe08a, 0xc9a2ff, 0xffa08a] as const;
export const ELF_COLLECTION_OUTFIT_ID = 'elf-collection';
export const ELF_COLLECTION_OUTFIT_NAME = '精靈之森';

/**
 * 擊殺精靈國度大 BOSS 的獎勵（建議值，皆已做進去）：
 * - 精靈金幣：結算外直接加永久金幣；
 * - 精靈粉末：強化／洗鍊材料（supplies.materials）；
 * - 稀有裝備一件（區域獎勵 tier 2）；
 * - 特殊收藏外觀造型「精靈之森」進衣櫃（收藏品，非內購商店；衣櫃滿 12 件時略過）；
 * - 稱號「精靈獵手」（成就 elf-hunter，＋60G，經 trackElfKingdom 評估發放）。
 * 背包滿時稀有裝備略過，不中斷獎勵；其餘獎勵照發。
 */
export function grantElfKingdomRewards(p: Profile, region: number, rng: () => number = Math.random, equipTier = 1): Profile {
  const goldBonus=BALANCE.elf.goldBonus*equipTier;const powder=BALANCE.elf.powder+equipTier-1; // 獎勵依 T1-T5 放大
  let q: Profile = {...p, gold: p.gold + goldBonus};
  const s = supplies(q);
  q = {...q, supplies: {...s, materials: {...s.materials, '精靈粉末': (s.materials['精靈粉末'] ?? 0) + powder}}};
  // 結算畫面追蹤：精靈金幣／粉末是實際帶出的永久獎勵（舊局無追蹤欄位時不補記，避免低報冒充完整）。
  if (q.run?.carryMaterials) q = {...q, run: {...q.run, carryGold: (q.run.carryGold ?? 0) + goldBonus, carryMaterials: {...q.run.carryMaterials, '精靈粉末': (q.run.carryMaterials['精靈粉末'] ?? 0) + powder}}};
  try {
    q = grant(q, regionalReward((q.run?.id ?? 'elf') + '-elf-reward', region, Math.floor(rng() * 4), 2, q.job ?? 'novice', rng, equipTier));
  } catch { /* 背包滿時裝備略過 */ }
  const w = q.wardrobe ?? {outfits: []};
  if (!w.outfits.some(o => o.id === ELF_COLLECTION_OUTFIT_ID) && w.outfits.length < MAX_OUTFITS) {
    const ap = q.appearance ?? {hair: 0, hairColor: 0, face: 0, skin: 0};
    q = {...q, wardrobe: {...w, outfits: [...w.outfits, {id: ELF_COLLECTION_OUTFIT_ID, name: ELF_COLLECTION_OUTFIT_NAME, body: q.body ?? 'male', appearance: {...ap, hairColor: 3}}]}};
    if (q.run?.carryMaterials) q = {...q, run: {...q.run, carryOutfit: ELF_COLLECTION_OUTFIT_NAME}};
  }
  return trackElfKingdom(q);
}

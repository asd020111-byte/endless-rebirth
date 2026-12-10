// 階段 D：經濟與平衡設定表。
// 計畫 §1.3 的寫死數值全部收在這裡，程式只讀表、不寫死數字。
// 數值皆為原值抽出，不改數：BOSS 掉落 2.5%、寶箱 5 副本金幣、通關 +10 永久金幣、
// 離線 8 小時上限。升級門檻（副本 level×5、永久 level×10）已確認凍結，
// 不收進本表、程式原地不動（domain.ts gainRun／gainPermanent、battle-ui.ts 顯示）。
// 表頭 version 供日後賽季或版本平衡用；monthlyCard.offlineMultiplier 為月卡掛勾點，
// 現值 1，月卡本身是階段 E 才實作；離線收益目前不受月卡影響。

export type Difficulty = 'normal' | 'hard' | 'abyss';
export interface DifficultyDef { name: string; hpMul: number; dropMul: number; xpMul: number; goldMul: number; killsBonus: number; }

export interface Balance {
  version: number;
  kill: { xp: number; gold: number; skillXp: number };
  chest: { intervalKills: number; cost: number };
  clear: { gold: number; guildXp: number };
  boss: { dropRate: number; eliteDropRate: number; baseHp: number; hpPerWave: number; waveIntervalSec: number; regionHpMul: number[] };
  supplies: { potionPrice: number; rationPrice: number; enchantBasePrice: number };
  weapon: { buyPrice: number; sellPrice: number; salvageMaterials: number };
  improve: { cost: number };
  forge: { rerollGold: number; rerollPowder: number; refineGoldPerLevel: number };
  craft: { gold: number; materials: number };
  pet: { contractGold: number; gearGold: number; gearMaterials: number };
  quest: { oneTimeReward: number };
  offline: { capMinutes: number; baseRate: number; perEquipped: number };
  monthlyCard: { offlineMultiplier: number };
  difficulties: Record<Difficulty, DifficultyDef>;
  affix: { swiftSpeedMul: number; richGoldMul: number; timedGoldMul: number; timedLimitSec: number; normalNoAffixChance: number };
  elite: { chance: number; hpMul: number; goldMul: number };
}

export const BALANCE_VERSION = 1;
export const BALANCE: Balance = {
  version: BALANCE_VERSION,
  kill: { xp: 5, gold: 2, skillXp: 2 },
  chest: { intervalKills: 5, cost: 5 },
  clear: { gold: 10, guildXp: 5 },
  boss: { dropRate: 0.025, eliteDropRate: 0.1, baseHp: 350, hpPerWave: 180, waveIntervalSec: 90, regionHpMul: [1, 1.5, 2] },
  supplies: { potionPrice: 5, rationPrice: 10, enchantBasePrice: 30 },
  weapon: { buyPrice: 10, sellPrice: 5, salvageMaterials: 1 },
  improve: { cost: 10 },
  forge: { rerollGold: 15, rerollPowder: 3, refineGoldPerLevel: 10 },
  craft: { gold: 20, materials: 12 },
  pet: { contractGold: 80, gearGold: 30, gearMaterials: 3 },
  quest: { oneTimeReward: 10 },
  offline: { capMinutes: 480, baseRate: 1, perEquipped: 1 },
  monthlyCard: { offlineMultiplier: 1 },
  difficulties: {
    normal: { name: '普通', hpMul: 1, dropMul: 1, xpMul: 1, goldMul: 1, killsBonus: 0 },
    hard: { name: '困難', hpMul: 1.6, dropMul: 1.5, xpMul: 1.2, goldMul: 1.5, killsBonus: 15 },
    abyss: { name: '深淵', hpMul: 2.5, dropMul: 2, xpMul: 1.5, goldMul: 2, killsBonus: 30 },
  },
  affix: { swiftSpeedMul: 1.5, richGoldMul: 2, timedGoldMul: 2, timedLimitSec: 150, normalNoAffixChance: 0.5 },
  elite: { chance: 0.05, hpMul: 3, goldMul: 2 },
};

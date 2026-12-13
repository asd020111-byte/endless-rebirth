// 限時副本＋小精靈彩蛋：經濟與平衡設定表（版本 4）。
// 計畫 §1.3 的寫死數值全部收在這裡，程式只讀表、不寫死數字。
// 版本 3 為使用者 2026-12-11 新設計的有意變更，取代舊制：
// - 副本改為 15 分鐘計時制：3／6／9／12 分鐘小 BOSS、15 分鐘大 BOSS，
//   打死大 BOSS 後 5 秒內統計回主城；舊的擊殺目標通關與 90 秒 BOSS 波次廢除
//   （dungeon.kills、difficulty.killsBonus、boss.hpPerWave／waveIntervalSec 刪除）。
// - 寶箱改為每隻怪 20% 掉落、開箱費階梯成長（第 1 個 5G，之後每開一個＋5G）。
// - 詞綴「限時挑戰」改為大 BOSS 提前至 12 分鐘出現（小 BOSS 也提前），通關獎勵仍 ×2。
// - 新增小精靈彩蛋與精靈國度數值（出現率、倒數、打擊次數、獎勵）。
// 升級門檻（副本 level×5、永久 level×10）已確認凍結，不收進本表、程式原地不動
// （domain.ts gainRun／gainPermanent、battle-ui.ts 顯示）。
// 表頭 version 供日後賽季或版本平衡用；monthlyCard.offlineMultiplier 為月卡掛勾點，
// 現值 1，月卡本身未實作（使用者決定延後）；離線收益目前不受月卡影響。

export type Difficulty = 'normal' | 'hard' | 'abyss';
export interface DifficultyDef { name: string; hpMul: number; dmgMul: number; dropMul: number; xpMul: number; goldMul: number; }

export interface Balance {
  version: number;
  kill: { xp: number; gold: number; skillXp: number; skillRate: number };
  xpByDuration: { basePer15Min: number; tierMul: number[] };
  chest: { dropChance: number; baseCost: number; costStep: number; maxOnGround: number };
  healDrop: { chance: number; healFrac: number; maxOnGround: number }; magnetDrop: { chance: number; maxOnGround: number };
  clear: { gold: number; guildXp: number };
  boss: { /* 王血量×20（2026-12-13）：小王5400/大王14400，單次傷害上限5%，三階段 */ dropRate: number; eliteDropRate: number; normalTier: number; eliteTier: number; miniTier: number; bigTier: number; baseHp: number; miniBossHpMul: number; bigBossHpMul: number; regionHpMul: number[] };
  timed: { runDurationSec: number; miniBossAtSec: number[]; bigBossAtSec: number; settleDelaySec: number };
  elf: { chance: number; earliestSpawnSec: number; latestSpawnSec: number; countdownSec: number; hitsToKill: number; speed: number; fleeBoostMul: number; fleeBoostSec: number; kingdomMinis: number; kingdomMiniHpMul: number; kingdomBossHpMul: number; goldBonus: number; powder: number };
  supplies: { potionPrice: number; rationPrice: number; enchantBasePrice: number };
  weapon: { buyPrice: number; sellPrices: Record<'normal'|'fine'|'rare'|'epic'|'legendary',number>; salvageMaterials: number };
  improve: { cost: number };
  forge: { rerollGold: number; rerollPowder: number; refineGoldPerLevel: number };
  craft: { gold: number; materials: number };
  pet: { contractGold: number; gearGold: number; gearMaterials: number };
  quest: { oneTimeReward: number };
  offline: { capMinutes: number; baseRate: number; perEquipped: number };
  monthlyCard: { offlineMultiplier: number };
  difficulties: Record<Difficulty, DifficultyDef>;
  affix: { swiftSpeedMul: number; richGoldMul: number; timedGoldMul: number; timedBigBossSec: number; timedMiniAtSec: number[]; normalNoAffixChance: number };
  elite: { chance: number; hpMul: number; goldMul: number };
  cards: { normalChance: number; eliteChance: number; miniChance: number; bigChance: number; bonusPerCard: number; bonusCapPerType: number };
  monster: { hpMul: number; regionHpMul: number[]; regionDmgMul: number[]; timeHpPerMin: number; timeDmgPerMin: number; levelHpPerLevel: number; levelDmgPerLevel: number; levelXpPerLevel: number; speedPerMin: number; contactDamage: number; rangedDamage: number; bossShockDamage: number; rangedCooldown: number; eliteDamageMul: number; bossDamageMul: number; spawnIntervalStart: number; spawnIntervalEnd: number; spawnRampSec: number; maxEnemies: number };
}

export const BALANCE_VERSION = 9; // v9：小怪20%掉補血（回復20%最大血量）；卡片小怪1%/小王0.5%/王卡0.1%，掉寶加成上限相對+10%，裝備掉寶只影響品質
export const BALANCE: Balance = {
  version: BALANCE_VERSION,
  kill: { xp: 2, gold: 2, skillXp: 2, skillRate: 0.01 }, // 副本經驗（局內等級）；永久經驗改依時長（xpByDuration）
  xpByDuration: { basePer15Min: 45, tierMul: [1, 1.5, 2, 2.5, 3] }, // 15分鐘通關T1=45點、7.5分鐘=22點（無條件捨去），T階倍率遞增，10場通關到Lv10
  chest: { dropChance: 0.2, baseCost: 5, costStep: 5, maxOnGround: 5 },
  healDrop: { chance: 0.2, healFrac: 0.2, maxOnGround: 5 }, magnetDrop: { chance: 0.1, maxOnGround: 1 }, // 副本擊殺 10% 掉磁鐵，拾取吸附全場物品 // 小怪（普通怪）20% 掉補血道具，拾取回復 20% 最大血量；其餘回復靠技能/天賦
  clear: { gold: 60, guildXp: 5 },
  boss: { /* 王血量×20（2026-12-13）：小王5400/大王14400，單次傷害上限5%，三階段 */ dropRate: 0.0025, eliteDropRate: 0.015, normalTier: 1, eliteTier: 2, miniTier: 2, bigTier: 3, baseHp: 9000, miniBossHpMul: 0.6, bigBossHpMul: 1.6, regionHpMul: [1, 1.6, 2.2] },
  timed: { runDurationSec: 900, miniBossAtSec: [180, 360, 540, 720], bigBossAtSec: 900, settleDelaySec: 5 },
  elf: { chance: 0.05, earliestSpawnSec: 300, latestSpawnSec: 600, countdownSec: 30, hitsToKill: 15, speed: 60, fleeBoostMul: 2, fleeBoostSec: 0.6, kingdomMinis: 20, kingdomMiniHpMul: 0.6, kingdomBossHpMul: 1.5, goldBonus: 50, powder: 3 },
  supplies: { potionPrice: 5, rationPrice: 10, enchantBasePrice: 30 },
  weapon: { buyPrice: 10, sellPrices: { normal:3, fine:6, rare:12, epic:25, legendary:50 }, salvageMaterials: 1 },
  improve: { cost: 10 },
  forge: { rerollGold: 15, rerollPowder: 3, refineGoldPerLevel: 10 },
  craft: { gold: 20, materials: 12 },
  pet: { contractGold: 80, gearGold: 30, gearMaterials: 3 },
  quest: { oneTimeReward: 10 },
  offline: { capMinutes: 480, baseRate: 1, perEquipped: 1 },
  monthlyCard: { offlineMultiplier: 1 },
  difficulties: {
    normal: { name: '普通', hpMul: 1, dmgMul: 1, dropMul: 1, xpMul: 1, goldMul: 1 },
    hard: { name: '困難', hpMul: 1.6, dmgMul: 1.25, dropMul: 1.5, xpMul: 1.2, goldMul: 1.5 },
    abyss: { name: '深淵', hpMul: 2.4, dmgMul: 1.6, dropMul: 2, xpMul: 1.5, goldMul: 2 },
  },
  affix: { swiftSpeedMul: 1.5, richGoldMul: 2, timedGoldMul: 2, timedBigBossSec: 720, timedMiniAtSec: [150, 300, 450, 600], normalNoAffixChance: 0.5 },
  elite: { chance: 0.07, hpMul: 4, goldMul: 2 },
  // 怪物卡片（v8 2026-12-12 平衡驗收再下修）：普通怪 0.5%、精英 5%、小王 30%、大王必掉保底（模擬每局約 11 張）；收藏加成每張 +1 素質（階級倍率另計）、每種最多計 5 張。
  cards: { normalChance: 0.01, eliteChance: 0.01, miniChance: 0.005, bigChance: 0.001, bonusPerCard: 1, bonusCapPerType: 5 }, // 卡片：小怪1%/小王0.5%/王卡0.1%（精英屬小怪類1%），掉寶加成相對上限+10%
  // 版本 4（2026-12-12 使用者回饋「關卡強度太低」）：怪物血量/傷害隨副本區域與
  // 局內時間成長（舊制小怪血量全程固定 16-30、接觸傷害固定 3，後期被範圍普攻秒殺）；
  // 刷怪間隔隨時間縮短、精英更硬、困難/深淵另加傷害倍率。掉落經濟與升級門檻不動。
  monster: { hpMul: 5, /* 普通怪/精英血量×5（2026-12-13 使用者，後面關卡一樣；王另×20） */ regionHpMul: [1, 1.4, 1.9], regionDmgMul: [1, 1.3, 1.7], timeHpPerMin: 0.08, timeDmgPerMin: 0.04, speedPerMin: 0.008, contactDamage: 2, rangedDamage: 1.5, bossShockDamage: 6.5, rangedCooldown: 3, eliteDamageMul: 1.8, bossDamageMul: 2.2, spawnIntervalStart: 1, spawnIntervalEnd: 0.55, spawnRampSec: 900, maxEnemies: 110, levelHpPerLevel: 0.025, levelDmgPerLevel: 0.015, levelXpPerLevel: 0.03 }, // v6 怪物等級縮放：血+2.5%/級、傷+1.5%/級（相對該關下限封頂）；v8 經驗+3%/絕對等級（原6%使後期副本等級衝至80+）
};

// 2026-12-11 使用者確認的掉落調校（模擬報告）：普通怪裝備掉率 0.8%、
// 精英 5% 掉稀有、小王必掉稀有、大王必掉傳奇、通關永久金幣 60、
// 販賣價依品質 3/6/12/25/50。永久金幣與副本金幣仍完全分開。

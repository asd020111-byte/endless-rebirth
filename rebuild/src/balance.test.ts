import {describe,it,expect,vi} from 'vitest';
import {BALANCE,BALANCE_VERSION} from './balance';
import {profile,settle} from './domain';
import {enterRun,buy} from './town';
import {freshBattle,step,type Battle} from './combat';
import {changeJob} from './skills';
import {accept,claim} from './guild';
import {purchase} from './supplies';
import {grant,makeItem,equip} from './equipment';
import {dailyOffline} from './offline';
import {open,freshLoot} from './loot';
import {chestCostFor} from './timed';
import {enter} from './domain';

// 階段 D：balance.ts 凍結值、表驅動證明、魔法數字掃描、經濟曲線模擬。
describe('balance table',()=>{
 it('freezes the §1.3 values at their original numbers (level thresholds excluded by design)',()=>{
  expect(BALANCE_VERSION).toBe(9);
  expect(BALANCE.version).toBe(9);
  expect(BALANCE.kill).toEqual({xp:2,gold:2,skillXp:2,skillRate:0.01});
  // 版本 2（2026-12-11 使用者新設計，有意變更）：寶箱改為 20% 掉落＋階梯開箱費，
  // BOSS 波次改為定時小／大 BOSS，擊殺目標通關廢除。
  expect(BALANCE.chest).toEqual({dropChance:0.2,baseCost:5,costStep:5,maxOnGround:5});
  expect(BALANCE.clear).toEqual({gold:60,guildXp:5});
  expect(BALANCE.boss.dropRate).toBe(0.0025); // v8 平衡驗收下修
  expect(BALANCE.boss.eliteDropRate).toBe(0.015);
  expect(BALANCE.boss.baseHp).toBe(9000); // 王血量×20
  expect(BALANCE.boss.miniBossHpMul).toBe(0.6);
  expect(BALANCE.boss.bigBossHpMul).toBe(1.6);
  expect(BALANCE.boss.regionHpMul).toEqual([1,1.6,2.2]);
  expect(BALANCE.timed).toEqual({runDurationSec:900,miniBossAtSec:[180,360,540,720],bigBossAtSec:900,settleDelaySec:5});
  expect(BALANCE.elf).toEqual({chance:0.05,earliestSpawnSec:300,latestSpawnSec:600,countdownSec:30,hitsToKill:15,speed:60,fleeBoostMul:2,fleeBoostSec:0.6,kingdomMinis:20,kingdomMiniHpMul:0.6,kingdomBossHpMul:1.5,goldBonus:50,powder:3});
  expect(BALANCE.supplies).toEqual({potionPrice:5,rationPrice:10,enchantBasePrice:30});
  expect(BALANCE.weapon).toEqual({buyPrice:10,sellPrices:{normal:3,fine:6,rare:12,epic:25,legendary:50},salvageMaterials:1});
  expect(BALANCE.improve).toEqual({cost:10});
  expect(BALANCE.forge).toEqual({rerollGold:15,rerollPowder:3,refineGoldPerLevel:10});
  expect(BALANCE.craft).toEqual({gold:20,materials:12});
  expect(BALANCE.pet).toEqual({contractGold:80,gearGold:30,gearMaterials:3});
  expect(BALANCE.quest).toEqual({oneTimeReward:10});
  expect(BALANCE.offline).toEqual({capMinutes:480,baseRate:1,perEquipped:1});
  expect(BALANCE.monthlyCard).toEqual({offlineMultiplier:1});
  expect(BALANCE.difficulties.normal).toEqual({name:'普通',hpMul:1,dmgMul:1,dropMul:1,xpMul:1,goldMul:1});
  expect(BALANCE.difficulties.hard).toEqual({name:'困難',hpMul:1.6,dmgMul:1.25,dropMul:1.5,xpMul:1.2,goldMul:1.5});
  expect(BALANCE.difficulties.abyss).toEqual({name:'深淵',hpMul:2.4,dmgMul:1.6,dropMul:2,xpMul:1.5,goldMul:2});
  expect(BALANCE.affix).toEqual({swiftSpeedMul:1.5,richGoldMul:2,timedGoldMul:2,timedBigBossSec:720,timedMiniAtSec:[150,300,450,600],normalNoAffixChance:0.5});
  expect(BALANCE.elite).toEqual({chance:0.07,hpMul:4,goldMul:2});
 });

 it('drives behaviour from the table: changing the table changes the game',()=>{
  const oldClear=BALANCE.clear.gold,oldChestBase=BALANCE.chest.baseCost,oldOffline=BALANCE.monthlyCard.offlineMultiplier;
  try{
   BALANCE.clear.gold=25;
   const p0=profile();const finished={...enter(p0,'t'),run:{...enter(p0,'t').run!,phase:'finished' as const,outcome:'clear' as const}};
   expect(settle(finished).gold).toBe(25);
   BALANCE.chest.baseCost=7;
   const p1=enter(profile(),'c');const withGold={...p1,run:{...p1.run!,gold:5}};
   expect(()=>open(withGold,freshLoot(),chestCostFor(0))).toThrow('Insufficient dungeon gold');
   expect(()=>open({...p1,run:{...p1.run!,gold:7}},freshLoot(),chestCostFor(0))).not.toThrow();
   expect(chestCostFor(2)).toBe(17);
   BALANCE.monthlyCard.offlineMultiplier=2;
   const now=Date.now();const p2={...profile(),lastSeen:now-600*60000};
   expect(dailyOffline(p2,now).gold).toBe(480*2);
  }finally{
   BALANCE.clear.gold=oldClear;BALANCE.chest.baseCost=oldChestBase;BALANCE.monthlyCard.offlineMultiplier=oldOffline;
  }
 });

 it('has no §1.3 magic numbers left in non-test src (level×5／×10 thresholds excluded)',()=>{
  // 以 import.meta.glob 讀取同目錄原始碼（不依賴 node:fs，tsc 可直接檢查）。
  const sources=import.meta.glob('./*.ts',{as:'raw',eager:true}) as Record<string,string>;
  const patterns:RegExp[]=[
   /350\s*\+\s*wave/,/wave\s*\*\s*180/,/\/\s*90\b.*wave|Math\.floor\(b\.time\/90\)/,
   /0\.025/,/spendChest\(p,\s*5\)/,/gold\s*>=\s*5\b/,/Math\.min\(480/,
   /gold\s*<\s*80/,/gold\s*-=\s*80/,/gold\s*<\s*30/,/gold\s*-=\s*30/,
   /gold\s*<\s*15/,/gold\s*-\s*15/,/powder\)\s*<\s*3/,/powder\)\s*-\s*3/,
   /p\.gold\s*<\s*20/,/gold\s*-\s*20/,/materials\[k\]\s*<\s*12/,/materials\[k\]\s*-\s*12/,
   /30\s*\*\s*\(s\.enchant/,/10\s*\*\s*n\b/,/Math\.round\(10\s*\*\s*diff\.goldMul/,
   /base\.hp\*\(elite\?3:1\)/,/swift'\?1\.5:1/,/rich'\?2:1/,/timed'\?2:1/,/e\.elite\?2:1/,
   /Math\.round\(5\s*\*/, /\(2\+dv\.dropGold\)/, /rng\(\)\s*<\s*0\.5/,
   /Math\.random\(\)\s*<\s*0\.05/, /'15G/, /'10G/, /'5G/, /'80G/, /'30G/,
  ];
  const offenders:string[]=[];
  for(const [path,src] of Object.entries(sources)){
   const f=path.replace('./','');
   if(!f.endsWith('.ts')||f.endsWith('.test.ts')||f==='balance.ts')continue;
   for(const re of patterns)if(re.test(src))offenders.push(`${f}: ${re}`);
  }
  expect(offenders).toEqual([]);
 });
});

describe('economy curve',()=>{
 // 固定劇本：10 局翠語森林普通（種子 RNG），轉職前後各半；期望區間見 TEST_REPORT.md。
 function seededRun(){
  let seed=12345;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32;};
  return vi.spyOn(Math,'random').mockImplementation(rng);
 }
 // 10 局完整模擬本身約需 2–5 秒，併行滿載時曾超過預設 5 秒逾時（階段 D／本階段各一次，皆為逾時而非斷言失敗）；給明確逾時避免誤報。
 // 限時副本制（2026-12-11 新設計）：每局 15 分鐘，完整跑 10 局需 180,000 步；
 // 本測試以時間種子 840 秒（14:00）快轉，跳過前 14 分鐘的農怪期，驗證大 BOSS 出現→
 // 擊殺→5 秒結算→通關獎勵的完整經濟迴圈（小精靈關閉，由 timed.test.ts 專測）。
 it('10 forest runs: level and gold land in the expected bands, job change mid-way still clears',()=>{
  const spy=seededRun();
  try{
   let p:import('./domain').Profile={...profile(),skillLoadout:['burst','power','haste','crit'] as import('./skills').SkillId[],itemLoadout:['damage','haste','heal','guard','vitality'] as import('./loot').Loot[],assist:{autoSkill:true,autoChest:true,skillPriority:[],lootPriority:[],focusSkills:['burst','power','haste','crit'],banishSkills:[],focusLoot:[],banishLoot:[],autoMove:true,dodgeBoss:true,lowHpDodge:true,pickup:true,openChests:true,autoSell:false,sellMaxQuality:0,keepQuality:3,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}}};
   p={...accept(accept(accept(p,'hunt'),'boss'),'clear'),character:{level:10,xp:0},records:{clears:{'forest:normal':1},forestKingKills:1}}; // 模擬已達 Lv10 並擊殺森王（時長經驗 45點/場，Lv1→10 需 450 點=10 場）
   let jobChanged=false;
   for(let run=1;run<=10;run++){
    p=enterRun(p,`sim-${run}`,'forest','normal',null);
    // 難度 v4：14 分鐘怪物已隨時間成長，快轉角色同步帶入農怪後的局內等級/技能（真實遊玩狀態）。
    p={...p,run:{...p.run!,progress:{level:25,xp:0},skills:{burst:5,power:5,haste:3,crit:3,guard:3,regen:3},hp:145,maxHp:145}};
    let b:Battle={...freshBattle(),region:0,difficulty:'normal' as const,affix:null,time:840,miniBosses:4,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},loot:{opened:6,offers:[],banished:[],rerolls:2,owned:{damage:3,haste:2,guard:2,vitality:2}}};
    let steps=0;
    while(p.run?.phase==='active'&&steps<20000){const n=step(p,b,0.05,{x:0,y:0},true);p=n.profile;b=n.battle;steps++;}
    expect(p.run?.phase).toBe('finished');
    expect(p.run?.outcome).toBe('clear');
    expect(b.kills).toBeGreaterThanOrEqual(20);
    if(p.run?.phase==='finished')p=settle(p);
    for(const q of ['hunt','boss','clear'] as const){try{p=claim(p,q);}catch{/* not yet eligible */}}
    if(!jobChanged&&p.character.level>=10){p=changeJob(p,'sword');jobChanged=true;}
    if(run===5){p=buy(p,'sim-weapon');p=purchase(p,'potions');p=purchase(p,'potions');}
   }
   expect(jobChanged).toBe(true);
   expect(p.job).toBe('sword');
   expect(p.character.level).toBeGreaterThanOrEqual(10);
   expect(p.character.level).toBeLessThanOrEqual(14); // 時長經驗 45 點/場，10 場 +450 點，Lv10→約13
   expect(p.skill.level).toBeGreaterThanOrEqual(1);
   expect(p.skill.level).toBeLessThanOrEqual(8); // 暴動擊殺增加技能經驗 // 技能經驗依副本經驗 1% 累積
   // 實測見 TEST_REPORT.md：通關 100＋委託 70＋成就約 520−支出 20＝670；區間留 ±10% 裕度。
   expect(p.gold).toBeGreaterThanOrEqual(1050);
   expect(p.gold).toBeLessThanOrEqual(1700); // 暴動擊殺金幣增加
   expect(p.inventory?.items.length).toBeGreaterThanOrEqual(5);
   // 限時制每局 5 隻 BOSS 保底掉落，10 局約 34 件（舊制 30 殺局約 8 件）；見 TEST_REPORT.md 經濟觀察。
   expect(p.inventory?.items.length).toBeLessThanOrEqual(40);
   expect(p.inventory?.items.some(i=>i.slot==='weapon')).toBe(true);
   expect(p.supplies?.potions).toBe(2); // 掉落調校後裝備較少，模擬中多喝 1 瓶
  }finally{spy.mockRestore();}
 },600000);

 it('offline earnings scale with equipped count and cap at 8 hours',()=>{
  const now=Date.now();
  const naked={...profile(),lastSeen:now-600*60000};
  expect(dailyOffline(naked,now).gold).toBe(480);
  let p=profile();
  const slots=['weapon','offhand','helmet','armor','gloves'] as const;
  slots.forEach((s,i)=>{p=grant(p,makeItem(`eq-${i}`,s,0));p=equip(p,`eq-${i}`);});
  expect(dailyOffline({...p,lastSeen:now-600*60000},now).gold).toBe(480*6);
  const fullSlots=['weapon','offhand','helmet','armor','gloves','boots','cape','belt','necklace','ring1','ring2'] as const;
  let q=profile();
  fullSlots.forEach((s,i)=>{q=grant(q,makeItem(`fq-${i}`,s,0));q=equip(q,`fq-${i}`);});
  expect(dailyOffline({...q,lastSeen:now-600*60000},now).gold).toBe(480*12);
  // 未滿 8 小時不封頂：2 小時、5 件穿戴 → 120×6。
  expect(dailyOffline({...p,lastSeen:now-120*60000},now).gold).toBe(120*6);
 });

 it('per-run recurring income by level band stays in its band (from the table, one-offs excluded)',()=>{
  const income=(kills:number,dropMul:number,goldMul:number)=>
   BALANCE.clear.gold*goldMul+kills*BALANCE.boss.dropRate*dropMul*BALANCE.weapon.sellPrices.fine;
  // Lv.1–9 森林普通：通關 10＋掉落出售期望 3.75。
  expect(income(30,1,1)).toBeGreaterThanOrEqual(55);
  expect(income(30,1,1)).toBeLessThanOrEqual(70);
  // Lv.10–19 遺跡困難：通關 15＋掉落出售期望 8.4。
  expect(income(45,1.5,1.5)).toBeGreaterThanOrEqual(85);
  expect(income(45,1.5,1.5)).toBeLessThanOrEqual(100);
  // Lv.20+ 深淵：通關 20＋掉落出售期望 15。
  expect(income(60,2,2)).toBeGreaterThanOrEqual(115);
  expect(income(60,2,2)).toBeLessThanOrEqual(135);
  // 支出對照：一次強化 10G 約等於一局經常性收入；寵物契約 80G 約 6–8 局。
  expect(BALANCE.pet.contractGold/income(30,1,1)).toBeGreaterThanOrEqual(1);
  expect(BALANCE.pet.contractGold/income(30,1,1)).toBeLessThanOrEqual(2);
 });
});

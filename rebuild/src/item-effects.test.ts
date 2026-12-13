import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step,collectGroundDrops} from './combat';
import {freshLoot,pick,items} from './loot';
import {lootEffectLine} from './skill-info';
import {grant,equip,effective,makeItem} from './equipment';
import {regionalReward,forgeStat,itemEffectText} from './forge';
import {cardBonus,cardEffectText} from './cards';
import {harvest,craft,supplies,purchase,drink,enchantHit,element} from './supplies';
import {attackPower} from './skills';

// 物品能力實際生效檢查（2026-12-12 使用者要求）：說明數值=實際效果，無假效果。
describe('loot items actually work',()=>{
 const runProfile=()=>enter(profile(),'item-run');
 it('heal/vitality scale with quality multiplier',()=>{
  let p=runProfile();p={...p,run:{...p.run!,hp:20,maxHp:200}};
  const c={...freshLoot(),offers:['heal'] as const,offerQuality:{heal:'legendary' as const}};
  const n=pick(p,{...c,offers:[...c.offers]},'heal');
  expect(n.profile.run!.hp).toBe(20+36); // 傳說首選回復 10×3.6，遞減封頂後不再 +72
  expect(n.loot.picks?.heal).toBe(1); // 顯示整數選取次數
  expect(n.loot.owned.heal).toBeCloseTo(3.6);
  const v=pick(runProfile(),{...freshLoot(),offers:['vitality'],offerQuality:{vitality:'rare'}},'vitality');
  expect(v.profile.run!.maxHp).toBe(105+9); // 稀有首選最大HP +5×1.8
 });
 it('damage/haste/guard/fortune owned values feed combat formulas',()=>{
  // 遞減封頂實際數值（2026-12-13 平衡）：累積倍率2時傷害+3.5/冷卻-0.06/減傷-1.7/金幣+2
  expect(lootEffectLine('damage',2)).toContain('+3.5');
  expect(lootEffectLine('haste',2)).toContain('-0.06');
  expect(lootEffectLine('guard',2)).toContain('-1.7');
  expect(lootEffectLine('fortune',2)).toContain('+2');
  // 開再多箱封頂：累積倍率100仍不超過上限
  expect(lootEffectLine('damage',100)).toContain('+13.2');
  expect(lootEffectLine('guard',100)).toContain('-5.7');
  expect(lootEffectLine('fortune',100)).toContain('+4');
  // fortune 自動回收取整不產生小數金幣
  const p=runProfile();const b={...freshBattle(),drops:[{x:0,y:0,xp:5,gold:2},{x:1,y:1,xp:5,gold:2}],loot:{...freshLoot(),owned:{fortune:1.8}}};
  const n=collectGroundDrops(p,b);
  expect(Number.isInteger(n.run!.gold)).toBe(true);
  expect(n.run!.gold).toBe(2*(2+2)); // 每個掉落 +round(1.8)=2
 });
 it('all six loot items have effect text',()=>{
  for(const id of items)expect(lootEffectLine(id,1).length).toBeGreaterThan(4);
 });
});
describe('equipment affixes actually work',()=>{
 it('stat affixes + upgrade feed effective()',()=>{
  let p=profile();const item={...makeItem('w1','weapon',0),affixes:{str:4},upgrade:2};
  p=equip(grant(p,item),'w1');
  expect(effective(p).str).toBe(1+4+2);
  expect(itemEffectText(item)).toContain('力量 +4');
 });
 it('regional legacy affixes feed forgeStat and display actual values',()=>{
  let p=profile();const item=regionalReward('r1',0,0,3); // 翠木長劍 power 主詞綴
  p=equip(grant(p,item),'r1');
  expect(forgeStat(p,'power')).toBeGreaterThan(0);
  expect(attackPower(p)).toBeGreaterThan(attackPower(profile()));
  const text=itemEffectText(item);
  expect(text).toContain('翠木長劍');
  expect(text).toContain('攻擊力');
  expect(text).toContain('套裝2件');
 });
 it('every forge affix key is consumed somewhere (no dead affixes)',()=>{
  const sources=import.meta.glob('./*.ts',{as:'raw',eager:true}) as Record<string,string>;
  const src=['./combat.ts','./skills.ts','./stats.ts'].map(f=>sources[f]??'').join('\n');
  for(const k of ['power','crit','haste','burn','chain','guard','heal','thorn','move'])
   expect(src.includes("'"+k+"'"),k).toBe(true);
 });
});
describe('cards/materials/supplies actually work',()=>{
 it('card collection bonus feeds effective stats, capped per type',()=>{
  const p={...profile(),cards:{'m0-normal':10,'boss-big':1}};
  const bonus=cardBonus(p);
  expect(bonus.str).toBe(5*1+5); // m0 力量每張+1 上限5張 + 森王卡力量+5
  expect(effective(p).str).toBe(1+10);
  expect(cardEffectText('boss-big')).toContain('力量 +5');
 });
 it('materials harvest and craft into real equipment',()=>{
  let p={...profile(),gold:100};
  for(let i=0;i<12;i++)p=harvest(p,0,0);
  expect(supplies(p).materials['翠凝膠']).toBe(12);
  p=craft(p,0,0,'crafted-1');
  expect(p.inventory!.items.some(i=>i.id==='crafted-1')).toBe(true);
  expect(supplies(p).materials['翠凝膠']).toBe(0);
 });
 it('ration/potion/enchant effects are real',()=>{
  let p={...profile(),gold:200};
  p=purchase(p,'ration');p=purchase(p,'potions');p=purchase(p,'enchant');
  const q=enter(p,'supply-run');
  expect(q.run!.maxHp).toBe(125); // 105+20 冒險餐
  const hurt={...q,run:{...q.run!,hp:20}};
  expect(drink(hurt,freshBattle()).run!.hp).toBe(55); // +35
  expect(attackPower(p)).toBeCloseTo(attackPower(profile())*1.05,5); // 附魔+5%
  const e:{x:number;y:number;hp:number;burn?:number}={x:0,y:0,hp:10};
  enchantHit(element(p,0),e);expect(e.burn).toBe(3);
 });
});

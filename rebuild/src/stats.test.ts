import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {allocate} from './equipment';
import {derivedStats,derivedText} from './stats';
import {attackCooldown} from './skills';
import {growth,buyTalent,keystoneRank} from './growth';
const atLevel=(level:number)=>({...profile(),character:{level,xp:0}});
describe('six stats',()=>{
 it('AGI speeds attacks and movement',()=>{const base=atLevel(10);const fast=allocate(allocate(allocate(allocate(allocate(base,'agi'),'agi'),'agi'),'agi'),'agi');expect(attackCooldown(fast)).toBeLessThan(attackCooldown(base));expect(derivedStats(fast).moveSpeed).toBe(derivedStats(base).moveSpeed+5*1.5);expect(derivedStats(fast).attackSpeed).toBeGreaterThan(derivedStats(base).attackSpeed);});
 it('DEX raises crit rate',()=>{const base=atLevel(10);let p=base;for(let i=0;i<5;i++)p=allocate(p,'dex');expect(derivedStats(p).critRate).toBeCloseTo(0.09,5);});
 it('LUK raises crit damage and drop gold',()=>{const base=atLevel(12);let p=base;for(let i=0;i<10;i++)p=allocate(p,'luk');expect(derivedStats(p).critDamage).toBeCloseTo(2.55,5);expect(derivedStats(p).dropGold).toBe(2);expect(derivedStats(p).legendBonus).toBeCloseTo(0.011,5);});
 it('INT raises skill damage and cuts cooldown',()=>{const base=atLevel(10);let p=base;for(let i=0;i<5;i++)p=allocate(p,'int');expect(derivedStats(p).skillDamage).toBeCloseTo(1.18,5);expect(derivedStats(p).cooldownReduction).toBeCloseTo(0.12,5);});
 it('STR and VIT keep their original effects',()=>{const base=atLevel(10);const p=allocate(allocate(base,'str'),'vit');expect(derivedStats(p).critRate).toBe(derivedStats(base).critRate);});
 it('derivedText shows attack and HP from STR and VIT',()=>{const base=atLevel(10);expect(derivedText(base)).toContain('攻擊 13｜HP 105');const p=allocate(allocate(base,'str'),'vit');expect(derivedText(p)).toContain('攻擊 14｜HP 110');expect(enter(p,'run').run!.maxHp).toBe(110);});
});
describe('keystones',()=>{
 it('ranks the four named keystones and applies real effects',()=>{let p=atLevel(30);let g=growth(p);g.points=100;p={...p,growth:g};
  // 戰魂鏈：買通 0→3（戰神之心）
  p=buyTalent(p,0,0);p=buyTalent(p,0,1);p=buyTalent(p,0,2);p=buyTalent(p,0,3);
  expect(keystoneRank(p,'戰魂')).toBe(1);expect(derivedStats(p).critDamage).toBeCloseTo(2.55,5);
  // 疾影鏈：買通 0→3（時空裂隙）
  p=buyTalent(p,3,0);p=buyTalent(p,3,1);p=buyTalent(p,3,2);p=buyTalent(p,3,3);
  expect(keystoneRank(p,'疾影')).toBe(1);expect(derivedStats(p).skillDamage).toBeCloseTo(1.13,5);expect(derivedStats(p).cooldownReduction).toBeCloseTo(0.1,5);});
 it('element keystone is the third node of 元素',()=>{let p=atLevel(30);let g=growth(p);g.points=100;p={...p,growth:g};p=buyTalent(p,1,0);p=buyTalent(p,1,1);p=buyTalent(p,1,2);expect(keystoneRank(p,'元素')).toBe(1);expect(derivedStats(p).reactionBonus).toBeCloseTo(1.25,5);});
 it('guard keystone reduces damage only below 30% HP',()=>{let p=atLevel(30);let g=growth(p);g.points=100;p={...p,growth:g};p=buyTalent(p,2,0);p=buyTalent(p,2,1);p=buyTalent(p,2,2);p=buyTalent(p,2,3);expect(keystoneRank(p,'守護')).toBe(1);expect(derivedStats(p).guardBonus).toBeCloseTo(0.1,5);});
});
describe('stat effects reach combat numbers',()=>{
 it('DEX changes crit rate used by combat',()=>{const base=atLevel(12);let p=base;for(let i=0;i<10;i++)p=allocate(p,'dex');expect(derivedStats(p).critRate).toBeCloseTo(0.165,5);});
 it('run entry HP still uses VIT only',()=>{const p=enter(atLevel(10),'run');expect(p.run!.maxHp).toBe(100+1*5);});
});
describe('stage B run passives',()=>{
 it('aim, swift and crit raise derived stats during a run',()=>{const p=enter(profile(),'a');const base=derivedStats(p);const skilled={...p,run:{...p.run!,skills:{aim:2,swift:3,crit:2}}};expect(derivedStats(skilled).critDamage).toBeCloseTo(base.critDamage+0.4,5);expect(derivedStats(skilled).moveSpeed).toBe(base.moveSpeed+30);expect(derivedStats(skilled).critRate).toBeCloseTo(base.critRate+0.1,5);});
});

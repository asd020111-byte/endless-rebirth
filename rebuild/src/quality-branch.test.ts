import {describe,it,expect} from 'vitest';
import {profile,enter,reward} from './domain';
import {choices,choose,branchPool,branchStack,skills} from './skills';
import {QUALITY_CHANCE,QUALITY_MUL,qualityProbabilities,expDecayFactor,treasureRate,rollQuality} from './quality';
import {makeItem} from './equipment';
import {BALANCE} from './balance';

describe('quality branch treasure exp',()=>{
 it('quality chance decreasing, multiplier increasing',()=>{
  const ids=['normal','fine','rare','epic','legendary'] as const;
  for(let i=1;i<5;i++){expect(QUALITY_CHANCE[ids[i]]).toBeLessThan(QUALITY_CHANCE[ids[i-1]]);expect(QUALITY_MUL[ids[i]]).toBeGreaterThan(QUALITY_MUL[ids[i-1]]);}
  expect(ids.reduce((a,q)=>a+QUALITY_CHANCE[q],0)).toBeCloseTo(1,5);
 });
 it('treasure diminishing returns, higher quality boosted more, never doubles',()=>{
  const p0=qualityProbabilities(0),p100=qualityProbabilities(100),p1000=qualityProbabilities(1000);
  expect(p100.legendary).toBeGreaterThan(p0.legendary);
  expect(p1000.legendary).toBeLessThan(p0.legendary*4); // d/(1+d)<1, k=3 上限
  expect(p1000.normal).toBeLessThan(p0.normal);
  const gain=(q:keyof typeof p0)=>(p100[q]/p0[q]);
  expect(gain('legendary')).toBeGreaterThan(gain('rare'));
 });
 it('exp decay by level diff with floor',()=>{
  expect(expDecayFactor(10,10)).toBe(1);
  expect(expDecayFactor(10,15)).toBe(1);
  expect(expDecayFactor(15,10)).toBeCloseTo(1/(1+.22*5),5);
  expect(expDecayFactor(60,1)).toBe(.1);
 });
 it('novice branch pools and choose stores branch stack',()=>{
  const brave=skills.find(s=>s.id==='brave')!;
  expect(branchPool(brave)).toEqual(['damage','targets','cd']);
  let p=reward(enter(profile(),'a'),10,0,0);
  const offers=choices(p,()=>0.5);
  expect(offers).toHaveLength(3);
  for(const o of offers){expect(o.branch).toBeTruthy();expect(o.quality).toBeTruthy();}
  p=choose(p,offers[0].id,offers[0].branch,'legendary');
  expect(branchStack(p,offers[0].id,offers[0].branch)).toBe(QUALITY_MUL.legendary);
 });
 it('equipment quality weighted, drop rates lowered',()=>{
  expect(makeItem('x','weapon',0).quality).toBe('normal');
  expect(makeItem('y','weapon',0.99).quality).toBe('legendary');
  expect(BALANCE.boss.dropRate).toBeLessThan(.008);
  expect(BALANCE.cards.normalChance).toBeLessThan(.02);
  expect(rollQuality(()=>0)).toBe('normal');
  expect(treasureRate(profile())).toBeGreaterThanOrEqual(0);
 });
});

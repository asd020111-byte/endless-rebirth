import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {loadoutOf,toggleLoadout,effectiveRank,eligibleSkills,choose,choices} from './skills';
import {itemLoadoutOf,toggleItemLoadout,open,pick,freshLoot} from './loot';

describe('skill loadout 4 + basic',()=>{
 it('old save defaults to first 4 learned / job defaults',()=>{
  const p=profile();expect(loadoutOf(p)).toHaveLength(0); // 未選滿，三選一補滿
  const r=enter(p,'r1');const q={...r,run:{...r.run!,skills:{power:2,haste:1,crit:1,leech:1,swift:3}}};
  expect(loadoutOf(q)).toEqual(['power','haste','swift','crit']);
  expect(effectiveRank(q,'leech')).toBe(0); // 未裝備不生效
  expect(effectiveRank(q,'power')).toBe(2);
 });
 it('toggle max 4, town only',()=>{
  let p=profile();for(const id of ['power','haste','crit','burst'] as const)p=toggleLoadout(p,id);
  expect(loadoutOf(p)).toHaveLength(4);
  expect(()=>toggleLoadout(p,'leech')).toThrow(/已滿/);
  p=toggleLoadout(p,'burst');expect(loadoutOf(p)).toHaveLength(3);
  expect(()=>toggleLoadout(enter(p,'r2'),'power')).toThrow(/副本中/);
 });
 it('full loadout: choices only equipped; not full: new skill joins on choose',()=>{
  let p=enter(profile(),'r3');p={...p,skillLoadout:['power','haste','crit','leech'],run:{...p.run!,progress:{level:3,xp:0},chosen:0}};
  expect(eligibleSkills(p).every(s=>['power','haste','crit','leech'].includes(s.id))).toBe(true);
  expect(choices(p,()=>0).every(s=>['power','haste','crit','leech'].includes(s.id))).toBe(true);
  let q=enter(profile(),'r4');q={...q,skillLoadout:['power'],run:{...q.run!,progress:{level:2,xp:0},chosen:0}};
  const q2=choose(q,'burst');expect(loadoutOf(q2)).toContain('burst');expect(q2.run!.skills!.burst).toBe(1);
 });
});
describe('item loadout 5',()=>{
 it('old save defaults first 5; toggle max 5',()=>{
  const p=profile();expect(itemLoadoutOf(p)).toHaveLength(5);
  let q=toggleItemLoadout(p,itemLoadoutOf(p)[0]);q=toggleItemLoadout(q,'vitality');
  expect(itemLoadoutOf(q)).toContain('vitality');
  expect(()=>toggleItemLoadout(q,'damage')).toThrow(/已滿/);
 });
 it('full: chest offers only equipped; not full: pick new joins',()=>{
  let p=enter(profile(),'r5');p={...p,itemLoadout:['damage','haste','heal','guard','fortune'],run:{...p.run!,gold:100}};
  const n=open(p,freshLoot(),5);expect(n.loot.offers.every(x=>x!=='vitality')).toBe(true);
  let q=enter(profile(),'r6');q={...q,itemLoadout:['damage'],run:{...q.run!,gold:100}};
  const c={...freshLoot(),offers:['vitality' as const]};
  const picked=pick(q,c,'vitality');expect(itemLoadoutOf(picked.profile)).toContain('vitality');
 });
});

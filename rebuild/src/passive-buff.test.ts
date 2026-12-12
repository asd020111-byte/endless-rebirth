import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step} from './combat';
import {attackCooldown,attackPower,buffRank,skills} from './skills';
function withPassives(){
 const p=enter(profile(),'buff');
 p.run={...p.run!,skills:{power:2,vitality:1},chosen:99};
 p.skillLoadout=['power','vitality'];
 return p;
}
describe('passive timed buffs and slower basic attack',()=>{
 it('all passives define cooldown and duration',()=>{
  for(const s of skills.filter(s=>s.kind==='passive')){
   expect(s.buffCd).toBeGreaterThan(0);expect(s.buffDur).toBeGreaterThan(0);
   expect(s.buffCd!).toBeGreaterThan(s.buffDur!);}
 });
 it('buff triggers, counts down, expires into cooldown, vitality max HP applied then removed',()=>{
  let p=withPassives();let b=freshBattle();b.spawn=999;
  const baseMax=p.run!.maxHp;
  let n=step(p,b,.05,{x:0,y:0},false);p=n.profile;b=n.battle;
  expect(b.buffs?.power.active).toBeGreaterThan(7);
  expect(n.events).toContain('cast:power');
  expect(p.run!.maxHp).toBe(baseMax+15);
  expect(buffRank(p,b,'power')).toBeCloseTo(2*1.4);
  // 推進到持續結束（8/9 秒）進入冷卻
  for(let t=0;t<9.2;t+=.05){n=step(p,b,.05,{x:0,y:0},false);p=n.profile;b=n.battle;}
  expect(b.buffs?.power.active).toBe(0);
  expect(b.buffs?.power.cd).toBeGreaterThan(0);
  expect(buffRank(p,b,'power')).toBe(0);
  expect(p.run!.maxHp).toBe(baseMax);
  // 冷卻結束後重新觸發
  for(let t=0;t<7;t+=.05){n=step(p,b,.05,{x:0,y:0},false);p=n.profile;b=n.battle;}
  expect(b.buffs?.power.active).toBeGreaterThan(0);
 });
 it('basic attack interval is slower (0.95s base) and haste still helps',()=>{
  const p=enter(profile(),'a');
  expect(attackCooldown(p)).toBeGreaterThan(.85);
  expect(attackCooldown(p)).toBeLessThanOrEqual(.95);
  const bp=withPassives();
  const active={buffs:{haste:{active:5,cd:0}}};
  bp.run={...bp.run!,skills:{haste:3,power:2}};bp.skillLoadout=['haste','power'];
  expect(attackCooldown(bp,active)).toBeLessThan(attackCooldown(bp,{buffs:{haste:{active:0,cd:5}}}));
  expect(attackPower(bp,{buffs:{power:{active:5,cd:0}}})).toBeGreaterThan(attackPower(bp,{buffs:{power:{active:0,cd:5}}}));
 });
});
import {loadoutOf} from './skills';
describe('novice redesign 4 active 2 passive',()=>{
 it('novice pool shape and retained after job change',()=>{
  const novice=skills.filter(s=>s.job==='novice');
  expect(novice.filter(s=>s.kind==='active').map(s=>s.id)).toEqual(['brave','whirl','stone','mend']);
  expect(novice.filter(s=>s.kind==='passive').map(s=>s.id)).toEqual(['training','tough']);
  const p=withPassives();p.job='sword';p.skillLoadout=['brave','mend','training','strike'];
  expect(loadoutOf(p)).toEqual(['brave','mend','training','strike']);
 });
 it('mend heals when hurt and stone hits single ranged target',()=>{
  let p=enter(profile(),'novice');
  p.run={...p.run!,hp:50,skills:{mend:2,stone:1},chosen:99};
  p.skillLoadout=['mend','stone'];
  const b=freshBattle();b.spawn=999;
  b.enemies.push({x:600,y:300,hp:999,maxHp:999,type:0,cd:99},{x:620,y:300,hp:999,maxHp:999,type:0,cd:99});
  const n=step(p,b,.05,{x:0,y:0},false);
  expect(n.profile.run!.hp).toBeGreaterThan(50);
  expect(n.events).toContain('cast:mend');
  expect(n.events).toContain('cast:stone');
  const hurt=n.battle.enemies.filter(e=>e.hp<999);
  expect(hurt).toHaveLength(1);
 });
});

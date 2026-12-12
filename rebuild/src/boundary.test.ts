import {describe,it,expect,vi} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step,clampToArena,ARENA} from './combat';
describe('R2 boundary drops',()=>{
 it('clamps points into reachable arena',()=>{
  expect(clampToArena({x:-9000,y:-7000})).toEqual({x:-2260,y:-1685});
  expect(clampToArena({x:9000,y:7000})).toEqual({x:3060,y:2285});
  expect(ARENA.w*ARENA.h).toBeGreaterThanOrEqual(2400*1800*5); // 面積至少5倍
  expect(ARENA.pickupRadius).toBe(28);
 });
 it('old save drop stuck outside boundary is pulled in and collected',()=>{
  const b=freshBattle();b.spawn=10;b.player={x:400,y:-1645};
  b.drops.push({x:400,y:-9000,xp:5,gold:3});
  let cur={profile:enter(profile(),'a'),battle:b};
  for(let i=0;i<30&&cur.battle.drops.length;i++)cur=step(cur.profile,{...cur.battle,spawn:10},.05,{x:0,y:0},false);
  expect(cur.battle.drops).toHaveLength(0);
  expect(cur.profile.run?.gold).toBe(3);
 });
 it('chest stuck at edge is clamped and openable within 44px',()=>{
  const b=freshBattle();b.spawn=10;b.player={x:400,y:-1645};
  b.chests.push({x:400,y:-9000});
  const p0=enter(profile(),'a');const p={...p0,run:{...p0.run!,gold:50}};
  const n=step(p,b,.05,{x:0,y:0},false);
  // 寶箱夾回世界邊界 y=-1685，玩家 y=-1645，距離 40 < 44，自動開箱（扣 5G）
  expect(n.battle.chests).toHaveLength(0);
  expect(n.profile.run?.gold).toBe(45);
 });
 it('enemy dying at edge drops inside arena; magnet pulls drop to player',()=>{
  const spy=vi.spyOn(Math,'random').mockReturnValue(.99);
  try{
   const b=freshBattle();b.spawn=10;b.player={x:400,y:-1605};
   b.enemies.push({x:400,y:-1715,hp:0,type:0,cd:0});
   const n=step(enter(profile(),'a'),b,.05,{x:0,y:0},false);
   expect(n.battle.drops.length).toBeGreaterThan(0);
   for(const d of n.battle.drops){expect(d.y).toBeGreaterThanOrEqual(-1685);expect(d.x).toBeGreaterThanOrEqual(-2260);}
  }finally{spy.mockRestore();}
 });
 it('basic attack knocks enemy back and reports hit',()=>{
  const b=freshBattle();b.spawn=10;b.attack=0;b.player={x:400,y:300};
  b.enemies.push({x:450,y:300,hp:1000,maxHp:1000,type:0,cd:0});
  const n=step(enter(profile(),'a'),b,.01,{x:0,y:0},false);
  expect(n.events).toContain('attack');
  expect(n.hits?.length).toBeGreaterThan(0);
  expect(n.hits![0].n).toBeGreaterThan(0);
  // 擊退改速度衰減滑動（不瞬移）：受擊當幀只微移，之後數幀持續滑開。
  expect(n.battle.enemies[0].kbx??0).toBeGreaterThan(0);
  let cur=n;for(let i=0;i<6;i++)cur=step(cur.profile,cur.battle,.016,{x:0,y:0},false);
  let base=n;const bb=structuredClone(n.battle);bb.enemies[0].kbx=0;bb.enemies[0].kby=0;
  base={...n,battle:bb};for(let i=0;i<6;i++)base=step(base.profile,base.battle,.016,{x:0,y:0},false);
  expect(cur.battle.enemies[0].x).toBeGreaterThan(base.battle.enemies[0].x+2);
 });
});

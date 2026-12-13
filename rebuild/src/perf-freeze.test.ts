import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step,cloneBattle} from './combat';
import {matchEntities} from './polish';
import {pushOutOfProps,DUNGEON_PROPS} from './dungeon-props';
// 2026-12-13 下一波卡死根治回歸：X3＋250 隻怪情境的熱路徑正確性。
describe('freeze fix perf paths',()=>{
 it('cloneBattle copies mutated fields, step does not mutate previous battle',()=>{
  const p=enter(profile(),'a');const b=freshBattle();b.spawn=99;
  b.enemies.push({x:450,y:300,hp:500,maxHp:500,type:0,variant:0,level:1,cd:0});
  b.drops.push({x:410,y:300,xp:1,gold:1});
  const c=cloneBattle(b);c.enemies[0].x=0;c.drops[0].x=0;
  expect(b.enemies[0].x).toBe(450);expect(b.drops[0].x).toBe(410);
  const before=JSON.stringify(b);step(p,b,1/60,{x:0,y:0},false);
  expect(JSON.stringify(b)).toBe(before);
 });
 it('250-enemy step advances and normal monsters gather without skills',()=>{
  let p=enter(profile(),'a');p={...p,run:{...p.run!,hp:99999,maxHp:99999,progress:{level:30,xp:0},chosen:29}};
  let b=freshBattle();b.dungeonId='forest';b.spawn=999;b.time=300;b.riots=3;b.nextRiotAt=9999;
  for(let i=0;i<250;i++){const a=i/250*Math.PI*2,r=80+(i%10)*35;
   b.enemies.push({x:400+Math.cos(a)*r,y:300+Math.sin(a)*r*.7,hp:5000,maxHp:5000,type:i%7,variant:i%5,level:5,cd:0,riot:true});}
  const t0=performance.now();
  for(let s=0;s<180;s++){const n=step(p,b,1/60,{x:0,y:0},true);p=n.profile;b=n.battle;}
  const ms=performance.now()-t0;
  console.log('250怪 180步(X3一秒)邏輯 ms',ms.toFixed(1));
  expect(b.time).toBeGreaterThan(302.9);
  expect(b.enemies.length).toBeGreaterThan(150);
  expect(b.arrows??[]).toHaveLength(0); // 普通怪不放投射物
  expect(ms).toBeLessThan(3000); // 寬鬆上限防 CI 抖動，量測數據看 log
 });
 it('matchEntities grid matches nearest within range',()=>{
  const prev=Array.from({length:250},(_,i)=>({x:400+(i%25)*9,y:300+Math.floor(i/25)*9,hp:10}));
  const cur=prev.map(o=>({x:o.x+2,y:o.y+1,hp:9}));
  const m=matchEntities(prev,cur);
  expect(m.pairs).toHaveLength(250);expect(m.died).toHaveLength(0);
 });
 it('pushOutOfProps grid still pushes out of every prop',()=>{
  for(const prop of DUNGEON_PROPS.filter(x=>x.r>0)){
   const pt={x:prop.x,y:prop.y};pushOutOfProps(pt,7);
   expect(Math.hypot(pt.x-prop.x,pt.y-prop.y)).toBeGreaterThanOrEqual(prop.r+7-0.01);
  }
 });
});

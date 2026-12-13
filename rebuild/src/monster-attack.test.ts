import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step,type Battle} from './combat';
import {BGM_PROFILES,BOSS_BGM,bossStepMs} from './audio';

// 怪物 distinct 攻擊＋投射物＋主題 BGM（2026-12-12）：前搖預警可閃避、命中才扣血。
function run(b:Battle,seconds:number,move={x:0,y:0}){
 let p=enter(profile(),'a');let cur=b;const events:string[]=[];
 for(let t=0;t<seconds;t+=.05){cur.spawn=99;const n=step(p,cur,.05,move,false);p=n.profile;cur=n.battle;events.push(...(n.events??[]));}
 return {p,b:cur,events};
}
describe('monster distinct attacks',()=>{
 it('archer winds up then fires a dodgeable arrow',()=>{
  const b=freshBattle();b.enemies.push({x:540,y:300,hp:999,type:3,elite:true,cd:0});
  const still=run(structuredClone(b),1.6);
  expect(still.events).toContain('matk:archer');
  expect(still.p.run!.hp).toBeLessThan(105); // 站著不動被箭射中
  const moved=run(structuredClone(b),1.6,{x:0,y:1});
  expect(moved.p.run!.hp).toBeGreaterThan(still.p.run!.hp); // 移動閃避少受傷
 });
 it('summoner summons two minions and fires homing magic',()=>{
  const b=freshBattle();b.enemies.push({x:560,y:300,hp:999,type:5,elite:true,cd:0});
  const r=run(b,1.2);
  expect(r.events).toContain('matk:summoner');
  expect(r.b.enemies.filter(e=>e.type===0).length).toBeGreaterThanOrEqual(2);
 });
 it('charger telegraphs then charges in a straight line',()=>{
  const b=freshBattle();b.enemies.push({x:580,y:300,hp:999,type:4,elite:true,cd:0});
  const r=run(b,1.1);
  expect(r.events).toContain('matk:charger');
  expect(r.b.enemies[0].x).toBeLessThan(500); // 衝鋒大幅前進
 });
 it('slime leaps to the telegraphed landing spot',()=>{
  const b=freshBattle();b.enemies.push({x:510,y:300,hp:999,type:0,elite:true,cd:0});
  const r=run(b,1.0);
  expect(r.events).toContain('matk:slime');
  expect(Math.abs(r.b.enemies[0].x-400)).toBeLessThan(60);
 });
 it('skeleton sword arc and splitter double bite need windup first',()=>{
  const b=freshBattle();b.enemies.push({x:445,y:300,hp:999,type:2,elite:true,cd:0});
  const early=run(structuredClone(b),.3);
  expect(early.events).not.toContain('matk:skeleton'); // 前搖中尚未揮劍
  const r=run(structuredClone(b),.9);
  expect(r.events).toContain('matk:skeleton');
  const b2=freshBattle();b2.enemies.push({x:445,y:300,hp:999,type:6,elite:true,cd:0});
  expect(run(b2,.9).events).toContain('matk:splitter');
 });
 it('boss shockwave warns before hitting',()=>{
  const b=freshBattle();b.enemies.push({x:500,y:300,hp:999,maxHp:999,boss:true,phase:1,cd:0});
  const early=run(structuredClone(b),.5);
  expect(early.events).toContain('bossWarn');
  expect(early.events).not.toContain('matk:boss');
  expect(run(structuredClone(b),1.2).events).toContain('matk:boss');
 });
 it('elite fires magic aoe projectile',()=>{
  const b=freshBattle();b.enemies.push({x:540,y:300,hp:999,type:2,elite:true,cd:0});
  const r=run(b,1.4);
  expect(r.b.arrows?.some(a=>a.kind==='aoe')||r.events.some(e=>e.includes('proj-aoe'))).toBe(true);
 });
});
describe('themed bgm profiles',()=>{
 it('five dungeons plus town each have distinct profile',()=>{
  const ids=['town','forest','mist','ruins','ember','abyss'];
  for(const id of ids)expect(BGM_PROFILES[id]).toBeTruthy();
  const ambients=new Set(ids.map(id=>BGM_PROFILES[id].ambient));
  expect(ambients.size).toBe(6);
  const tempos=new Set(ids.map(id=>BGM_PROFILES[id].stepMs));
  expect(tempos.size).toBeGreaterThanOrEqual(5);
  for(const id of ids)for(const f of BGM_PROFILES[id].melody)expect(f).toBeLessThanOrEqual(990);
 });
});

describe('boss bgm intensity',()=>{
 it('mini boss faster, big boss fastest with heartbeat drums and ostinato',()=>{
  for(const id of ['forest','mist','ruins','ember','abyss']){
   const prof=BGM_PROFILES[id];
   expect(bossStepMs(prof,1)).toBeLessThan(bossStepMs(prof,0));
   expect(bossStepMs(prof,2)).toBeLessThan(bossStepMs(prof,1));
  }
  expect(BOSS_BGM[0].drumEvery).toBe(0);
  expect(BOSS_BGM[1].drumEvery).toBe(2);
  expect(BOSS_BGM[2].drumEvery).toBe(1);
  expect(BOSS_BGM[2].ostinato).toBe(true);
 });
});

describe('settlement auto-collect ground drops',()=>{
 it('collects xp/gold/cards/equipment marker, clears ground, idempotent',async()=>{
  const {collectGroundDrops,freshBattle}=await import('./combat');
  const {settlement}=await import('./settlement');
  let p=enter(profile(),'run-auto');
  const b=freshBattle();
  b.drops=[{x:10,y:10,xp:5,gold:3},{x:900,y:700,xp:7,gold:4}];
  b.cardDrops=[{id:'slime-normal',x:10,y:10}];
  b.bossDrops=[{name:'翠木長劍',quality:'rare',x:10,y:10}];
  p=collectGroundDrops(p,b);
  expect(b.drops).toHaveLength(0);expect(b.cardDrops).toHaveLength(0);expect(b.bossDrops).toHaveLength(0);
  expect(p.run!.characterXp).toBe(0); // 永久經驗依時長結算，回收經驗為副本經驗expect(p.run!.gold).toBe(7);
  expect(p.run!.carryCards!['slime-normal']).toBe(1);
  expect(p.run!.autoCollected).toEqual({xp:12,gold:7,cards:1,equipment:1});
  const p2=collectGroundDrops(p,b); // idempotent, no double count
  expect(p2.run!.characterXp).toBe(0);
  const fin={...p,run:{...p.run!,phase:'finished' as const,outcome:'dead' as const}};
  expect(settlement(fin,b)!.autoCollected).toEqual({xp:12,gold:7,cards:1,equipment:1});
 });
});

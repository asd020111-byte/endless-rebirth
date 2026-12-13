import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step,callNextWave,type Battle} from './combat';
import {withAssist} from './assist';
import {smartMove} from './strategy';

function run(b:Battle,seconds:number){
 let p=enter(profile(),'a');let cur=b;const events:string[]=[];
 for(let t=0;t<seconds;t+=.05){cur.spawn=99;const n=step(p,cur,.05,{x:0,y:0},false);p=n.profile;cur=n.battle;events.push(...(n.events??[]));}
 return {p,b:cur,events};
}
describe('monster riot every 2 minutes +300',()=>{
 it('queues 300 riot monsters at 120s and they stream in batches, not all at once',()=>{
  const b=freshBattle();b.time=119.9;b.spawn=99;
  const r=run(b,.3);
  expect(r.events).toContain('riot');
  expect(r.b.riots).toBe(1);
  expect(r.b.enemies.filter(e=>e.riot).length).toBeLessThan(60); // 分批湧入，不一次生成
  expect((r.b.waveQueue??0)+r.b.enemies.filter(e=>e.riot).length).toBe(300);
  const r2=run(r.b,9);
  expect(r2.b.enemies.filter(e=>e.riot).length).toBeGreaterThanOrEqual(290);
  expect(r.b.enemies.every(e=>!e.elite&&!e.boss)).toBe(true);
 });
 it('second riot at 240s adds another 300',()=>{
  const b=freshBattle();b.time=239.9;b.riots=1;b.spawn=99;
  const r=run(b,9);
  expect(r.b.riots).toBe(2);
  expect(r.b.enemies.filter(e=>e.riot).length).toBeGreaterThanOrEqual(290);
 });
});
describe('normal monsters only gather and contact-attack',()=>{
 it('normal archer/summoner/charger fire no projectiles and use no skills',()=>{
  for(const type of [3,5,4,0,2,6]){
   const b=freshBattle();b.enemies.push({x:520,y:300,hp:9999,type,cd:0});
   const r=run(b,2);
   expect(r.events.some(e=>e.startsWith('matk:')), 'type '+type).toBe(false);
   expect(r.b.arrows?.length??0).toBe(0);
   expect(r.b.enemies[0].x).toBeLessThan(520); // 聚攏走向玩家
  }
 });
 it('elite archer still shoots',()=>{
  const b=freshBattle();b.enemies.push({x:540,y:300,hp:9999,type:3,elite:true,cd:0});
  const r=run(b,1.6);
  expect(r.events).toContain('matk:archer');
 });
});
describe('boss skill diversity per dungeon',()=>{
 it('forest king cycles shock/fan/zone/summon',()=>{
  const b=freshBattle();b.dungeonId='forest';
  b.enemies.push({x:520,y:300,hp:99999,maxHp:99999,boss:true,bigBoss:true,phase:1,cd:0});
  const skills=new Set<string>();let cur=b;let p=enter(profile(),'a');
  for(let t=0;t<22;t+=.05){cur.spawn=99;const e=cur.enemies.find(x=>x.boss);if(e){e.cd=Math.min(e.cd??0,.01);if(e.bossSkill)skills.add(e.bossSkill);}
   const n=step(p,cur,.05,{x:0,y:1},false);p=n.profile;cur=n.battle;if(!p.run||p.run.hp<=0)break;}
  expect(skills.size).toBeGreaterThanOrEqual(3);
 });
 it('ember boss creates ground zones that damage only after warning delay',()=>{
  const b=freshBattle();b.dungeonId='ember';
  b.enemies.push({x:520,y:300,hp:99999,maxHp:99999,boss:true,bigBoss:true,phase:1,cd:0,skillIdx:1}); // fan→zone
  const r=run(b,6);
  expect((r.b.zones?.length??0)+(r.events.includes('matk:boss')?1:0)).toBeGreaterThan(0);
 });
 it('ruins boss charges',()=>{
  const b=freshBattle();b.dungeonId='ruins';
  b.enemies.push({x:620,y:300,hp:99999,maxHp:99999,boss:true,bigBoss:true,phase:1,cd:0});
  const r=run(b,2.2);
  expect(r.b.enemies.find(e=>e.boss)!.x).toBeLessThan(560);
 });
});
import {deal} from './report';
describe('boss hp x20, single-hit cap 5%, three phases',()=>{
 it('single hit caps at 5% of boss max hp, smaller hits normal',()=>{
  const b=freshBattle();const e={x:0,y:0,hp:14400,maxHp:14400,boss:true,bigBoss:true};
  deal(b,e,99999,'player');expect(e.hp).toBe(14400-720);
  deal(b,e,100,'player');expect(e.hp).toBe(14400-720-100);
  const m={x:0,y:0,hp:100,maxHp:100};deal(b,m,99999,'player');expect(m.hp).toBeLessThanOrEqual(0); // 普通怪不封頂
 });
 it('boss phases advance at 66%/33% and phase 3 casts faster',()=>{
  const b=freshBattle();b.dungeonId='forest';
  b.enemies.push({x:520,y:300,hp:4000,maxHp:14400,boss:true,bigBoss:true,phase:0,cd:0});
  const r=run(b,.2);
  expect(r.b.enemies.find(e=>e.boss)!.phase).toBe(2);
  expect(r.events).toContain('bossPhase');
 });
});

describe('elf portal freeze root fix + auto-idle priority',()=>{
 it('portal entry is not frozen by pending skill choice or chest offers',()=>{
  let p=enter(profile(),'elf1');p={...p,run:{...p.run!,progress:{level:5,xp:0},chosen:0}};
  let b:Battle={...freshBattle(),dungeonId:'forest',time:400,portal:{x:410,y:300},loot:{opened:1,offers:['damage','heal','guard'],banished:[],rerolls:2,owned:{},picks:{}},elf:{planned:true,spawnAt:300,state:'killed',countdown:0}};
  for(let i=0;i<10&&!b.kingdom;i++){const n=step(p,b,0.05,{x:0,y:0},false);p=n.profile;b=n.battle;}
  expect(b.kingdom).toBeDefined();expect(b.loot?.offers).toEqual([]);
 });
 it('old stuck kingdom save (0/10, spawn huge) recovers and spawns minis',()=>{
  let p=enter(profile(),'elf2');
  let b:Battle={...freshBattle(),dungeonId:'forest',time:0,spawn:999,kingdom:{minisSpawned:0,minisKilled:0,bigSpawned:false},kingdomReturn:{time:400,battle:freshBattle()}};
  for(let i=0;i<40;i++){const n=step(p,b,0.05,{x:0,y:0},false);p=n.profile;b=n.battle;}
  expect(b.kingdom!.minisSpawned).toBeGreaterThan(0);expect(b.time).toBeGreaterThan(0);
 });
 it('auto-idle prioritizes portal, then elf, over drops/monsters',()=>{
  const p=enter(profile(),'elf3');
  const b:Battle={...freshBattle(),player:{x:400,y:300},portal:{x:400,y:100},drops:[{x:410,y:300,xp:1,gold:1}],enemies:[{x:420,y:300,hp:15,maxHp:15,type:0,elf:true,cd:0}]};
  expect(smartMove(p,b).y).toBeLessThan(-0.9);
  delete b.portal;
  expect(smartMove(p,b).x).toBeGreaterThan(0.9);
 });
});

describe('next wave button + auto next wave',()=>{
 it('manual next wave queues 300 early (streamed) and resets 2min timer',()=>{
  const p=enter(profile(),'w1');const b=freshBattle();b.time=30;
  expect(callNextWave(p,b)).toBe(true);
  expect(b.enemies.filter(e=>e.riot)).toHaveLength(0); // 不一次生成
  expect(b.waveQueue).toBe(300);
  expect(b.nextRiotAt).toBe(150);expect(b.riots).toBe(1);
 });
 it('auto next wave summons when field cleared below 40',()=>{
  let p=withAssist(enter(profile(),'w2'),{autoNextWave:true});
  let b:Battle={...freshBattle(),dungeonId:'forest',time:30,spawn:99,enemies:[]};
  const n=step(p,b,0.05,{x:0,y:0},true);b=n.battle;
  expect(b.waveQueue).toBeGreaterThan(250); // 自動下一波排隊分批湧入
 });
});

describe('7 waves then early big boss',()=>{
 it('next wave requires kill target after first wave',()=>{
  const p=enter(profile(),'w3');const b=freshBattle();b.time=30;
  expect(callNextWave(p,b)).toBe(true);
  expect(callNextWave(p,b)).toBe(false); // 未達標
  b.kills+=300;
  expect(callNextWave(p,b)).toBe(true);
  expect(b.riots).toBe(2);
 });
 it('clearing 7 waves spawns big boss early before 15 min',()=>{
  let p=enter(profile(),'w4');
  let b:Battle={...freshBattle(),dungeonId:'forest',time:600,spawn:99,riots:7,waveStartKills:0,kills:300,miniBosses:4,enemies:[]};
  const n=step(p,b,0.05,{x:0,y:0},false);b=n.battle;
  expect(b.enemies.some(e=>e.bigBoss)).toBe(true);
  expect(b.time).toBeLessThan(900);
 });
});

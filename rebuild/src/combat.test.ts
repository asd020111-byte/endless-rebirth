import {describe,it,expect,vi} from 'vitest';
import {profile,enter,pause,finish} from './domain';
import {freshBattle,step} from './combat';
import {persist,load,settleSaved} from './persistence';
import {enterRun} from './town';
import {configure} from './party';
import {freshAchievements,todayString} from './achievements';
describe('combat and save',()=>{
it('moves and freezes when paused',()=>{const p=enter(profile(),'a'),b=freshBattle();const n=step(p,b,.05,{x:1,y:0},false);expect(n.battle.player.x).toBeGreaterThan(b.player.x);expect(step(pause(p),b,.05,{x:1,y:0},false).battle).toEqual(b);});
it('collects drops',()=>{const b=freshBattle();b.drops.push({...b.player,xp:5,gold:2});expect(step(enter(profile(),'a'),b,.01,{x:0,y:0},false).profile.run?.gold).toBe(2);});
// 階段 C：24 = 4 舊金幣 + 10 通關獎勵 + 10 首通成就 clear-1；預先標記當日通關目標已領，避免每日輪替影響期望值。
it('settles once across reload and leaves legacy untouched',()=>{const m=new Map<string,string>([['er01','{"gold":4,"gear":0,"level":1,"xp":0}']]);const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};const v=load(s);const ach={...freshAchievements(),daily:{date:todayString(Date.now()),progress:{clear:1},claimed:{clear:true}}};persist(s,{...v,profile:{...finish(enterRun(v.profile,'r','forest','normal',null),'clear'),achievements:ach}});expect(settleSaved(s).profile.gold).toBe(24);expect(()=>settleSaved(s)).toThrow();expect(m.get('er01')).toBe('{"gold":4,"gear":0,"level":1,"xp":0}');});
});
describe('stage B monsters',()=>{
 it('ranged enemies hold distance and shoot',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=1;b.enemies.push({x:500,y:300,hp:16,type:3,cd:0});const n=step(p,b,.05,{x:0,y:0},false);expect(n.profile.run?.hp).toBe(103);expect(n.battle.enemies[0].x).toBe(500);const n2=step(n.profile,{...n.battle,spawn:1},.05,{x:0,y:0},false);expect(n2.profile.run?.hp).toBe(103);});
 it('chargers burst forward',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=1;b.enemies.push({x:600,y:300,hp:24,type:4,cd:0});const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.enemies[0].x).toBeLessThan(596);});
 it('summoners spawn slimes',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=1;b.enemies.push({x:500,y:300,hp:30,type:5,cd:0});const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.enemies).toHaveLength(2);expect(n.battle.enemies.some(e=>e.type===0)).toBe(true);});
 it('splitters split into two slimes on death',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=1;b.enemies.push({x:500,y:300,hp:0,type:6});const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.kills).toBe(1);expect(n.battle.enemies).toHaveLength(2);expect(n.battle.enemies.every(e=>e.type===0)).toBe(true);});
 it('elites drop double gold and count kills',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=1;b.enemies.push({x:500,y:300,hp:0,type:0,elite:true});const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.drops[0].gold).toBe(4);expect(n.battle.eliteKills).toBe(1);expect(n.profile.run?.eliteKills).toBe(1);});
 it('scales spawns and drops by difficulty',()=>{const spy=vi.spyOn(Math,'random').mockReturnValue(0.5);try{const base={...profile(),records:{clears:{'forest:normal':1}}};const p=enterRun(base,'r','forest','hard',null);const b=freshBattle();b.spawn=0;b.region=0;const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.enemies[0].hp).toBe(32);const e=n.battle.enemies[0];e.hp=0;const n2=step(n.profile,{...n.battle,spawn:10},.05,{x:0,y:0},false);expect(n2.battle.drops[0].gold).toBe(3);}finally{spy.mockRestore();}});
 it('timed affix fails the run when time runs out',()=>{const p=enterRun(profile(),'r','forest','normal','timed');const b={...freshBattle(),time:719.96,spawn:10,miniBosses:4,elf:{planned:false,spawnAt:9999,state:'waiting' as const,countdown:30}};const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.enemies.some(e=>e.bigBoss)).toBe(true);expect(n.events).toContain('bigBoss');});
});
describe('stage B boss phases',()=>{
 it('boss changes phase at 66% and 33% HP',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=10;b.enemies.push({x:400,y:100,hp:350,maxHp:530,boss:true,phase:0,cd:0});const n1=step(p,b,.05,{x:0,y:0},false);expect(n1.battle.enemies[0].phase).toBe(1);expect(n1.events).toContain('bossPhase');n1.battle.enemies[0].hp=170;const n2=step(n1.profile,{...n1.battle,spawn:10},.05,{x:0,y:0},false);expect(n2.battle.enemies[0].phase).toBe(2);expect(n2.events).toContain('bossPhase');});
 it('phase 2 boss warns then fires a shockwave',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=10;b.player={x:400,y:150};b.enemies.push({x:400,y:100,hp:170,maxHp:530,boss:true,phase:2,cd:0});let cur={profile:p,battle:b,events:[] as string[]};let warned=false,cast=false;for(let i=0;i<20;i++){cur=step(cur.profile,{...cur.battle,spawn:10},.05,{x:0,y:0},false) as typeof cur;if(cur.events?.includes('bossWarn'))warned=true;if(cur.events?.includes('cast'))cast=true;if(cast)break;}expect(warned).toBe(true);expect(cast).toBe(true);expect(cur.profile.run!.hp).toBeLessThan(100);});
 it('boss death shows the drop and counts the kill',()=>{const p=enter(profile(),'a');const b=freshBattle();b.spawn=10;b.enemies.push({x:400,y:100,hp:0,maxHp:530,boss:true,phase:2,cd:0});const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.bossDrops).toHaveLength(1);expect(n.battle.bossDrops![0].name).toBe('森王之心');expect(n.battle.bossDrops![0].quality).toBe('legendary');expect(n.battle.bossKills).toBe(1);});
});
describe('stage B allies',()=>{
 it('allies grow with dungeon level',()=>{let p=configure(profile(),{on:true,tactic:0,slots:[{job:3,pet:2},{job:1,pet:1}]});p=enter(p,'a');p={...p,run:{...p.run!,progress:{level:5,xp:0},chosen:4}};const b=freshBattle();b.spawn=10;const n=step(p,b,.05,{x:0,y:0},false);expect(n.battle.allies?.[0].maxHp).toBe(125);expect(n.battle.allies?.[0].hp).toBe(125);});
});

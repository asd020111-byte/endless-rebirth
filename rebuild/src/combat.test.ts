import {describe,it,expect} from 'vitest';
import {profile,enter,pause,finish} from './domain';
import {freshBattle,step} from './combat';
import {persist,load,settleSaved} from './persistence';
describe('combat and save',()=>{
it('moves and freezes when paused',()=>{const p=enter(profile(),'a'),b=freshBattle();const n=step(p,b,.05,{x:1,y:0},false);expect(n.battle.player.x).toBeGreaterThan(b.player.x);expect(step(pause(p),b,.05,{x:1,y:0},false).battle).toEqual(b);});
it('collects drops',()=>{const b=freshBattle();b.drops.push({...b.player,xp:5,gold:2});expect(step(enter(profile(),'a'),b,.01,{x:0,y:0},false).profile.run?.gold).toBe(2);});
it('settles once across reload and leaves legacy untouched',()=>{const m=new Map<string,string>([['er01','{"gold":4,"gear":0,"level":1,"xp":0}']]);const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};const v=load(s);persist(s,{...v,profile:finish(enter(v.profile,'a'),'clear')});expect(settleSaved(s).profile.gold).toBe(14);expect(()=>settleSaved(s)).toThrow();expect(m.get('er01')).toBe('{"gold":4,"gear":0,"level":1,"xp":0}');});
});

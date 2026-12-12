import {describe,it,expect} from 'vitest';
import {profile,enter,reward,pause,resume,spendChest,finish,settle,damage,gainRun,gainPermanent} from './domain';
describe('dungeon lifecycle',()=>{
it('separates progression and currencies',()=>{let p=enter(profile(),'a');p=reward(p,20,15,10);expect(p.character.level).toBe(1);expect(p.run?.progress.level).toBe(3);p=spendChest(p,5);expect(p.gold).toBe(0);expect(p.run?.gold).toBe(10);p={...p,run:{...p.run!,durationSec:900}};p=settle(finish(p,'clear'));expect(p.character.level).toBe(3);expect(p.skill.level).toBe(1);expect(p.gold).toBe(60);expect(p.run).toBeNull();expect(()=>settle(p)).toThrow();expect(()=>enter(p,'a')).toThrow();expect(enter(p,'b').run?.progress.level).toBe(1);});
it('splits run and permanent thresholds',()=>{expect(gainRun({level:1,xp:0},150)).toEqual({level:8,xp:10});expect(gainPermanent({level:12,xp:0},150)).toEqual({level:13,xp:30});expect(gainPermanent({level:1,xp:0},60)).toEqual({level:4,xp:0});expect(gainRun({level:1,xp:0},60)).toEqual({level:5,xp:10});});
it('blocks rewards while paused',()=>{const p=pause(enter(profile(),'a'));expect(()=>reward(p,1,1,1)).toThrow();expect(resume(p).run?.phase).toBe('active');});
it('rejects negative amounts and overspending',()=>{const p=enter(profile(),'a');expect(()=>reward(p,-1,0,0)).toThrow();expect(()=>spendChest(p,1)).toThrow();});
it('finishes on death without clear bonus',()=>{const p=damage(enter(profile(),'a'),999);expect(p.run?.outcome).toBe('dead');expect(settle(p).gold).toBe(0);});
});

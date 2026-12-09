import {describe,it,expect} from 'vitest';
import {profile,enter,reward} from './domain';
import {freshLoot,open,pick,reroll,banish} from './loot';
describe('chests',()=>{it('spends only dungeon gold and selects once',()=>{const p=reward(enter(profile(),'a'),0,10,0);const n=open(p,freshLoot());expect(n.profile.run?.gold).toBe(5);expect(n.loot.offers).toHaveLength(3);const id=n.loot.offers[0];const q=pick(n.profile,n.loot,id);expect(q.loot.owned[id]).toBe(1);expect(()=>pick(q.profile,q.loot,id)).toThrow();});it('rerolls and banishes',()=>{const n=open(reward(enter(profile(),'a'),0,5,0),freshLoot());const c=reroll(n.loot);expect(c.rerolls).toBe(1);const id=c.offers[0];expect(banish(c,id).offers).not.toContain(id);});});

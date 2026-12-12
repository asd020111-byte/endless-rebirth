import {describe,it,expect} from 'vitest';
import {profile,enter,reward} from './domain';
import {freshLoot,open,pick,reroll,banish} from './loot';
import {chestCostFor} from './timed';
describe('chests',()=>{it('spends only dungeon gold and selects once',()=>{const p=reward(enter(profile(),'a'),0,10,0);const n=open(p,freshLoot(),chestCostFor(0));expect(n.profile.run?.gold).toBe(5);expect(n.loot.offers).toHaveLength(3);const id=n.loot.offers[0];const q=pick(n.profile,n.loot,id);expect(q.loot.owned[id]).toBeGreaterThanOrEqual(1);expect(()=>pick(q.profile,q.loot,id)).toThrow();});it('rerolls and banishes',()=>{const n=open(reward(enter(profile(),'a'),0,5,0),freshLoot(),chestCostFor(0));const c=reroll(n.loot);expect(c.rerolls).toBe(1);const id=c.offers[0];expect(banish(c,id).offers).not.toContain(id);});it('escalates the opening cost per chest opened in the run',()=>{expect(chestCostFor(0)).toBe(5);expect(chestCostFor(1)).toBe(10);expect(chestCostFor(2)).toBe(15);expect(chestCostFor(3)).toBe(20);const p=reward(enter(profile(),'a'),0,12,0);const n=open(p,freshLoot(),chestCostFor(1));expect(n.profile.run?.gold).toBe(2);expect(n.loot.opened).toBe(1);});});
import {pause} from './domain';
import {normalizeChest} from './loot';
describe('old paused chest recovery',()=>{
 it('paused run can pick and resumes battle',()=>{
  const p0=reward(enter(profile(),'old-paused'),0,10,0);
  const n=open(p0,freshLoot(),chestCostFor(0));
  const paused=pause(n.profile);
  const q=pick(paused,n.loot,n.loot.offers[0]);
  expect(q.profile.run?.phase).toBe('active');
  expect(q.loot.offers).toEqual([]);
  expect(q.loot.owned[n.loot.offers[0]]).toBeGreaterThanOrEqual(1);
 });
 it('two offers after banishes: reroll works, banish cap is Chinese',()=>{
  const c={opened:3,offers:['damage','heal'] as const,banished:['haste','guard','fortune'] as const,rerolls:1,owned:{}};
  const r=reroll({...c,offers:[...c.offers],banished:[...c.banished]});
  expect(r.offers.length).toBeGreaterThan(0);expect(r.rerolls).toBe(0);
  expect(()=>banish({...c,offers:[...c.offers],banished:[...c.banished]},'damage')).toThrow('放逐已達上限');
  expect(()=>pick(enter(profile(),'x'),{...c,offers:[...c.offers],banished:[...c.banished]},'haste')).toThrow('這個獎勵已失效');
 });
 it('missing old fields normalize and pick',()=>{
  const c=normalizeChest({offers:['damage','heal']} as never);
  expect(c).toMatchObject({opened:0,rerolls:2,banished:[],owned:{}});
  const q=pick(pause(enter(profile(),'old-fields')),c,'heal');
  expect(q.profile.run?.phase).toBe('active');expect(q.loot.owned.heal).toBeGreaterThanOrEqual(1);
  expect(normalizeChest({offers:['damage','damage','bogus'],banished:['damage'],owned:{damage:-1}} as never).offers).toEqual([]);
 });
});

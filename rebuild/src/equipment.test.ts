import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {makeItem,grant,equip,effective,appearance,improve,allocate,deallocate,remove} from './equipment';
describe('equipment',()=>{it('equips and blocks dungeon changes',()=>{let p=equip(grant(profile(),makeItem('a','weapon',.9)),'a');expect(effective(p).str).toBe(6);expect(appearance(p)).toHaveLength(1);expect(()=>equip(enter(p,'run'),'a')).toThrow();expect(()=>remove(p,'a','sell')).toThrow();});it('spends gold and allocates earned points',()=>{let p={...profile(),gold:20,character:{level:2,xp:0}};p=grant(p,makeItem('a','weapon',0));p=improve(p,'a','upgrade');expect(p.gold).toBe(10);p=allocate(p,'str');expect(p.stats.str).toBe(2);expect(()=>allocate(p,'str')).toThrow();
 p=deallocate(p,'str');expect(p.stats.str).toBe(1);expect(()=>deallocate(p,'str')).toThrow();
 p=allocate(p,'agi');expect(p.stats.agi).toBe(2);});});

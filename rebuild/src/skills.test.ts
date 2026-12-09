import {describe,it,expect} from 'vitest';
import {profile,enter,reward} from './domain';
import {changeJob,choose,pending,choices,attackPower} from './skills';
describe('skills',()=>{it('gates job and dungeon selection',()=>{let p=profile();expect(()=>changeJob(p,'sword')).toThrow();p=changeJob({...p,character:{level:10,xp:0}},'sword');p=reward(enter(p,'a'),10,0,0);expect(pending(p)).toBe(true);expect(choices(p)).toHaveLength(3);p=choose(p,'power');expect(attackPower(p)).toBe(16);expect(pending(p)).toBe(false);expect(()=>choose(p,'power')).toThrow();});});

import {describe,it,expect} from 'vitest';
import {profile,enter,reward} from './domain';
import {changeJob,choose,pending,choices,attackPower,skills,eligibleSkills} from './skills';
describe('skills',()=>{it('gates job and dungeon selection',()=>{let p=profile();expect(()=>changeJob(p,'sword')).toThrow();p=changeJob({...p,character:{level:10,xp:0}},'sword');p=reward(enter(p,'a'),10,0,0);expect(pending(p)).toBe(true);expect(choices(p)).toHaveLength(3);p=choose(p,'power');expect(attackPower(p)).toBe(16);expect(pending(p)).toBe(false);expect(()=>choose(p,'power')).toThrow();});});
describe('stage B skill pool',()=>{
 it('has 20 skills with at least one active per job',()=>{expect(skills).toHaveLength(20);for(const job of ['sword','mage','ranger','guardian','summoner','shadow'] as const)expect(skills.some(s=>s.job===job&&s.kind==='active')).toBe(true);expect(skills.filter(s=>s.job==='all')).toHaveLength(8);});
 it('weighted choices are distinct and exclude maxed skills',()=>{const p=reward(enter(profile(),'a'),10,0,0);const first=choices(p,()=>0);expect(first).toHaveLength(3);expect(new Set(first.map(s=>s.id)).size).toBe(3);const maxed={...p,run:{...p.run!,skills:{burst:5}}};expect(eligibleSkills(maxed).some(s=>s.id==='burst')).toBe(false);expect(choices(maxed,()=>0.999).some(s=>s.id==='burst')).toBe(false);});
 it('choose validates against the eligible pool, not the sampled three',()=>{const p=reward(enter(profile(),'a'),10,0,0);expect(()=>choose(p,'cleave')).toThrow();expect(choose(p,'vitality').run?.skills?.vitality).toBe(1);});
 it('vitality raises max HP on choose',()=>{const p=reward(enter(profile(),'a'),10,0,0);const before=p.run!.maxHp;const after=choose(p,'vitality');expect(after.run!.maxHp).toBe(before+15);expect(after.run!.hp).toBe(before+15);});
 it('new actives carry range, effect and chain data',()=>{const byId=Object.fromEntries(skills.map(s=>[s.id,s]));expect(byId.fireball.effect?.burn).toBe(3);expect(byId.frost.effect?.slow).toBe(3);expect(byId.multishot.range).toBe(160);expect(byId.spark.chain).toBe(2);expect(byId.cleave.range).toBe(140);expect(byId.venom.effect?.poison).toBe(5);});
});

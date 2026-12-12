import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {skills,attackPower,eligibleSkills,toggleLoadout,branchPool} from './skills';
import {derivedStats} from './stats';
import {skillIcons,skillEffectLine} from './skill-info';
import {SKILL_AFFIX_POOL} from './skill-affix';
describe('six job skills 4 active + 2 passive',()=>{
 it('every job skill has icon, effect line, branch pool and legendary affix entry',()=>{
  for(const s of skills.filter(x=>x.job!=='all')){expect(skillIcons[s.id]).toBeTruthy();expect(skillEffectLine(s,1)).not.toBe('');expect(branchPool(s)).toHaveLength(3);expect(SKILL_AFFIX_POOL[s.job].some(a=>a.id===s.id)).toBe(true);}
 });
 it('passives actually change stats while buff preview active',()=>{
  const base=profile();const sword={...base,job:'sword' as const,skillLoadout:['swordmaster' as const],run:{...enter(base,'a').run!,skills:{swordmaster:2}}};
  expect(attackPower(sword)).toBeGreaterThan(attackPower(base));
  const shadow={...base,job:'shadow' as const,skillLoadout:['assassination' as const,'shadowstep' as const],run:{...enter(base,'a').run!,skills:{assassination:2,shadowstep:2}}};
  expect(derivedStats(shadow).critRate).toBeGreaterThan(derivedStats(base).critRate);
  expect(derivedStats(shadow).moveSpeed).toBeGreaterThan(derivedStats(base).moveSpeed);
 });
 it('novice skills retained after job change and job skills selectable in town',()=>{
  const p={...profile(),job:'mage' as const};
  expect(toggleLoadout(p,'brave').skillLoadout).toContain('brave');
  expect(toggleLoadout(p,'thunder').skillLoadout).toContain('thunder');
  expect(()=>toggleLoadout(p,'bladewave')).toThrow();
  const run=enter({...p,skillLoadout:['brave' as const]},'a');
  expect(eligibleSkills(run).some(s=>s.id==='missile')).toBe(true);
  expect(eligibleSkills(run).some(s=>s.id==='bladewave')).toBe(false);
 });
});

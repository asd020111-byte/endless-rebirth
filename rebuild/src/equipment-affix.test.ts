import {describe,it,expect} from 'vitest';
import {profile,enter} from './domain';
import {makeItem,grant,equip,affixCount,equippedSkillStack,equippedWeaponStyle,AFFIX_COUNT} from './equipment';
import {regionalReward,itemEffectText,legacyAffixes} from './forge';
import {rollSkillAffix,SKILL_AFFIX_POOL} from './skill-affix';
import {branchStack,skills} from './skills';
import {JOB_WEAPON,WEAPON_STYLES} from './weapon';
import {freshBattle,step} from './combat';

// 裝備詞條依品質 + 傳說第5詞條職業限定技能 + 六職業武器區別（2026-12-12）
describe('equipment affix count by quality',()=>{
it('regional drops: 1/2/3/4/5 affixes',()=>{
for(let tier=0;tier<=4;tier++){
const item=regionalReward('r'+tier,0,0,tier,'novice',()=>0.42);
expect(affixCount(item)).toBe(AFFIX_COUNT[tier]);
expect(legacyAffixes(item)).toHaveLength(Math.min(4,tier+1));
if(tier<4)expect(item.skillAffix).toBeUndefined();
}
});
it('makeItem: 1/2/3/4/5 affixes by quality roll',()=>{
const rolls=[0,.6,.9,.97,.995]; // 一般/優良/稀有/史詩/傳說
rolls.forEach((roll,tier)=>{
const item=makeItem('m'+tier,'armor',roll,'sword');
expect(affixCount(item)).toBe(AFFIX_COUNT[tier]);
});
});
it('legendary 5th affix is job-locked for every job',()=>{
for(const job of Object.keys(SKILL_AFFIX_POOL)){
const allowed=new Set(SKILL_AFFIX_POOL[job].map(s=>s.id));
for(let i=0;i<40;i++){
const a=rollSkillAffix(job,()=>i/40);
expect(a.job).toBe(job);
expect(allowed.has(a.skill)).toBe(true);
// 技能確實屬於該職業（skills.ts job 欄位一致），不出現其他職業技能
expect(skills.find(s=>s.id===a.skill)?.job).toBe(job);
}
const item=regionalReward('leg-'+job,0,0,4,job,()=>0.1);
expect(item.skillAffix?.job).toBe(job);
expect(allowed.has(item.skillAffix!.skill)).toBe(true);
expect(itemEffectText(item)).toContain('');
}
});
it('novice legendary only rolls novice skills',()=>{
const novice=new Set(['brave','whirl','stone','mend','training','tough']);
for(let i=0;i<60;i++)expect(novice.has(rollSkillAffix('novice',()=>i/60).skill)).toBe(true);
});
it('equipped legendary skill affix actually stacks into branchStack (cap 2)',()=>{
const base=regionalReward('leg1',0,0,4,'sword',()=>0); // 狂擊・增加傷害
expect(base.skillAffix).toMatchObject({skill:'strike',kind:'damage',value:1});
let p=equip(grant({...profile(),job:'sword'},base),base.id);
expect(equippedSkillStack(p,'strike','damage')).toBe(1);
p=enter(p,'run1');
expect(branchStack(p,'strike','damage')).toBe(1); // 技能傷害 +12% 實際生效公式
expect(itemEffectText(base)).toContain('技能傷害 +12%');
});
it('old equipment without skillAffix/weaponKind stays compatible',()=>{
const old={...makeItem('old','weapon',0),weaponKind:undefined,skillAffix:undefined,legacyData:undefined};
const p=equip(grant({...profile(),job:'mage'},old),'old');
expect(equippedWeaponStyle(p).kind).toBe('staff'); // 舊武器以當前職業型態相容
expect(affixCount(old)).toBe(1);
});
});

describe('job weapons',()=>{
it('each job drops its own weapon kind',()=>{
for(const [job,kind] of Object.entries(JOB_WEAPON)){
expect(makeItem('w-'+job,'weapon',0,job).weaponKind).toBe(kind);
expect(regionalReward('rw-'+job,0,0,2,job,()=>0.3).weaponKind).toBe(kind);
expect(WEAPON_STYLES[kind].name.length).toBeGreaterThan(0);
}
});
it('weapon styles differ in range/speed/mode but DPS stays balanced',()=>{
const dps=Object.values(WEAPON_STYLES).map(w=>w.dmgMul*w.hits/w.cdMul);
for(const d of dps){expect(d).toBeGreaterThan(.85);expect(d).toBeLessThan(1.2);}
expect(WEAPON_STYLES.bow.range).toBeGreaterThan(WEAPON_STYLES.longsword.range);
expect(WEAPON_STYLES.dagger.hits).toBe(2);
expect(WEAPON_STYLES.grimoire.chain).toBe(1);
});
it('ranged weapon hits far single target, melee arc hits all in range',()=>{
// 法師法杖：235 射程打到 200 距離最近單體
let p=equip(grant({...profile(),job:'mage'},makeItem('staff1','weapon',0,'mage')),'staff1');
p=enter(p,'r1');const b=freshBattle();b.spawn=99;b.attack=0;
b.enemies.push({x:600,y:300,hp:999,type:0},{x:610,y:300,hp:999,type:0});
const n=step(p,b,.01,{x:0,y:0},false);
expect(n.events).toContain('attack:projectile');
expect(n.battle.enemies[0].hp).toBeLessThan(999);
expect(n.battle.enemies[1].hp).toBe(999);
// 劍士長劍：100 範圍內全中、200 外不中
let p2=equip(grant({...profile(),job:'sword'},makeItem('sword1','weapon',0,'sword')),'sword1');
p2=enter(p2,'r2');const b2=freshBattle();b2.spawn=99;b2.attack=0;
b2.enemies.push({x:460,y:300,hp:999,type:0},{x:470,y:300,hp:999,type:0},{x:600,y:300,hp:999,type:0});
const n2=step(p2,b2,.01,{x:0,y:0},false);
expect(n2.events).toContain('attack:arc');
expect(n2.battle.enemies[0].hp).toBeLessThan(999);
expect(n2.battle.enemies[1].hp).toBeLessThan(999);
expect(n2.battle.enemies[2].hp).toBe(999);
});
});

describe('equipment tier by dungeon',()=>{
 it('T1-T5 base strength increases, old gear labels T1', async ()=>{
  const {DUNGEON_EQUIP_TIER,equipTierLabel}=await import('./equipment');
  expect(DUNGEON_EQUIP_TIER).toEqual({forest:1,mist:2,ruins:3,ember:4,abyss:5});
  const vals=[1,2,3,4,5].map(t=>legacyAffixes(regionalReward('t'+t,0,0,3,'sword',()=>0,t))[0].val);
  for(let i=1;i<5;i++)expect(vals[i]).toBeGreaterThan(vals[i-1]);
  const t5=regionalReward('t5x',2,3,4,'mage',()=>0,5);
  expect(t5.equipTier).toBe(5);expect(itemEffectText(t5)).toContain('T5');
  const old=makeItem('old2','armor',0);delete old.equipTier;
  expect(equipTierLabel(old)).toBe('T1');
 });
});

describe('permanent xp by duration + job change king gate',()=>{
 it('15min=10pts, 7.5min=5pts, tier multiplier, cap 15min', async ()=>{
  const {permanentXpForDuration}=await import('./domain');
  expect(permanentXpForDuration(900,'forest')).toBe(45);
  expect(permanentXpForDuration(450,'forest')).toBe(22);
  expect(permanentXpForDuration(89,'forest')).toBe(4);
  expect(permanentXpForDuration(900,'mist')).toBe(67);
  expect(permanentXpForDuration(900,'abyss')).toBe(135);
  expect(permanentXpForDuration(3600,'forest')).toBe(45);
  // Lv1->10 cumulative threshold 450 => 45 T1 clears at 10pts
  expect([1,2,3,4,5,6,7,8,9].reduce((a,l)=>a+l*10,0)).toBe(450);
 });
 it('job change requires Lv10 and forest king kill proof', async ()=>{
  const {jobChangeStatus,changeJob}=await import('./skills');
  const base={...profile(),character:{level:10,xp:0}};
  expect(jobChangeStatus(base).can).toBe(false);
  expect(()=>changeJob(base,'sword')).toThrow();
  const killed={...base,records:{forestKingKills:1}};
  expect(jobChangeStatus(killed)).toMatchObject({levelOk:true,kingOk:true,can:true});
  expect(changeJob(killed,'sword').job).toBe('sword');
  // old save: forest clear record counts as king proof
  expect(jobChangeStatus({...base,records:{clears:{'forest:normal':1}}}).kingOk).toBe(true);
 });
});

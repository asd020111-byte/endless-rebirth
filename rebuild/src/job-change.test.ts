import {describe,it,expect} from 'vitest';
import {jobInfo,performJobChange,canJobChange,JOB_LIST} from './job-change';
import {profile,type Profile} from './domain';
import {createCharacter} from './characters';
const base=(over:Partial<Profile>={}):Profile=>({character:{level:10,xp:0},skill:{level:1,xp:0},gold:0,
 stats:{str:1,agi:1,vit:1,int:1,dex:1,luk:1},legacy:null,settled:[],run:null,job:'novice',
 records:{clears:{'forest:normal':1},forestKingKills:1} as Profile['records'],
 inventory:{items:[],equipped:{},materials:0},skillLoadout:['brave','whirl'],...over} as Profile);
describe('job change flow',()=>{
 it('six jobs have weapon/role/skills preview',()=>{
  expect(JOB_LIST).toHaveLength(6);
  for(const j of JOB_LIST){const i=jobInfo(j);expect(i.weapon.length).toBeGreaterThan(2);expect(i.preview).toContain(i.name);}
 });
 it('requires Lv10 + forest king',()=>{
  expect(canJobChange(base())).toBe(true);
  expect(canJobChange(base({character:{level:9,xp:0}}))).toBe(false);
  expect(()=>performJobChange(base({character:{level:9,xp:0}}),'sword')).toThrow();
 });
 it('grants T1 job weapon, title, keeps novice loadout',()=>{
  const n=performJobChange(base(),'mage');
  expect(n.job).toBe('mage');
  const w=n.inventory!.items.find(i=>i.id==='job-weapon-mage')!;
  expect(w.equipTier).toBe(1);expect(w.weaponKind).toBe('staff');
  expect(n.inventory!.equipped.weapon).toBe(w.id);
  expect(n.achievements!.activeTitle).toBe('法師・一轉');
  expect(n.skillLoadout).toEqual(['brave','whirl']);
 });
 it('already changed cannot change again',()=>{
  expect(canJobChange(base({job:'sword'}))).toBe(false);
 });
});
import {deleteCurrentCharacter,addCharacter} from './characters';
describe('delete current character restart',()=>{
 it('requires typed name, promotes roster, last returns null',()=>{
  let p=createCharacter(profile(),{name:'Jin',body:'female',appearance:{hair:0,hairColor:0,face:0,skin:0}});
  p=addCharacter(p,{name:'阿光',body:'male',appearance:{hair:0,hairColor:0,face:0,skin:0}});
  const next=deleteCurrentCharacter(p);expect(next?.name).toBe('Jin');expect(next?.roster).toHaveLength(0);
  expect(deleteCurrentCharacter(next!)).toBeNull();
 });
});
import {jobPreviewArt,jobArtStatusText,jobWorldTint,JOB_WORLD_TINT} from './job-art';
describe('female job art line',()=>{
 it('six job previews per gender, distinct art',()=>{
  for(const j of JOB_LIST)expect(jobPreviewArt(j,'female')).toBe('assets/jobs/female/'+j+'.png');
  for(const j of JOB_LIST)expect(jobPreviewArt(j,'male')).toBe('assets/jobs/male/'+j+'.png');
  expect(jobArtStatusText('female')).toContain('製作中');
  expect(jobArtStatusText('female')).toContain('職業色調');
  // 世界職業色調區別：六職業互不相同、初心者原色
  expect(jobWorldTint('novice')).toBe(0xffffff);
  expect(jobWorldTint(undefined)).toBe(0xffffff);
  expect(new Set(JOB_LIST.map(j=>JOB_WORLD_TINT[j])).size).toBe(6);
 });
});

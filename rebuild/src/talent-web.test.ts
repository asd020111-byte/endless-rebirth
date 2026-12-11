import {describe,it,expect} from 'vitest';
import {profile,enter,type Profile} from './domain';
import {TALENT_NODES,TALENT_EDGES,allocateTalent,canAllocate,availableTalentPoints,totalTalentPoints,resetTalentWeb,talentCores,talentFx,migrateTalentWeb,validateTalentWeb} from './talent-web';
import {step,freshBattle} from './combat';
const rich=():Profile=>({...profile(),job:'sword' as const,character:{level:54,xp:0},skill:{level:20,xp:0},records:{clears:{'forest:normal':1,'mist:normal':1},bossKills:20},achievements:{unlocked:{a:1,b:2,c:3}} as never});
describe('talent web',()=>{
 it('133 nodes, 18 cores, bridges and rings',()=>{
  expect(TALENT_NODES.length).toBe(133);
  expect(TALENT_NODES.filter(n=>n.tier==='core').length).toBe(18);
  expect(TALENT_NODES.filter(n=>n.tier==='bridge').length).toBe(12);
  expect(TALENT_EDGES.length).toBeGreaterThan(200);
 });
 it('points from milestones, separate from stat points',()=>{
  const p=rich();expect(totalTalentPoints(p)).toBe(4+18+4+4+4+1);
  expect(availableTalentPoints(profile())).toBe(0);
 });
 it('allocate along path to core, costs 1/2/3, reset refunds',()=>{
  let p=rich();
  for(const id of['center','c0','start-sword','sword-0-0','sword-0-1','sword-0-2','sword-0-3','sword-0-4','sword-0-core'])p=allocateTalent(p,id);
  expect(talentCores(p).has('split')).toBe(true);
  expect(talentFx(p).power).toBeGreaterThan(0); // 路徑節點強化相關技能
  const spent=totalTalentPoints(p)-availableTalentPoints(p);expect(spent).toBe(1+0+1+1+2+1+1+3);
  p=resetTalentWeb(p);expect(availableTalentPoints(p)).toBe(totalTalentPoints(p));
 });
 it('cannot allocate disconnected node; cross-job via bridge',()=>{
  const p=rich();expect(canAllocate(p,'mage-0-core')).toBe(false);
  let q=allocateTalent(p,'center');q=allocateTalent(q,'c0');q=allocateTalent(q,'start-sword');
  expect(canAllocate(q,'start-mage')).toBe(true); // 起始環相連
 });
 it('old ranks refund to bonus, progress kept',()=>{
  const p={...rich(),growth:{points:5,ranks:{'戰魂0':3,'元素1':2},pet:0,book:{0:{xp:0,path:0,talents:{}}}}};
  const m=migrateTalentWeb(p);expect(m.talentWeb?.bonus).toBe(5);expect(m.growth?.ranks).toEqual({});
  expect(m.character.level).toBe(54);validateTalentWeb(m);
  expect(()=>validateTalentWeb({...p,talentWeb:{nodes:['nope']}})).toThrow();
 });
 it('core fission works in combat (split hits extra enemies)',()=>{
  let p=rich();p={...p,talentWeb:{nodes:['center','c0','start-sword','sword-0-0','sword-0-1','sword-0-2','sword-0-3','sword-0-4','sword-0-core']}};
  p=enter(p,'talent-run');p={...p,run:{...p.run!,dungeon:'forest'}};
  const b=freshBattle();b.elf={planned:false,spawnAt:9999,state:'waiting',countdown:30};
  b.enemies=[{x:430,y:300,hp:500,maxHp:500,type:0,cd:0},{x:450,y:320,hp:500,maxHp:500,type:0,cd:0},{x:410,y:280,hp:500,maxHp:500,type:0,cd:0}];
  const r=step(p,b,.016,{x:0,y:0},false);
  expect(r.battle.enemies.filter(e=>e.hp<500).length).toBeGreaterThanOrEqual(2);
 });
 it('undying core saves from death once',()=>{
  let p:Profile={...rich(),job:'guardian',talentWeb:{nodes:['guardian-0-core']}};
  p=enter(p,'undying-run');p={...p,run:{...p.run!,hp:1,dungeon:'forest'}};
  const b=freshBattle();b.elf={planned:false,spawnAt:9999,state:'waiting',countdown:30};b.time=1;
  b.enemies=[{x:405,y:300,hp:500,maxHp:500,type:0,cd:0}];
  let cur={profile:p,battle:b};
  for(let i=0;i<30&&!cur.battle.talent?.undying;i++)cur=step(cur.profile,cur.battle,.05,{x:0,y:0},false);
  expect(cur.profile.run?.phase).toBe('active');expect(cur.profile.run?.hp).toBe(1);
 });
});

import {describe,it,expect} from 'vitest';
import {profile,enter,finish} from './domain';
import {freshBattle} from './combat';
import {grant} from './equipment';
import {regionalReward} from './forge';
import {harvest} from './supplies';
import {grantElfKingdomRewards} from './timed';
import {settlement} from './settlement';

const battle=(over:Record<string,unknown>={})=>({...freshBattle(),kills:99,time:104,region:0,loot:{opened:1,offers:[],banished:[],rerolls:2,owned:{damage:3,heal:1}},...over});

describe('settlement carry-out list',()=>{
 it('lists only this run equipment that entered the backpack, plus tracked materials',()=>{
  let p=enter(profile(),'run-1');
  p=grant(p,regionalReward('old-drop-1',0,0,1)); // 舊局裝備，不能冒充本局掉落
  p=grant(p,regionalReward('run-1-drop-50',0,0,1));
  p=grant(p,regionalReward('run-1-elf-reward',0,1,2));
  p=harvest(p,0,0);p=harvest(p,0,0);p=harvest(p,0,0,true);
  p=finish({...p,run:{...p.run!,gold:75,characterXp:40,skillXp:12,progress:{level:14,xp:0}}},'exit');
  const s=settlement(p,battle())!;
  expect(s.equipment.map(e=>e.name)).toEqual(['翠木長劍','林語兜帽']);
  expect(s.equipment.map(e=>e.source)).toEqual(['副本掉落','精靈國度獎勵']);
  expect(s.materials).toEqual([['星界印記',3],['翠凝膠',2]]);
  expect(s.pendingClearReward).toBeNull();
  expect(s.clearGold).toBe(0);
  expect(s.dungeonGold).toBe(75);
  expect(s.runLoot).toEqual([['傷害靈藥',3],['恢復藥水',1]]);
  expect(s.runLevel).toBe(14);
 });
 it('previews the clear reward granted at settle time',()=>{
  let p=finish(enter(profile(),'run-2'),'clear');
  const s=settlement(p,battle())!;
  expect(s.equipment).toEqual([]);
  expect(s.pendingClearReward).toEqual({name:'T1 森王之心',slot:'項鍊',quality:'史詩',backpackFull:false});
  expect(s.clearGold).toBe(60);
  // 已發放後改列入帶出裝備、不再預覽（不重複顯示）
  p=grant(p,regionalReward('run-2-reward',0));
  const s2=settlement(p,battle())!;
  expect(s2.pendingClearReward).toBeNull();
  expect(s2.equipment.map(e=>[e.name,e.source])).toEqual([['森王之心','通關獎勵']]);
 });
 it('old run without tracking reports materials as untracked, not empty',()=>{
  const base=enter(profile(),'run-3');
  const run={...base.run!};delete run.carryMaterials;delete run.carryGold;
  const p=finish({...base,run},'dead');
  const s=settlement(p,battle())!;
  expect(s.materials).toBeNull();
  expect(s.carryGold).toBeNull();
  expect(s.equipment).toEqual([]);
 });
 it('tracks elf kingdom gold, powder and outfit as carry-out',()=>{
  let p=enter(profile(),'run-4');
  p=grantElfKingdomRewards(p,0,()=>0);
  p=grant(p,regionalReward('run-4-elf-king-heart',0,3,4));/* 精靈王只掉一件 */
  p=finish(p,'exit');
  const s=settlement(p,battle())!;
  expect(s.carryGold).toBe(50);
  expect(s.materials).toEqual([['精靈粉末',3]]);
  expect(s.outfit).toBe('精靈之森');
  expect(s.equipment.map(e=>e.source)).toEqual(['精靈國度獎勵']);
 });
 it('returns null when not finished',()=>{
  expect(settlement(enter(profile(),'run-5'),battle())).toBeNull();
  expect(settlement(profile(),battle())).toBeNull();
 });
});

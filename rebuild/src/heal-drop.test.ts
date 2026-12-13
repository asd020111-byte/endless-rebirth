import {describe,it,expect,vi} from 'vitest';
import {profile,enter} from './domain';
import {freshBattle,step} from './combat';
import {BALANCE} from './balance';
import {monsterDropText,HEAL_DROP_TEXT} from './drop-info';

describe('heal drop from small monsters',()=>{
 it('balance: 20% chance, heals 20% max HP',()=>{
  expect(BALANCE.healDrop.chance).toBe(0.2);
  expect(BALANCE.healDrop.healFrac).toBe(0.2);
  expect(HEAL_DROP_TEXT).toContain('20%');
  expect(monsterDropText(0,0)).toContain('補血道具 20%');
 });
 it('small monster drops heal item; elite and boss do not',()=>{
  const spy=vi.spyOn(Math,'random').mockReturnValue(0.1);
  try{
   const p=enter(profile(),'h1');const b=freshBattle();b.spawn=99;b.enemies=[{x:520,y:300,hp:0,type:0,cd:0}];
   expect(step(p,b,.05,{x:0,y:0},false).battle.healDrops).toHaveLength(1);
   const b2=freshBattle();b2.spawn=99;b2.enemies=[{x:520,y:300,hp:0,type:0,elite:true,cd:0}];
   expect(step(p,b2,.05,{x:0,y:0},false).battle.healDrops??[]).toHaveLength(0);
   const b3=freshBattle();b3.spawn=99;b3.enemies=[{x:520,y:300,hp:0,maxHp:100,type:0,boss:true,cd:0}];
   expect(step(p,b3,.05,{x:0,y:0},false).battle.healDrops??[]).toHaveLength(0);
  }finally{spy.mockRestore();}
  const spy2=vi.spyOn(Math,'random').mockReturnValue(0.99);
  try{
   const p=enter(profile(),'h2');const b=freshBattle();b.spawn=99;b.enemies=[{x:520,y:300,hp:0,type:0,cd:0}];
   expect(step(p,b,.05,{x:0,y:0},false).battle.healDrops??[]).toHaveLength(0);
  }finally{spy2.mockRestore();}
 });
 it('pickup heals 20% max HP, full HP leaves it on ground',()=>{
  let p=enter(profile(),'h3');p={...p,run:{...p.run!,hp:50,maxHp:105}};
  const b=freshBattle();b.spawn=99;b.healDrops=[{x:b.player.x,y:b.player.y}];
  const n=step(p,b,.05,{x:0,y:0},false);
  expect(n.profile.run?.hp).toBe(71); // 50 + round(105*20%)=21
  expect(n.battle.healDrops).toHaveLength(0);
  expect(n.events).toContain('healPickup');
  let full=enter(profile(),'h4');full={...full,run:{...full.run!,hp:105,maxHp:105}};
  const b2=freshBattle();b2.spawn=99;b2.healDrops=[{x:b2.player.x,y:b2.player.y}];
  const n2=step(full,b2,.05,{x:0,y:0},false);
  expect(n2.profile.run?.hp).toBe(105);
  expect(n2.battle.healDrops).toHaveLength(1);
 });
});

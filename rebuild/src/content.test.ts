import {describe,it,expect} from 'vitest';
import {profile,enter,finish,settle} from './domain';
import {dungeon,enterRun} from './town';
import {difficulties,difficultyUnlocked,rollAffix,spawnType,spawnTypeForDungeon,dungeonMonsterPools,monsterTypes,ELITE_CHANCE} from './content';
describe('stage B content tables',()=>{
 it('locks difficulties until the previous tier is cleared',()=>{
  const p=profile();
  expect(difficultyUnlocked(p,'forest','normal')).toBe(true);
  expect(difficultyUnlocked(p,'forest','hard')).toBe(false);
  expect(()=>dungeon(p,'forest','hard')).toThrow();
  const cleared={...p,records:{clears:{'forest:normal':1}}};
  expect(difficultyUnlocked(cleared,'forest','hard')).toBe(true);
  expect(difficultyUnlocked(cleared,'forest','abyss')).toBe(false);
  expect(dungeon(cleared,'forest','hard').monsters).toEqual([0,1,2,3,4]);
  const deep={...p,records:{clears:{'forest:normal':1,'forest:hard':1}}};
  expect(difficultyUnlocked(deep,'forest','abyss')).toBe(true);
 });
 it('adds two new dungeons with their own gates',()=>{
  expect(dungeon({...profile(),character:{level:5,xp:0}},'mist').monsters).toEqual([0,1,2,5,6]);
  expect(()=>dungeon(profile(),'mist')).toThrow();
  expect(()=>dungeon(profile(),'ember')).toThrow();
  expect(dungeon({...profile(),character:{level:15,xp:0}},'ember').monsters).toEqual([1,3,4,5,6]);
  expect(difficulties.abyss.hpMul).toBe(2.4);
 });
 it('gives every dungeon five different monster types',()=>{
  const pools=Object.values(dungeonMonsterPools);
  expect(pools).toHaveLength(5);
  for(const pool of pools){expect(pool).toHaveLength(5);expect(new Set(pool).size).toBe(5);}
  expect(new Set(pools.map(p=>p.join(','))).size).toBe(5);
  expect(spawnTypeForDungeon(()=>0,'forest',0)).toBe(0);
  expect(spawnTypeForDungeon(()=>0.99,'abyss',2)).toBe(6);
  expect(spawnTypeForDungeon(()=>0.99,undefined,2)).toBe(6);
 });
 it('rolls affixes deterministically',()=>{
  expect(rollAffix(()=>0.1,'normal')).toBe(null);
  expect(rollAffix(()=>0.9,'normal')).toBe('timed');
  expect(rollAffix(()=>0,'hard')).toBe('swift');
  expect(rollAffix(()=>0.99,'abyss')).toBe('timed');
 });
 it('spawns new monster types by region',()=>{
  expect(monsterTypes).toHaveLength(7);
  expect(monsterTypes[3].behavior).toBe('ranged');
  expect(monsterTypes[4].behavior).toBe('charger');
  expect(monsterTypes[5].behavior).toBe('summoner');
  expect(monsterTypes[6].behavior).toBe('splitter');
  expect(spawnType(()=>0.99,0)).toBe(3);
  expect(spawnType(()=>0.99,2)).toBe(6);
  expect(ELITE_CHANCE).toBe(0.07);
 });
 it('records clears and scales clear gold by difficulty',()=>{
  const base={...profile(),records:{clears:{'forest:normal':1}}};
  const hard=settle(finish(enterRun(base,'r1','forest','hard',null),'clear'));
  expect(hard.records?.clears?.['forest:hard']).toBe(1);
  expect(hard.gold).toBe(90);
  const timed=settle(finish(enterRun(profile(),'r2','forest','normal','timed'),'clear'));
  expect(timed.records?.clears?.['forest:normal']).toBe(1);
  expect(timed.gold).toBe(120);
  const normal=settle(finish(enterRun(profile(),'r3','forest','normal',null),'clear'));
  expect(normal.gold).toBe(60);
 });
 it('old saves without records load as uncleared',()=>{
  expect(profile().records).toBeUndefined();
  expect(difficultyUnlocked(profile(),'forest','hard')).toBe(false);
 });
 it('enterRun records dungeon, difficulty and affix on the run',()=>{
  const p=enterRun(profile(),'r','forest','normal','rich');
  expect(p.run?.dungeon).toBe('forest');
  expect(p.run?.difficulty).toBe('normal');
  expect(p.run?.affix).toBe('rich');
  expect(()=>enterRun(profile(),'r','forest','hard',null)).toThrow();
 });
});
import {bossNameFor,dungeonBossNames} from './content';
describe('dungeon boss identity',()=>{
 it('each stage has its own boss name',()=>{
  expect(bossNameFor('forest')).toBe('森王');
  expect(bossNameFor('mist')).toBe('霧沼女王');
  expect(bossNameFor('ruins')).toBe('遺跡守衛');
  expect(bossNameFor('ember')).toBe('餘燼魔像');
  expect(bossNameFor('abyss')).toBe('星界守衛');
  expect(new Set(Object.values(dungeonBossNames)).size).toBe(5);
 });
});

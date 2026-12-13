import {describe,it,expect} from 'vitest';
import {stageMonsterProfiles,stageMonsters,waveTargetFor,pickStageMonster,elfKingNameFor,elfKingdomTierHp,ELF_KING_NAMES,KINGDOM_MINI_ATTACKS} from './content';
import {cardIdFor,cardName,cardSource} from './cards';
import {monsterDropText,dungeonDropLines} from './drop-info';

describe('每關專屬小怪與波次要求',()=>{
 it('五關各 5 種、名稱全不重複、權重合計 100',()=>{
  const names=new Set<string>();
  for(const id of ['forest','mist','ruins','ember','abyss']){
   const list=stageMonsters(id);
   expect(list).toHaveLength(5);
   expect(list.reduce((a,m)=>a+m.weight,0)).toBe(100);
   for(const m of list){expect(names.has(m.name)).toBe(false);names.add(m.name);}
  }
  expect(names.size).toBe(25);
 });
 it('波次擊殺要求各關不同 240/280/320/360/400',()=>{
  expect(['forest','mist','ruins','ember','abyss'].map(waveTargetFor)).toEqual([240,280,320,360,400]);
 });
 it('依權重抽選專屬怪物',()=>{
  expect(pickStageMonster(()=>0,'forest').monster.name).toBe('苔蘚史萊姆');
  expect(pickStageMonster(()=>0.99,'abyss').monster.name).toBe('虛空分裂體');
  expect(Object.keys(stageMonsterProfiles)).toHaveLength(5);
 });
 it('掉落對應各怪物：卡片/材料/裝備傾向',()=>{
  const v=stageMonsters('ember')[2]; // 餘燼野豬
  const id=cardIdFor({type:v.type,variant:2},'ember');
  expect(id).toBe('m4-ember-normal');
  expect(cardName(id)).toBe('餘燼野豬卡片');
  expect(cardSource(id)).toContain('餘燼野豬');
  const text=monsterDropText(v.type,1,v,'ember');
  expect(text).toContain('餘燼野豬');
  expect(text).toContain('餘燼野豬卡片');
  expect(text).toContain('裝備傾向');
  const lines=dungeonDropLines({id:'mist',region:0,monsters:[0,1,2,5,6],tier:2}).join('\n');
  expect(lines).toContain('波次擊殺要求 280');
  expect(lines).toContain('沼澤史萊姆');
  expect(lines).toContain('雙頭沼獸');
 });
 it('舊卡 id 仍可讀（存檔相容）',()=>{
  expect(cardName('m0-normal')).toBe('史萊姆卡片');
  expect(cardIdFor({type:0})).toBe('m0-normal');
 });
});
import {profile,enter} from './domain';
import {freshBattle,step,type Battle} from './combat';
describe('磁鐵掉落與全場吸附',()=>{
 it('拾取磁鐵吸附經驗/卡片/補血/寶箱到腳下並收取',()=>{
  let p=enter(profile(),'mag1');p={...p,run:{...p.run!,hp:50}};
  let b:Battle={...freshBattle(),dungeonId:'forest',spawn:99,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},
   magnetDrops:[{x:410,y:300}],drops:[{x:1500,y:1200,xp:5,gold:7}],cardDrops:[{id:'m0-forest-normal',x:1600,y:1300}],
   healDrops:[{x:1700,y:1400}],chests:[{x:1800,y:1500}],enemies:[]};
  const n=step(p,b,.05,{x:0,y:0},false);p=n.profile;b=n.battle;
  expect(n.events).toContain('magnetPickup');
  expect(b.magnetDrops).toHaveLength(0);
  expect(b.drops).toHaveLength(0); // 經驗金幣已收取
  expect(p.run!.carryCards?.['m0-forest-normal']).toBe(1);
  expect(b.chests[0].x).toBeCloseTo(b.player.x,0); // 寶箱吸到腳下
 });
 it('elf king name differs per stage and kingdom strength scales T1-T5',()=>{
  expect(new Set(Object.values(ELF_KING_NAMES)).size).toBe(5);
  expect(elfKingNameFor('forest')).toBe('翠語精靈王');
  expect(elfKingNameFor('abyss')).toBe('星界精靈王');
  expect(elfKingdomTierHp(1)).toBe(1);expect(elfKingdomTierHp(5)).toBeGreaterThan(elfKingdomTierHp(3));
 });
 it('kingdom 20 minis have distinct attacks',()=>{
  expect(KINGDOM_MINI_ATTACKS).toHaveLength(20);
  expect(new Set(KINGDOM_MINI_ATTACKS.map(a=>a.name)).size).toBe(20);
 });
});

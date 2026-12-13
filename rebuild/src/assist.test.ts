import {describe,it,expect} from 'vitest';
import {profile} from './domain';
import {assistOf,withAssist,pickAutoSkill,pickAutoLoot,autoSellRunItems,autoIdleUnlocked,effectiveAutoIdle} from './assist';
import {bulkRemove,makeItem,equip,lockItem} from './equipment';
import {step,freshBattle} from './combat';

describe('assist settings',()=>{
 it('defaults for old saves',()=>{
  const a=assistOf(profile());
  expect(a.autoSkill).toBe(true);expect(a.autoSell).toBe(false);
 });
 it('focus beats priority, banish skipped',()=>{
  let p=withAssist(profile(),{skillPriority:['power','haste'],focusSkills:['burst'],banishSkills:['power']});
  expect(pickAutoSkill(p,['power','haste','burst'])).toBe('burst');
  p=withAssist(p,{focusSkills:[]});
  expect(pickAutoSkill(p,['power','haste'])).toBe('haste');
  expect(pickAutoLoot(withAssist(profile(),{banishLoot:['fortune'],lootPriority:['fortune','damage']}),['fortune','damage'])).toBe('damage');
 });
 it('auto skill actually chooses in combat step',()=>{
  let p=profile();p.character.level=10;
  p={...p,run:{id:'r1',phase:'active',progress:{level:3,xp:0},gold:0,hp:100,maxHp:100,skillXp:0,characterXp:0,chosen:0,skills:{}}};
  p=withAssist(p,{focusSkills:['vitality']});
  // choices are random 3 of pool; run until vitality offered or chosen increases
  let chosen=false;
  for(let i=0;i<40&&!chosen;i++){
   const n=step(p,freshBattle(),1/60,{x:0,y:0},true);
   if((n.profile.run?.chosen??0)>0){chosen=true;
    if(n.profile.run?.skills?.vitality)expect(n.profile.run.skills.vitality).toBe(1);}
  }
  expect(chosen).toBe(true);
 });
 it('idle and pick are independent switches with old-save migration',()=>{
  const mk=(patch:object)=>{let p=profile();p.character.level=10;
   p={...p,run:{id:'r2',phase:'active' as const,progress:{level:3,xp:0},gold:0,hp:100,maxHp:100,skillXp:0,characterXp:0,chosen:0,skills:{}}};
   return withAssist(p,patch);};
  // 只開自動掛機、關自動選：三選一停下等手選（chosen 不增加）
  const idleOnly=mk({autoIdle:true,autoPick:false});
  expect(step(idleOnly,freshBattle(),1/60,{x:0,y:0},true).profile.run?.chosen).toBe(0);
  // 只開自動選、關自動掛機：手動移動（auto=false）但三選一自動選
  const pickOnly=mk({autoIdle:false,autoPick:true});
  expect(step(pickOnly,freshBattle(),1/60,{x:0,y:0},false).profile.run?.chosen).toBeGreaterThan(0);
  // 舊存檔無雙開關欄位：autoIdle 沿用 autoMove、autoPick 沿用 autoSkill/autoChest
  const old=profile();old.assist={...assistOf(old),autoMove:false,autoSkill:false,autoChest:false};
  delete old.assist.autoIdle;delete old.assist.autoPick;
  expect(assistOf(old).autoIdle).toBe(false);expect(assistOf(old).autoPick).toBe(false);
 });
 it('auto idle is locked per dungeon until that dungeon is cleared',()=>{
  // 未通關：偏好開啟也不生效；自動選獨立不受鎖
  let p=withAssist(profile(),{autoIdle:true,autoPick:true});
  expect(autoIdleUnlocked(p,'forest')).toBe(false);
  expect(effectiveAutoIdle(p,'forest')).toBe(false);
  expect(assistOf(p).autoPick).toBe(true);
  // 通關該關任一難度後解鎖該關；其他關仍鎖定
  p={...p,records:{clears:{'forest:normal':1}}};
  expect(autoIdleUnlocked(p,'forest')).toBe(true);
  expect(effectiveAutoIdle(p,'forest')).toBe(true);
  expect(effectiveAutoIdle(p,'mist')).toBe(false);
  // 解鎖後仍尊重偏好開關關閉
  expect(effectiveAutoIdle(withAssist(p,{autoIdle:false}),'forest')).toBe(false);
  // 舊存檔已通關記錄保留解鎖（records 直接沿用，無新欄位）
  const old={...profile(),records:{clears:{'mist:hard':2,'abyss:normal':1}}};
  expect(effectiveAutoIdle(old,'mist')).toBe(true);
  expect(effectiveAutoIdle(old,'abyss')).toBe(true);
  expect(effectiveAutoIdle(old,'ruins')).toBe(false);
  // 無關卡上下文不生效
  expect(effectiveAutoIdle(p,undefined)).toBe(false);
 });
 it('bulk sell protects locked and equipped',()=>{
  let p=profile();
  const a=makeItem('a','weapon',0),b=makeItem('b','helmet',0),c=makeItem('c','boots',0);
  p={...p,inventory:{items:[a,b,c],equipped:{},materials:0,locked:[]}};
  p=equip(p,'a');p=lockItem(p,'b');
  const r=bulkRemove(p,['a','b','c'],'sell');
  expect(r.count).toBe(1);expect(r.gold).toBe(3);
  expect(r.profile.inventory!.items.map(x=>x.id).sort()).toEqual(['a','b']);
 });
 it('auto sell only run items under quality cap',()=>{
  let p=profile();
  const items=[makeItem('run1-drop-1','weapon',0),makeItem('run1-drop-2','helmet',.9),makeItem('old','boots',0)];
  p={...p,inventory:{items,equipped:{},materials:0,locked:[]}};
  p=withAssist(p,{autoSell:true,sellMaxQuality:0,keepQuality:3});
  const r=autoSellRunItems(p,'run1');
  expect(r.sold).toBe(1);
  expect(r.profile.inventory!.items).toHaveLength(2);
 });
});

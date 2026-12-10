import {type Profile,enter} from './domain';
import {BALANCE} from './balance';
import {grant,makeItem} from './equipment';
import {difficultyUnlocked,type AffixId,type Difficulty} from './content';
// 階段 B：5 個副本（新增迷霧沼澤 Lv.5、餘燼火山 Lv.15），region 沿用
// 區域獎勵結構（0 森林／沼澤、1 遺跡／火山、2 深淵）。
export const dungeons=[
 {id:'forest',name:'翠語森林',level:1,kills:30,region:0},
 {id:'mist',name:'迷霧沼澤',level:5,kills:35,region:0},
 {id:'ruins',name:'失落遺跡',level:10,kills:45,region:1},
 {id:'ember',name:'餘燼火山',level:15,kills:50,region:1},
 {id:'abyss',name:'星界深淵',level:20,kills:60,region:2},
] as const;
export type DungeonDef=typeof dungeons[number];
export function dungeon(p:Profile,id:string,difficulty:Difficulty='normal'){const d=dungeons.find(x=>x.id===id);if(p.run||!d||p.character.level<d.level)throw Error('副本未開放');if(!difficultyUnlocked(p,id,difficulty))throw Error('難度未開放：請先通關前一階');return d;}
// 帶副本／難度／詞綴資訊進入副本；run.id 仍為唯一識別（防重複結算）。
export function enterRun(p:Profile,id:string,dungeonId:string,difficulty:Difficulty,affix:AffixId|null):Profile{const d=dungeon(p,dungeonId,difficulty);const n=enter(p,id);return {...n,run:{...n.run!,dungeon:d.id,difficulty,affix}};}
export function buy(p:Profile,id:string):Profile{if(p.run||p.gold<BALANCE.weapon.buyPrice)throw Error('金幣不足或副本中');return grant({...p,gold:p.gold-BALANCE.weapon.buyPrice},makeItem(id,'weapon',0));}
export function claimQuest(p:Profile):Profile{if(p.run||p.settled.length<1||p.questClaimed)throw Error('任務尚未完成或已領取');return {...p,questClaimed:true,gold:p.gold+BALANCE.quest.oneTimeReward};}

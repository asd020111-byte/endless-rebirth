import {type Profile} from './domain';
import {grant,makeItem} from './equipment';
export const dungeons=[{id:'forest',name:'翠語森林',level:1,kills:30},{id:'ruins',name:'失落遺跡',level:10,kills:45},{id:'abyss',name:'星界深淵',level:20,kills:60}] as const;
export function dungeon(p:Profile,id:string){const d=dungeons.find(x=>x.id===id);if(p.run||!d||p.character.level<d.level)throw Error('副本未開放');return d;}
export function buy(p:Profile,id:string):Profile{if(p.run||p.gold<10)throw Error('金幣不足或副本中');return grant({...p,gold:p.gold-10},makeItem(id,'weapon',0));}
export function claimQuest(p:Profile):Profile{if(p.run||p.settled.length<1||p.questClaimed)throw Error('任務尚未完成或已領取');return {...p,questClaimed:true,gold:p.gold+10};}

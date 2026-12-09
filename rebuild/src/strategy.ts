import type {Profile} from './domain';
import type {Loot} from './loot';
import type {SkillId} from './skills';
export const lootPriority:Loot[]=['fortune','damage','haste','guard','vitality','heal'];
export const skillPriority:SkillId[]=['strike','power','haste','guard','burst'];
export function preferred<T extends string>(options:readonly T[],priority:readonly T[]):T{if(!options.length)throw Error('No options');return priority.find(x=>options.includes(x))??options[0];}
export function autoLoot(p:Profile,options:Loot[]){return p.run&&p.run.hp<p.run.maxHp*.4&&options.includes('heal')?'heal':preferred(options,lootPriority);}

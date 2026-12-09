import type {Profile,Stats} from './domain';
export const slots=['weapon','helmet','armor','gloves','boots','accessory'] as const;
export type Slot=typeof slots[number];
export const qualities=['normal','fine','rare','epic','legendary'] as const;
export type Item={legacyData?:Record<string,unknown>;id:string;slot:Slot;quality:typeof qualities[number];affixes:Partial<Stats>;upgrade:number;refine:number;enchant:Partial<Stats>;asset:string};
export type Inventory={powder?:number;items:Item[];equipped:Partial<Record<Slot,string>>;materials:number};
export const emptyInventory=():Inventory=>({items:[],equipped:{},materials:0});
const inv=(p:Profile)=>p.inventory??emptyInventory();
function town(p:Profile){if(p.run)throw Error('Town only');}
export function grant(p:Profile,item:Item):Profile{const i=inv(p);if(i.items.some(x=>x.id===item.id))throw Error('Duplicate item');return {...p,inventory:{...i,items:[...i.items,item]}};}
export function makeItem(id:string,slot:Slot,roll:number):Item{if(!id||!slots.includes(slot)||!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Invalid item');const q=Math.min(4,Math.floor(roll*5));return {id,slot,quality:qualities[q],affixes:{[slot==='weapon'?'str':'vit']:q+1},upgrade:0,refine:0,enchant:{},asset:'equipment/'+slot+'/'+qualities[q]};}
export function equip(p:Profile,id:string):Profile{town(p);const i=inv(p),item=i.items.find(x=>x.id===id);if(!item)throw Error('Unknown item');return {...p,inventory:{...i,equipped:{...i.equipped,[item.slot]:id}}};}
export function unequip(p:Profile,slot:Slot):Profile{town(p);const i=inv(p),equipped={...i.equipped};delete equipped[slot];return {...p,inventory:{...i,equipped}};}
export function remove(p:Profile,id:string,mode:'sell'|'salvage'):Profile{town(p);const i=inv(p);if(Object.values(i.equipped).includes(id)||!i.items.some(x=>x.id===id))throw Error('Cannot remove');return {...p,gold:p.gold+(mode==='sell'?5:0),inventory:{...i,items:i.items.filter(x=>x.id!==id),materials:i.materials+(mode==='salvage'?1:0),powder:(i.powder??0)+(mode==='salvage'?Math.max(1,Number(i.items.find(x=>x.id===id)?.legacyData?.tier??0)+1):0)}};}
export function improve(p:Profile,id:string,mode:'upgrade'|'refine'|'enchant'):Profile{town(p);const i=inv(p),item=i.items.find(x=>x.id===id);if(!item||p.gold<10||(mode!=='upgrade'&&i.materials<1))throw Error('Cannot improve');const next={...item};if(mode==='enchant')next.enchant={...item.enchant,str:(item.enchant.str??0)+1};else next[mode]++;return {...p,gold:p.gold-10,inventory:{...i,materials:i.materials-(mode==='upgrade'?0:1),items:i.items.map(x=>x.id===id?next:x)}};}
export function allocate(p:Profile,key:keyof Stats):Profile{town(p);if(!Object.hasOwn(p.stats,key))throw Error('Invalid stat');const spent=Object.values(p.stats).reduce((a,b)=>a+b-1,0);if(spent>=p.character.level-1)throw Error('No points');return {...p,stats:{...p.stats,[key]:p.stats[key]+1}};}
export function effective(p:Profile):Stats{const out={...p.stats},i=inv(p);for(const id of Object.values(i.equipped)){const item=i.items.find(x=>x.id===id);if(!item)continue;for(const key of Object.keys(out) as (keyof Stats)[])out[key]+=(item.affixes[key]??0)+(item.enchant[key]??0);out[item.slot==='weapon'?'str':'vit']+=item.upgrade+item.refine;}return out;}
export function appearance(p:Profile){const i=inv(p);return slots.flatMap(slot=>{const item=i.items.find(x=>x.id===i.equipped[slot]);return item?[{slot,asset:item.asset}]:[];});}

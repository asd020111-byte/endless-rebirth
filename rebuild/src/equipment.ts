import type {Profile,Stats} from './domain';
import {talentFx} from './talent-web';
import type {Layer} from './art';
import {BALANCE} from './balance';
import {cardBonus} from './cards';
import {rollQuality,qualityTier} from './quality';
// 階段 A：11 裝備欄。戒指類裝備的 slot 為 'ring'，穿戴時佔用 ring1／ring2。
export const slots=['weapon','offhand','helmet','armor','gloves','boots','cape','belt','necklace','ring1','ring2'] as const;
export type Slot=typeof slots[number];
export const itemSlots=[...slots,'ring'] as const;
export type ItemSlot=typeof itemSlots[number];
export const qualities=['normal','fine','rare','epic','legendary'] as const;
export type Item={seq?:number;legacyData?:Record<string,unknown>;id:string;slot:ItemSlot;quality:typeof qualities[number];affixes:Partial<Stats>;upgrade:number;refine:number;enchant:Partial<Stats>;asset:string};
export type Inventory={powder?:number;items:Item[];equipped:Partial<Record<Slot,string>>;materials:number;locked?:string[];nextSeq?:number};
export const BACKPACK_CAPACITY=60;
export const emptyInventory=():Inventory=>({items:[],equipped:{},materials:0});
const inv=(p:Profile)=>p.inventory??emptyInventory();
function town(p:Profile){if(p.run)throw Error('Town only');}
export function grant(p:Profile,item:Item):Profile{const i=inv(p);if(i.items.some(x=>x.id===item.id))throw Error('Duplicate item');if(i.items.length>=BACKPACK_CAPACITY)throw Error('Backpack full');const seq=i.nextSeq??i.items.length;return {...p,inventory:{...i,items:[...i.items,{...item,seq}],nextSeq:seq+1}};}
const primaryAffix:Record<ItemSlot,keyof Stats>={weapon:'str',offhand:'vit',helmet:'vit',armor:'vit',gloves:'dex',boots:'agi',cape:'luk',belt:'vit',necklace:'int',ring:'luk',ring1:'luk',ring2:'luk'};
export function makeItem(id:string,slot:ItemSlot,roll:number):Item{if(!id||!(itemSlots as readonly string[]).includes(slot)||!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Invalid item');const quality=rollQuality(()=>roll);const q=qualityTier(quality);return {id,slot,quality,affixes:{[primaryAffix[slot]]:[1,2,4,6,9][q]},upgrade:0,refine:0,enchant:{},asset:'equipment/'+slot+'/'+qualities[q]};}
export function equip(p:Profile,id:string):Profile{town(p);const i=inv(p),item=i.items.find(x=>x.id===id);if(!item)throw Error('Unknown item');let target:Slot;if(item.slot==='ring'){if(!i.equipped.ring1)target='ring1';else if(!i.equipped.ring2)target='ring2';else throw Error('Ring slots full');}else target=item.slot as Slot;return {...p,inventory:{...i,equipped:{...i.equipped,[target]:id}}};}
export function unequip(p:Profile,slot:Slot):Profile{town(p);const i=inv(p),equipped={...i.equipped};delete equipped[slot];return {...p,inventory:{...i,equipped}};}
export function isLocked(p:Profile,id:string){return (inv(p).locked??[]).includes(id);}
export function lockItem(p:Profile,id:string):Profile{town(p);const i=inv(p);if(!i.items.some(x=>x.id===id))throw Error('Unknown item');if((i.locked??[]).includes(id))return p;return {...p,inventory:{...i,locked:[...(i.locked??[]),id]}};}
export function unlockItem(p:Profile,id:string):Profile{town(p);const i=inv(p);return {...p,inventory:{...i,locked:(i.locked??[]).filter(x=>x!==id)}};}
// 批量販賣／分解：鎖定與穿戴中自動跳過（保護），回傳實際件數與所得。
export function bulkRemove(p:Profile,ids:string[],mode:'sell'|'salvage'):{profile:Profile;count:number;gold:number;powder:number}{
 let cur=p,count=0;const goldBefore=p.gold,powderBefore=p.inventory?.powder??0;
 for(const id of ids){
  if((cur.inventory?.locked??[]).includes(id))continue;
  if(Object.values(cur.inventory?.equipped??{}).includes(id))continue;
  if(!cur.inventory?.items.some(x=>x.id===id))continue;
  cur=remove(cur,id,mode);count++;
 }
 return {profile:cur,count,gold:cur.gold-goldBefore,powder:(cur.inventory?.powder??0)-powderBefore};
}
export const sellPriceFor=(item:Item)=>BALANCE.weapon.sellPrices[item.quality];
export function remove(p:Profile,id:string,mode:'sell'|'salvage'):Profile{town(p);const i=inv(p);if((i.locked??[]).includes(id))throw Error('Item locked');if(Object.values(i.equipped).includes(id)||!i.items.some(x=>x.id===id))throw Error('Cannot remove');return {...p,gold:p.gold+(mode==='sell'?sellPriceFor(i.items.find(x=>x.id===id)!):0),inventory:{...i,items:i.items.filter(x=>x.id!==id),materials:i.materials+(mode==='salvage'?BALANCE.weapon.salvageMaterials:0),powder:(i.powder??0)+(mode==='salvage'?Math.max(1,Number(i.items.find(x=>x.id===id)?.legacyData?.tier??0)+1):0)}};}
export function improve(p:Profile,id:string,mode:'upgrade'|'refine'|'enchant'):Profile{town(p);const i=inv(p),item=i.items.find(x=>x.id===id);if(!item||p.gold<BALANCE.improve.cost||(mode!=='upgrade'&&i.materials<1))throw Error('Cannot improve');const next={...item};if(mode==='enchant')next.enchant={...item.enchant,str:(item.enchant.str??0)+1};else next[mode]++;return {...p,gold:p.gold-BALANCE.improve.cost,inventory:{...i,materials:i.materials-(mode==='upgrade'?0:1),items:i.items.map(x=>x.id===id?next:x)}};}
export function allocate(p:Profile,key:keyof Stats):Profile{town(p);if(!Object.hasOwn(p.stats,key))throw Error('Invalid stat');const spent=Object.values(p.stats).reduce((a,b)=>a+b-1,0);if(spent>=p.character.level-1)throw Error('No points');return {...p,stats:{...p.stats,[key]:p.stats[key]+1}};}
// 退點：不低於基礎值 1，退回的點數回到剩餘素質點（由 spent 推算）。
export function deallocate(p:Profile,key:keyof Stats):Profile{town(p);if(!Object.hasOwn(p.stats,key))throw Error('Invalid stat');if(p.stats[key]<=1)throw Error('Base stat');return {...p,stats:{...p.stats,[key]:p.stats[key]-1}};}
export function effective(p:Profile):Stats{const out={...p.stats},i=inv(p);for(const id of Object.values(i.equipped)){const item=i.items.find(x=>x.id===id);if(!item)continue;for(const key of Object.keys(out) as (keyof Stats)[])out[key]+=(item.affixes[key]??0)+(item.enchant[key]??0);out[item.slot==='weapon'?'str':'vit']+=item.upgrade+item.refine;}for(const [k,v] of Object.entries(cardBonus(p)))out[k as keyof Stats]+=(v??0);out.vit+=talentFx(p).vit??0;return out;}
export const layerForSlot:Record<Slot,Layer>={weapon:'weapon',offhand:'offhand',helmet:'helmet',armor:'armor',gloves:'gloves',boots:'boots',cape:'cape',belt:'belt',necklace:'necklace',ring1:'ring',ring2:'ring'};
export function appearance(p:Profile){const i=inv(p);return slots.flatMap(slot=>{const item=i.items.find(x=>x.id===i.equipped[slot]);return item?[{slot,asset:item.asset,layer:layerForSlot[slot]}]:[];});}

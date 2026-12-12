import type {Profile,Stats} from './domain';
import {talentFx} from './talent-web';
import type {Layer} from './art';
import {BALANCE} from './balance';
import {cardBonus} from './cards';
import {rollQuality,qualityTier,QUALITY_MUL} from './quality';
import {rollSkillAffix,type SkillAffix} from './skill-affix';
// 階段 A：11 裝備欄。戒指類裝備的 slot 為 'ring'，穿戴時佔用 ring1／ring2。
export const slots=['weapon','offhand','helmet','armor','gloves','boots','cape','belt','necklace','ring1','ring2'] as const;
export type Slot=typeof slots[number];
export const itemSlots=[...slots,'ring'] as const;
export type ItemSlot=typeof itemSlots[number];
export const qualities=['normal','fine','rare','epic','legendary'] as const;
export type Item={seq?:number;legacyData?:Record<string,unknown>;id:string;slot:ItemSlot;quality:typeof qualities[number];affixes:Partial<Stats>;upgrade:number;refine:number;enchant:Partial<Stats>;asset:string;skillAffix?:SkillAffix;weaponKind?:string;equipTier?:number};
export type Inventory={powder?:number;items:Item[];equipped:Partial<Record<Slot,string>>;materials:number;locked?:string[];nextSeq?:number};
export const BACKPACK_CAPACITY=60;
export const emptyInventory=():Inventory=>({items:[],equipped:{},materials:0});
const inv=(p:Profile)=>p.inventory??emptyInventory();
function town(p:Profile){if(p.run)throw Error('Town only');}
export function grant(p:Profile,item:Item):Profile{const i=inv(p);if(i.items.some(x=>x.id===item.id))throw Error('Duplicate item');if(i.items.length>=BACKPACK_CAPACITY)throw Error('Backpack full');const seq=i.nextSeq??i.items.length;return {...p,inventory:{...i,items:[...i.items,{...item,seq}],nextSeq:seq+1}};}
const primaryAffix:Record<ItemSlot,keyof Stats>={weapon:'str',offhand:'vit',helmet:'vit',armor:'vit',gloves:'dex',boots:'agi',cape:'luk',belt:'vit',necklace:'int',ring:'luk',ring1:'luk',ring2:'luk'};
// 裝備詞條數依品質（2026-12-12）：一般1/優良2/稀有3/史詩4/傳說5，
// 傳說第 5 詞條為職業限定技能強化。舊裝備既有詞條保留，新掉落依新規則。
export const AFFIX_COUNT=[1,2,3,4,5];
// 裝備階級依關卡（2026-12-12）：第一關 T1、第二關 T2、遺跡 T3、火山 T4、深淵 T5，
// 基礎強度（詞綴值）依 T 階遞增；舊裝備無 equipTier 標 T1 相容。
export const DUNGEON_EQUIP_TIER:Record<string,number>={forest:1,mist:2,ruins:3,ember:4,abyss:5};
export const EQUIP_TIER_MUL=[1,1.3,1.7,2.2,2.8];
export const equipTierOf=(item:Item)=>Math.max(1,Math.min(5,item.equipTier??1));
export const equipTierMul=(tier:number)=>EQUIP_TIER_MUL[Math.max(1,Math.min(5,tier))-1];
export const equipTierLabel=(item:Item)=>'T'+equipTierOf(item);
const EXTRA_KEYS=['power','crit','haste','burn','chain','guard','heal','thorn','move'];
const extraValue=(k:string,q:number,tier=1)=>Math.max(1,Math.round((k==='heal'||k==='chain'?1:3)*QUALITY_MUL[qualities[q]]*equipTierMul(tier)));
function seeded(id:string,roll:number){let h=2166136261;const s=id+':'+roll;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return ()=>{h=Math.imul(h^h>>>15,2246822519);h^=h>>>13;return (h>>>0)/4294967296;};}
import {weaponKindForJob,weaponStyle,type WeaponStyle} from './weapon';
export function makeItem(id:string,slot:ItemSlot,roll:number,job='novice',equipTier=1):Item{
 if(!id||!(itemSlots as readonly string[]).includes(slot)||!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Invalid item');
 const quality=rollQuality(()=>roll);const q=qualityTier(quality);const rng=seeded(id,roll);
 const pool=[...EXTRA_KEYS];const extra:{key:string;val:number}[]=[];
 for(let i=0;i<Math.min(3,q);i++){const k=pool.splice(Math.floor(rng()*pool.length),1)[0];extra.push({key:k,val:extraValue(k,q,equipTier)});}
 const item:Item={id,slot,quality,affixes:{[primaryAffix[slot]]:Math.max(1,Math.round([1,2,4,6,9][q]*equipTierMul(equipTier)))},upgrade:0,refine:0,enchant:{},asset:'equipment/'+slot+'/'+qualities[q],equipTier:Math.max(1,Math.min(5,equipTier))};
 if(extra.length)item.legacyData={tier:q,affixes:extra};
 if(q===4)item.skillAffix=rollSkillAffix(job,rng);
 if(slot==='weapon'){item.weaponKind=weaponKindForJob(job);item.asset='equipment/weapon/'+item.weaponKind+'/'+quality;}
 return item;
}
/** 裝備詞條總數（主詞綴+附加詞綴+傳說技能詞條）；舊裝備依既有欄位計算。 */
export function affixCount(item:Item):number{
 const legacy=Array.isArray(item.legacyData?.affixes)?item.legacyData.affixes.length:0;
 return Object.keys(item.affixes).filter(k=>(item.affixes[k as keyof Stats]??0)!==0).length+legacy+(item.skillAffix?1:0);
}
/** 穿戴中傳說技能詞條疊加（同技能同種類上限 2，避免多件傳說失控）。 */
export function equippedSkillStack(p:Profile,skill:string,kind:string):number{
 let v=0;const i=inv(p);
 for(const id of Object.values(i.equipped)){const item=i.items.find(x=>x.id===id);if(item?.skillAffix&&item.skillAffix.skill===skill&&item.skillAffix.kind===kind)v+=item.skillAffix.value;}
 return Math.min(2,v);
}
/** 目前普攻武器型態：穿戴武器 weaponKind 優先，舊武器以當前職業相容。 */
export function equippedWeaponStyle(p:Profile):WeaponStyle{
 const i=inv(p);const item=i.items.find(x=>x.id===i.equipped.weapon);
 return weaponStyle(item?.weaponKind,p.job);
}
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

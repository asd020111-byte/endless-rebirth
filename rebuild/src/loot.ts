import {spendChest,type Profile} from './domain';
import {rollQualityTreasure,treasureRate,QUALITY_MUL,type QualityId} from './quality';
export const items=['damage','haste','heal','guard','fortune','vitality'] as const;
export type Loot=typeof items[number];
export type ChestState={offerQuality?:Partial<Record<Loot,QualityId>>;opened:number;offers:Loot[];banished:Loot[];rerolls:number;owned:Partial<Record<Loot,number>>};
export const freshLoot=():ChestState=>({opened:0,offers:[],banished:[],rerolls:2,owned:{}});
// 道具配置（2026-12-12 使用者定版）：自選 5 個道具固定裝備，寶箱三選一
// 只出現已選 5 道具的強化/補充，HUD 只顯示這 5 個；回主城道具配置面板更換。
export const ITEM_LOADOUT_MAX=5;
export function itemLoadoutOf(p:Profile):Loot[]{
 const cur=(p as Profile&{itemLoadout?:Loot[]}).itemLoadout;
 if(cur)return [...new Set(cur)].filter(x=>items.includes(x)).slice(0,ITEM_LOADOUT_MAX);
 return items.slice(0,ITEM_LOADOUT_MAX) as unknown as Loot[]; // 舊存檔自動帶入前 5 個
}
export function toggleItemLoadout(p:Profile,id:Loot):Profile{
 if(p.run)throw Error('副本中不能更換道具配置，請回主城調整');
 const cur=itemLoadoutOf(p);
 if(cur.includes(id))return {...p,itemLoadout:cur.filter(x=>x!==id)} as Profile;
 if(cur.length>=ITEM_LOADOUT_MAX)throw Error('道具格已滿（5 格），請先卸下一個道具');
 return {...p,itemLoadout:[...cur,id]} as Profile;
}
function offers(c:ChestState,offset:number,pool0:readonly Loot[]=items){const pool=pool0.filter(x=>!c.banished.includes(x));return Array.from({length:Math.min(3,pool.length)},(_,i)=>pool[(i+offset)%pool.length]);}
export function open(p:Profile,c:ChestState,cost:number){if(c.offers.length)throw Error('Choose first');const offs=offers(c,c.opened,itemLoadoutOf(p).length>=ITEM_LOADOUT_MAX?itemLoadoutOf(p):items);const offerQuality:Partial<Record<Loot,QualityId>>={};for(const o of offs)offerQuality[o]=rollQualityTreasure(treasureRate(p));return {profile:spendChest(p,cost),loot:{...c,opened:c.opened+1,offers:offs,offerQuality}};}
export function reroll(c:ChestState,p?:Profile){if(!c.offers.length||c.rerolls<1)throw Error('No rerolls');return {...c,rerolls:c.rerolls-1,offers:offers(c,c.opened+3-c.rerolls,p&&itemLoadoutOf(p).length>=ITEM_LOADOUT_MAX?itemLoadoutOf(p):items)};}
export function banish(c:ChestState,id:Loot,p?:Profile){if(!c.offers.includes(id)||c.banished.length>=3)throw Error('Cannot banish');const n={...c,banished:[...c.banished,id]};return {...n,offers:offers(n,n.opened,p&&itemLoadoutOf(p).length>=ITEM_LOADOUT_MAX?itemLoadoutOf(p):items)};}
export function pick(p:Profile,c:ChestState,id:Loot){if(!c.offers.includes(id)||p.run?.phase!=='active')throw Error('Invalid loot');
 const lo=itemLoadoutOf(p);if(!lo.includes(id)&&lo.length<ITEM_LOADOUT_MAX)p={...p,itemLoadout:[...lo,id]}; // 未選滿選新道具即加入配置
 const run=p.run!;const mul=QUALITY_MUL[c.offerQuality?.[id]??'normal'];return {profile:id==='vitality'?{...p,run:{...run,maxHp:run.maxHp+Math.round(10*mul),hp:run.hp+Math.round(10*mul)}}:id==='heal'?{...p,run:{...run,hp:Math.min(run.maxHp,run.hp+Math.round(20*mul))}}:p,loot:{...c,offers:[],owned:{...c.owned,[id]:(c.owned[id]??0)+mul}}};} // 品質倍率實際生效：回復/體力依品質放大，說明與此一致
export const lootNames:Record<Loot,string>={damage:'傷害靈藥',haste:'冷卻藥水',heal:'恢復藥水',guard:'堅壁神格',fortune:'豐收祝福',vitality:'體力料理'};

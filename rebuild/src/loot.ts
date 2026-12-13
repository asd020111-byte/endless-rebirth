import {spendChest,type Profile} from './domain';
import {rollQualityTreasure,treasureRate,QUALITY_MUL,type QualityId} from './quality';
export const items=['damage','haste','heal','guard','fortune','vitality'] as const;
export type Loot=typeof items[number];
export type ChestState={offerQuality?:Partial<Record<Loot,QualityId>>;opened:number;offers:Loot[];banished:Loot[];rerolls:number;owned:Partial<Record<Loot,number>>;picks?:Partial<Record<Loot,number>>};
export const freshLoot=():ChestState=>({opened:0,offers:[],banished:[],rerolls:2,owned:{},picks:{}});
// 寶箱道具平衡（2026-12-13 使用者：過於強悍）：owned 為品質倍率累積（內部強度），
// picks 為選取次數（HUD 顯示整數次數，不顯示倍率小數）。效果遞減封頂，
// 開再多箱也不無限膨脹：傷害上限+14、冷卻上限-0.22秒、減傷上限-6、
// 經驗金幣上限+4；回復/體力每次取得依累積遞減。模擬（品質期望倍率1.30）：
// 選10次傷害+9.6（舊+26）、選30次+12.1（舊+78）；減傷選30次-5.3（舊-39近乎無敵）。
export const lootDamageBonus=(raw:number)=>14*raw/(raw+6);
export const lootHasteCut=(raw:number)=>0.22*raw/(raw+5);
export const lootGuardCut=(raw:number)=>6*raw/(raw+5);
export const lootFortuneBonus=(raw:number)=>Math.round(4*raw/(raw+3));
export const lootHealGain=(mul:number,priorRaw:number)=>Math.round(10*mul/(1+priorRaw/8));
export const lootVitalityGain=(mul:number,priorRaw:number)=>Math.max(1,Math.round(mul*5/(1+priorRaw/8)));
// 舊暫停局/舊版存檔遷移（2026-12-13 寶箱卡死根治）：寶箱狀態缺欄位
// （banished/rerolls/owned/offerQuality）或含無效值時補預設、濾除無效
// 選項，絕不因缺欄位拋英文錯誤讓面板卡死；已選道具與已開箱數保留。
const QUALITIES=['normal','fine','rare','epic','legendary'];
export function normalizeChest(c:Partial<ChestState>|undefined|null):ChestState{
 const src=(c&&typeof c==='object')?c:{};
 const validList=(a:unknown):Loot[]=>Array.isArray(a)?[...new Set(a.filter((x):x is Loot=>items.includes(x as Loot)))]:[];
 const banished=validList(src.banished).slice(0,3);
 const offers=validList(src.offers).filter(x=>!banished.includes(x)).slice(0,3);
 const owned:Partial<Record<Loot,number>>={};
 if(src.owned&&typeof src.owned==='object')for(const k of items){const n=src.owned[k];if(typeof n==='number'&&Number.isFinite(n)&&n>=0)owned[k]=n;}
 const offerQuality:Partial<Record<Loot,QualityId>>={};
 if(src.offerQuality&&typeof src.offerQuality==='object')for(const k of items){const q=src.offerQuality[k];if(q&&QUALITIES.includes(q))offerQuality[k]=q;}
 const int=(n:unknown,d:number)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:d;
 const picks:Partial<Record<Loot,number>>={};
 for(const k of items){const n=src.picks?.[k];if(typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)picks[k]=n;
  else if((owned[k]??0)>0)picks[k]=Math.max(1,Math.round((owned[k]??0)/1.3));} // 舊存檔無次數欄位：以品質期望倍率估算整數次數
 return {opened:int(src.opened,0),offers,banished,rerolls:Math.min(2,int(src.rerolls,2)),owned,picks,offerQuality};
}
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
export function open(p:Profile,c0:ChestState,cost:number){const c=normalizeChest(c0);if(c.offers.length)throw Error('請先選擇目前的寶箱獎勵');const offs=offers(c,c.opened,itemLoadoutOf(p).length>=ITEM_LOADOUT_MAX?itemLoadoutOf(p):items);const offerQuality:Partial<Record<Loot,QualityId>>={};for(const o of offs)offerQuality[o]=rollQualityTreasure(treasureRate(p));return {profile:spendChest(p,cost),loot:{...c,opened:c.opened+1,offers:offs,offerQuality}};}
export function reroll(c0:ChestState,p?:Profile){const c=normalizeChest(c0);if(!c.offers.length)throw Error('目前沒有可重抽的獎勵，請直接選擇');if(c.rerolls<1)throw Error('重抽次數已用完，請直接選擇獎勵');return {...c,rerolls:c.rerolls-1,offers:offers(c,c.opened+3-c.rerolls,p&&itemLoadoutOf(p).length>=ITEM_LOADOUT_MAX?itemLoadoutOf(p):items)};}
export function banish(c0:ChestState,id:Loot,p?:Profile){const c=normalizeChest(c0);if(!c.offers.includes(id))throw Error('這個獎勵已失效，請重新選擇');if(c.banished.length>=3)throw Error('放逐已達上限，請直接選擇獎勵');const n={...c,banished:[...c.banished,id]};const next=offers(n,n.opened,p&&itemLoadoutOf(p).length>=ITEM_LOADOUT_MAX?itemLoadoutOf(p):items);if(!next.length)throw Error('放逐後將沒有可選獎勵，請直接選擇');return {...n,offers:next};}
export function pick(p:Profile,c0:ChestState,id:Loot){const c=normalizeChest(c0);
 // 暫停局（舊存檔恢復/設定選單暫停）也可選：選完自動恢復戰鬥，
 // 面板永遠可選可關，不再因 phase='paused' 拋錯卡死。
 if(!p.run||p.run.phase==='finished')throw Error('本局已結束，請點「結束回城」結算');
 if(!c.offers.includes(id))throw Error('這個獎勵已失效，請重新選擇');
 const lo=itemLoadoutOf(p);if(!lo.includes(id)&&lo.length<ITEM_LOADOUT_MAX)p={...p,itemLoadout:[...lo,id]}; // 未選滿選新道具即加入配置
 const run={...p.run!,phase:'active' as const};const mul=QUALITY_MUL[c.offerQuality?.[id]??'normal'];const prior=c.owned[id]??0;const vg=lootVitalityGain(mul,prior);return {profile:id==='vitality'?{...p,run:{...run,maxHp:run.maxHp+vg,hp:run.hp+vg}}:id==='heal'?{...p,run:{...run,hp:Math.min(run.maxHp,run.hp+lootHealGain(mul,prior))}}:{...p,run},loot:{...c,offers:[],owned:{...c.owned,[id]:prior+mul},picks:{...c.picks,[id]:(c.picks?.[id]??0)+1}}};} // 品質倍率實際生效但遞減封頂；picks 整數次數供 HUD 顯示
export const lootNames:Record<Loot,string>={damage:'傷害靈藥',haste:'冷卻藥水',heal:'恢復藥水',guard:'堅壁神格',fortune:'豐收祝福',vitality:'體力料理'};

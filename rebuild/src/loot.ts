import {spendChest,type Profile} from './domain';
import {BALANCE} from './balance';
export const items=['damage','haste','heal','guard','fortune','vitality'] as const;
export type Loot=typeof items[number];
export type ChestState={opened:number;offers:Loot[];banished:Loot[];rerolls:number;owned:Partial<Record<Loot,number>>};
export const freshLoot=():ChestState=>({opened:0,offers:[],banished:[],rerolls:2,owned:{}});
function offers(c:ChestState,offset:number){const pool=items.filter(x=>!c.banished.includes(x));return Array.from({length:Math.min(3,pool.length)},(_,i)=>pool[(i+offset)%pool.length]);}
export function open(p:Profile,c:ChestState){if(c.offers.length)throw Error('Choose first');return {profile:spendChest(p,BALANCE.chest.cost),loot:{...c,opened:c.opened+1,offers:offers(c,c.opened)}};}
export function reroll(c:ChestState){if(!c.offers.length||c.rerolls<1)throw Error('No rerolls');return {...c,rerolls:c.rerolls-1,offers:offers(c,c.opened+3-c.rerolls)};}
export function banish(c:ChestState,id:Loot){if(!c.offers.includes(id)||c.banished.length>=3)throw Error('Cannot banish');const n={...c,banished:[...c.banished,id]};return {...n,offers:offers(n,n.opened)};}
export function pick(p:Profile,c:ChestState,id:Loot){if(!c.offers.includes(id)||p.run?.phase!=='active')throw Error('Invalid loot');return {profile:id==='vitality'?{...p,run:{...p.run,maxHp:p.run.maxHp+10,hp:p.run.hp+10}}:id==='heal'?{...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+20)}}:p,loot:{...c,offers:[],owned:{...c.owned,[id]:(c.owned[id]??0)+1}}};}
export const lootNames:Record<Loot,string>={damage:'傷害靈藥',haste:'冷卻藥水',heal:'恢復藥水',guard:'堅壁神格',fortune:'豐收祝福',vitality:'體力料理'};

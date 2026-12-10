import type {Profile} from './domain';
import {BALANCE} from './balance';
// 離線收益：上限與速率皆讀 balance.ts；月卡倍率掛勾點為
// BALANCE.monthlyCard.offlineMultiplier（現值 1，月卡本身是階段 E 才實作）。
export function dailyOffline(p:Profile,now:number):Profile{if(!Number.isSafeInteger(now)||now<0)throw Error('Invalid clock');const last=p.lastSeen??now;if(now<last)return p;const minutes=Math.min(BALANCE.offline.capMinutes,Math.floor((now-last)/60000));const rate=BALANCE.offline.baseRate+BALANCE.offline.perEquipped*Object.values(p.inventory?.equipped??{}).length;const gold=p.gold+minutes*rate*BALANCE.monthlyCard.offlineMultiplier;if(!Number.isSafeInteger(gold))throw Error('Offline overflow');return {...p,lastSeen:now,gold};}

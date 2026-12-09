import type {Profile} from './domain';
import type {Job} from './skills';
import {emptyInventory,type Inventory,type Slot,type Item} from './equipment';
const jobs:Record<string,Job>={'劍士':'sword','法師':'mage','遊俠':'ranger','守護者':'guardian','召喚師':'summoner','暗影者':'shadow'};
const slots:Record<string,Slot>={'武器':'weapon','頭盔':'helmet','胸甲':'armor','手套':'gloves','鞋子':'boots','飾品':'accessory'};
const record=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export function mapLegacy(p:Profile):Profile{if(!p.legacy||p.legacyMapped)return p;const l=p.legacy;const inventory:Inventory=structuredClone(p.inventory??emptyInventory());const worn=record(l.worn);for(const raw of Array.isArray(l.items)?l.items:[]){const a=record(raw);if(typeof a.id!=='string'||!a.id||inventory.items.some(i=>i.id===a.id))continue;const slot=slots[String(a.slot)]??'weapon';const quality=(['normal','fine','rare','legendary'] as const)[Number(a.tier)]??'normal';const item:Item={id:a.id,slot,quality,affixes:{},upgrade:0,refine:Number.isSafeInteger(a.refine)&&Number(a.refine)>=0?Number(a.refine):0,enchant:{},asset:'equipment/'+slot+'/'+quality,legacyData:structuredClone(a)};inventory.items.push(item);if(worn[String(a.slot)]===a.id||(slot==='weapon'&&l.equipped===a.id))inventory.equipped[slot]=a.id;}return {...p,inventory,job:p.job&&p.job!=='novice'?p.job:jobs[String(l.job)]??'novice',legacyMapped:true};}
export function offlineGold(stamp:number,now:number,gear:number){if(![stamp,now,gear].every(Number.isFinite)||gear<0)throw Error('Invalid offline data');return Math.floor(Math.min(28800,Math.max(0,(now-stamp)/1000))/60)*(1+Math.floor(gear));}

// One-time legacy migration reward; persisted before the session starts.
export function claimLegacyOffline(p:Profile,now:number):Profile{if(!p.legacy||p.offlineClaimed)return p;const stamp=p.legacy.stamp;const reward=typeof stamp==='number'&&Number.isFinite(stamp)&&stamp>=0?offlineGold(stamp,now,p.legacy.gear):0;const gold=p.gold+reward;if(!Number.isSafeInteger(gold)||gold<0)throw Error('Invalid offline reward');return {...p,gold,offlineClaimed:true};}

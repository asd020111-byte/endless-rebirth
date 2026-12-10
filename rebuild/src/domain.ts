import {advance,type QuestBook} from './guild';
import {supplies,type Supplies} from './supplies';
import type {Support} from './support';
import type {Awakening} from './awakening';
import type {PartyConfig} from './party';
import {awardLevels,type Growth} from './growth';
import {effective,emptyInventory,type Inventory} from './equipment';
import type {Job,SkillId} from './skills';
import type {SaveV1} from './save';
export type Progress={level:number;xp:number};
export type Stats={str:number;agi:number;vit:number;int:number;dex:number;luk:number};
export type Run={chosen?:number;skills?:Partial<Record<SkillId,number>>;id:string;phase:'active'|'paused'|'finished';progress:Progress;gold:number;hp:number;maxHp:number;skillXp:number;characterXp:number;outcome?:'clear'|'exit'|'dead'};
export type Profile={questBook?:QuestBook;supplies?:Supplies;supports?:Support[];lastSeen?:number;legacyExtrasMapped?:boolean;offlineClaimed?:boolean;awakening?:Awakening;guildXP?:number;party?:PartyConfig;growth?:Growth;legacyMapped?:boolean;body?:'male'|'female';questClaimed?:boolean;inventory?:Inventory;job?:Job;character:Progress;skill:Progress;gold:number;stats:Stats;legacy:SaveV1['legacy']|null;settled:string[];run:Run|null};
function amount(n:number){if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid amount');return n;}
function add(a:number,b:number){return amount(amount(a)+amount(b));}
export function gainRun(p:Progress,xp:number):Progress{let level=p.level,total=add(p.xp,xp);while(total>=level*5){total-=level*5;level++;}return {level,xp:total};}
export function gainPermanent(p:Progress,xp:number):Progress{let level=p.level,total=add(p.xp,xp);while(total>=level*10){total-=level*10;level++;}return {level,xp:total};}
export const gain=gainPermanent;
export function profile(old?:SaveV1):Profile{return {inventory:emptyInventory(),job:'novice',character:old?.character??{level:1,xp:0},skill:old?.skill??{level:1,xp:0},gold:old?.gold??0,legacy:old?.legacy??null,stats:{str:1,agi:1,vit:1,int:1,dex:1,luk:1},settled:[],run:null};}
export function enter(p:Profile,id:string):Profile{if(p.run||!id||p.settled.includes(id))throw Error('Cannot enter');const s=supplies(p),hp=100+effective(p).vit*5+(s.ration?20:0);return {...p,supplies:{...s,ration:false},run:{id,phase:'active',progress:{level:1,xp:0},gold:0,hp,maxHp:hp,skillXp:0,characterXp:0}};}
function active(p:Profile):Run{if(!p.run||p.run.phase!=='active')throw Error('Run not active');return p.run;}
export function pause(p:Profile):Profile{return {...p,run:{...active(p),phase:'paused'}};}
export function resume(p:Profile):Profile{if(p.run?.phase!=='paused')throw Error('Not paused');return {...p,run:{...p.run,phase:'active'}};}
export function reward(p:Profile,xp:number,gold:number,skillXp:number):Profile{const r=active(p);return {...p,run:{...r,progress:gainRun(r.progress,xp),gold:add(r.gold,gold),characterXp:add(r.characterXp,xp),skillXp:add(r.skillXp,skillXp)}};}
export function spendChest(p:Profile,cost:number):Profile{const r=active(p);amount(cost);if(r.gold<cost)throw Error('Insufficient dungeon gold');return {...p,run:{...r,gold:r.gold-cost}};}
export function finish(p:Profile,outcome:'clear'|'exit'|'dead'):Profile{if(!p.run||p.run.phase==='finished')throw Error('Cannot finish');return {...p,run:{...p.run,phase:'finished',outcome}};}
export function damage(p:Profile,n:number):Profile{const r=active(p);const hp=Math.max(0,r.hp-amount(n));const next={...p,run:{...r,hp}};return hp===0?finish(next,'dead'):next;}
export function settle(p:Profile):Profile{const r=p.run;if(!r||r.phase!=='finished'||p.settled.includes(r.id))throw Error('Cannot settle');return awardLevels(p,{...(r.outcome==='clear'?advance(p,'clear'):p),character:gainPermanent(p.character,r.characterXp),skill:gainPermanent(p.skill,r.skillXp),gold:add(p.gold,r.outcome==='clear'?10:0),guildXP:(p.guildXP??0)+(r.outcome==='clear'?5:0),settled:[...p.settled,r.id],run:null});}

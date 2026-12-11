import type {Profile} from './domain';
import {branches,pets,petPaths} from './legacy-data';
import {BALANCE} from './balance';
import {talentFx,talentCores} from './talent-web';
export type Pet={gear?:number;gearBook?:Record<number,boolean>;xp:number;path:number;talents:Record<number,number>};
export type Growth={points:number;ranks:Record<string,number>;pet:number;book:Record<number,Pet>};
const freshPet=():Pet=>({xp:0,path:0,talents:{}});
export const growth=(p:Profile):Growth=>p.growth??{points:Math.max(0,p.character.level-1),ranks:{},pet:0,book:{0:freshPet()}};
function town(p:Profile){if(p.run)throw Error('Town only');return structuredClone(growth(p));}
export function buyTalent(p:Profile,b:number,i:number):Profile{const g=town(p),branch=branches[b];if(!branch?.[2][i])throw Error('Unknown node');const key=branch[0]+i;if(!g.points||(g.ranks[key]??0)>=3||(i>0&&!g.ranks[branch[0]+(i-1)]&&!(i===8&&g.ranks[branches[(b+3)%4][0]+7])))throw Error('Locked node');g.points--;g.ranks[key]=(g.ranks[key]??0)+1;return {...p,growth:g};}
export function resetTalents(p:Profile):Profile{const g=town(p);g.points+=Object.values(g.ranks).reduce((a,b)=>a+b,0);g.ranks={};return {...p,growth:g};}
export function talentStat(p:Profile,key:string){return talentFx(p)[key]??0;}
// 階段 A：天賦基石真正特殊效果（不再只有數值）。基石節點：戰魂第 4 節「戰神之心」
// （戰魂3）、元素第 3 節「元素共鳴」（元素2）、守護第 4 節「不滅誓約」（守護3）、
// 疾影第 4 節「時空裂隙」（疾影3）。等級 0–3，效果由 stats.ts／combat.ts 讀取。
export const KEYSTONES:Record<string,{branch:string;node:string;effect:string}>={'戰魂3':{branch:'戰魂',node:'戰神之心',effect:'暴擊傷害 +50%／級'},'元素2':{branch:'元素',node:'元素共鳴',effect:'元素反應傷害 +25%／級'},'守護3':{branch:'守護',node:'不滅誓約',effect:'HP 低於 30% 時減傷 10%／級'},'疾影3':{branch:'疾影',node:'時空裂隙',effect:'主動技能傷害 +10%／級、冷卻 -8%／級'}};
export function keystoneRank(p:Profile,branch:string):number{const c=talentCores(p);return branch==='戰魂'?c.has('critburst')?1:0:branch==='元素'?c.has('element')?1:0:branch==='守護'?c.has('undying')?1:0:c.has('timewarp')?1:0;}
export function keystoneEffects(p:Profile){return {war:keystoneRank(p,'戰魂'),elem:keystoneRank(p,'元素'),guard:keystoneRank(p,'守護'),time:keystoneRank(p,'疾影')};}
export function selectPet(p:Profile,id:number):Profile{const g=town(p);if(!pets[id])throw Error('Unknown pet');let gold=p.gold;if(!g.book[id]){if(gold<BALANCE.pet.contractGold)throw Error('Insufficient gold');gold-=BALANCE.pet.contractGold;g.book[id]=freshPet();}g.pet=id;return {...p,gold,growth:g};}
export function evolvePet(p:Profile,path:number):Profile{const g=town(p),a=g.book[g.pet];if(!Number.isInteger(path)||path<0||path>petPaths[g.pet].length||(path>0&&a.xp<80))throw Error('Locked evolution');a.path=path;return {...p,growth:g};}
export function trainPet(p:Profile,id:number):Profile{const g=town(p),a=g.book[g.pet];if(!Number.isInteger(id)||id<0||id>3||(a.talents[id]??0)>=5||Math.floor(a.xp/20)<=Object.values(a.talents).reduce((x,y)=>x+y,0))throw Error('No pet points');a.talents[id]=(a.talents[id]??0)+1;return {...p,growth:g};}
export function petXP(p:Profile):Profile{const g=structuredClone(growth(p));g.book[g.pet].xp++;return {...p,growth:g};}
export function awardLevels(p:Profile,next:Profile):Profile{const g=structuredClone(growth(p));g.points+=Math.max(0,next.character.level-p.character.level);return {...next,growth:g};}

export function resetPet(p:Profile):Profile{const g=town(p);g.book[g.pet].talents={};return {...p,growth:g};}
export function equipPet(p:Profile,id:number):Profile{const g=town(p),a=g.book[g.pet];if(!Number.isInteger(id)||id<0||id>3)throw Error('Invalid gear');let gold=p.gold,inventory=p.inventory;if(id&&!a.gearBook?.[id]){if(gold<BALANCE.pet.gearGold||!inventory||inventory.materials<BALANCE.pet.gearMaterials)throw Error('Insufficient materials');gold-=BALANCE.pet.gearGold;inventory={...inventory,materials:inventory.materials-BALANCE.pet.gearMaterials};a.gearBook={...a.gearBook,[id]:true};}a.gear=id;return {...p,gold,inventory,growth:g};}
const int=(n:unknown,max=Number.MAX_SAFE_INTEGER):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function validateGrowth(g:Growth){if(!g||!int(g.points)||!obj(g.ranks)||!obj(g.book)||!int(g.pet,7)||!g.book[g.pet])throw Error('Invalid growth');const keys=new Set(branches.flatMap(([name,,nodes])=>nodes.map((_,i)=>name+i)));for(const [k,n] of Object.entries(g.ranks))if(!keys.has(k)||!int(n,3))throw Error('Invalid talent');for(const [k,a] of Object.entries(g.book)){if(!/^[0-7]$/.test(k)||!a||!int(a.xp)||!int(a.path,3)||a.path>0&&a.xp<80||!obj(a.talents)||Object.entries(a.talents).some(([i,n])=>!/^[0-3]$/.test(i)||!int(n,5))||Object.values(a.talents).reduce((x,y)=>x+y,0)>Math.floor(a.xp/20)||a.gear!==undefined&&!int(a.gear,3))throw Error('Invalid pet');}}
export function migrateGrowth(p:Profile):Profile{if(!p.legacy||p.growth)return p;const l=p.legacy;const g=growth(p);if(l.points!==undefined)g.points=l.points as number;if(l.talents!==undefined)g.ranks=l.talents as Growth['ranks'];if(obj(l.petBook)){g.book=Object.fromEntries(Object.entries(l.petBook).map(([k,v])=>{if(!obj(v))throw Error('Invalid legacy pet');return [k,{...v,xp:v.xp??0,path:v.path??0,talents:v.talents??{}}];})) as Growth['book'];g.pet=(l.pet??0) as number;}validateGrowth(g);return {...p,growth:g};}

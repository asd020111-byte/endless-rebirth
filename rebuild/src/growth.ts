import type {Profile} from './domain';
import {branches,pets,petPaths} from './legacy-data';
export type Pet={xp:number;path:number;talents:Record<number,number>};
export type Growth={points:number;ranks:Record<string,number>;pet:number;book:Record<number,Pet>};
const freshPet=():Pet=>({xp:0,path:0,talents:{}});
export const growth=(p:Profile):Growth=>p.growth??{points:Math.max(0,p.character.level-1),ranks:{},pet:0,book:{0:freshPet()}};
function town(p:Profile){if(p.run)throw Error('Town only');return structuredClone(growth(p));}
export function buyTalent(p:Profile,b:number,i:number):Profile{const g=town(p),branch=branches[b];if(!branch?.[2][i])throw Error('Unknown node');const key=branch[0]+i;if(!g.points||(g.ranks[key]??0)>=3||(i>0&&!g.ranks[branch[0]+(i-1)]&&!(i===8&&g.ranks[branches[(b+3)%4][0]+7])))throw Error('Locked node');g.points--;g.ranks[key]=(g.ranks[key]??0)+1;return {...p,growth:g};}
export function resetTalents(p:Profile):Profile{const g=town(p);g.points+=Object.values(g.ranks).reduce((a,b)=>a+b,0);g.ranks={};return {...p,growth:g};}
export function talentStat(p:Profile,key:string){const g=growth(p);return branches.reduce((sum,[name,,nodes])=>sum+nodes.reduce((n,[k,,v],i)=>n+(k===key?v*(g.ranks[name+i]??0):0),0),0);}
export function selectPet(p:Profile,id:number):Profile{const g=town(p);if(!pets[id])throw Error('Unknown pet');let gold=p.gold;if(!g.book[id]){if(gold<80)throw Error('Insufficient gold');gold-=80;g.book[id]=freshPet();}g.pet=id;return {...p,gold,growth:g};}
export function evolvePet(p:Profile,path:number):Profile{const g=town(p),a=g.book[g.pet];if(!Number.isInteger(path)||path<0||path>petPaths[g.pet].length||(path>0&&a.xp<80))throw Error('Locked evolution');a.path=path;return {...p,growth:g};}
export function trainPet(p:Profile,id:number):Profile{const g=town(p),a=g.book[g.pet];if(!Number.isInteger(id)||id<0||id>3||(a.talents[id]??0)>=5||Math.floor(a.xp/20)<=Object.values(a.talents).reduce((x,y)=>x+y,0))throw Error('No pet points');a.talents[id]=(a.talents[id]??0)+1;return {...p,growth:g};}
export function petXP(p:Profile):Profile{const g=structuredClone(growth(p));g.book[g.pet].xp++;return {...p,growth:g};}
export function awardLevels(p:Profile,next:Profile):Profile{const g=structuredClone(growth(p));g.points+=Math.max(0,next.character.level-p.character.level);return {...next,growth:g};}

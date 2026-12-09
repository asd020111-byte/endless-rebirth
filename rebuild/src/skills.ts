import {supplies} from './supplies';
import {supportStat,selected} from './support';
import {forgeStat} from './forge';
import {awakeningStat,options,data} from './awakening';
import {talentStat} from './growth';
import {effective} from './equipment';
import type {Profile} from './domain';
export type Job='novice'|'sword'|'mage'|'ranger'|'guardian'|'summoner'|'shadow';
export const jobs:Record<Job,string>={novice:'初心者',sword:'劍士',mage:'法師',ranger:'遊俠',guardian:'守護者',summoner:'召喚師',shadow:'暗影者'};
export const skills=[{id:'strike',name:'狂擊',job:'sword',kind:'active',cd:2,power:2},{id:'power',name:'力量強化',job:'all',kind:'passive',cd:0,power:1},{id:'haste',name:'快速攻擊',job:'all',kind:'passive',cd:0,power:1},{id:'guard',name:'霸體',job:'all',kind:'passive',cd:0,power:1},{id:'burst',name:'能量衝擊',job:'all',kind:'active',cd:3,power:1.5}] as const;
export type SkillId=typeof skills[number]['id'];
export function changeJob(p:Profile,job:Job):Profile{if(p.run||p.character.level<10||(p.job??'novice')!=='novice'||job==='novice'||!Object.hasOwn(jobs,job))throw Error('Cannot change job');return {...p,job};}
export function choices(p:Profile){return skills.filter(s=>s.job==='all'||s.job===p.job).sort((a,b)=>(p.run?.skills?.[a.id]??0)-(p.run?.skills?.[b.id]??0)).slice(0,3);}
export function pending(p:Profile){return !!p.run&&p.run.phase==='active'&&(p.run.chosen??0)<p.run.progress.level-1;}
export function choose(p:Profile,id:SkillId):Profile{if(!pending(p)||!p.run||!choices(p).some(s=>s.id===id))throw Error('Invalid choice');return {...p,run:{...p.run,chosen:(p.run.chosen??0)+1,skills:{...p.run.skills,[id]:(p.run.skills?.[id]??0)+1}}};}
export function attackPower(p:Profile){return (12+supportStat(p,'power')+effective(p).str+talentStat(p,'power')+awakeningStat(p,'power')+forgeStat(p,'power')+3*(p.run?.skills?.power??0))*(1+.05*supplies(p).enchant)*(selected(p).includes('集中')?1.1:1)*(options(p)[data(p).unlocked[p.job!]]?.[0]==='狂戰士'&&p.run&&p.run.hp<p.run.maxHp*.4?1.25:1);}
export function attackCooldown(p:Profile){return Math.max(.2,.6/(1+(supportStat(p,'haste')+talentStat(p,'haste')+awakeningStat(p,'haste')+forgeStat(p,'haste'))/100)-.05*(p.run?.skills?.haste??0));}

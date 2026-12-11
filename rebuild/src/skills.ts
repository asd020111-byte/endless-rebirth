import {supplies} from './supplies';
import {supportStat,selected} from './support';
import {forgeStat} from './forge';
import {awakeningStat,options,data} from './awakening';
import {talentStat} from './growth';
import {effective} from './equipment';
import type {Profile} from './domain';
export type Job='novice'|'sword'|'mage'|'ranger'|'guardian'|'summoner'|'shadow';
export const jobs:Record<Job,string>={novice:'初心者',sword:'劍士',mage:'法師',ranger:'遊俠',guardian:'守護者',summoner:'召喚師',shadow:'暗影者'};
// 階段 B：技能池 5 → 20 個。每職業至少 1 個專屬主動技能；
// range 為主動技能半徑（預設 100），effect 為命中附加狀態（秒），
// chain 為額外連鎖目標數（50% 傷害）。
export type SkillId='strike'|'cleave'|'fireball'|'frost'|'multishot'|'quake'|'spark'|'backstab'|'venom'|'power'|'haste'|'guard'|'aim'|'ward'|'regen'|'swift'|'crit'|'leech'|'vitality'|'burst';
export interface SkillDef{id:SkillId;name:string;job:Job|'all';kind:'active'|'passive';cd:number;power:number;range?:number;effect?:Partial<Record<'burn'|'wet'|'slow'|'mark'|'poison',number>>;chain?:number}
export const skills:readonly SkillDef[]=[
 {id:'strike',name:'狂擊',job:'sword',kind:'active',cd:2,power:2},
 {id:'cleave',name:'橫掃',job:'sword',kind:'active',cd:4,power:1.2,range:140},
 {id:'fireball',name:'烈焰火球',job:'mage',kind:'active',cd:4,power:2.5,effect:{burn:3}},
 {id:'frost',name:'寒冰新星',job:'mage',kind:'active',cd:3,power:1,effect:{slow:3}},
 {id:'multishot',name:'多重射擊',job:'ranger',kind:'active',cd:3,power:1.8,range:160},
 {id:'quake',name:'震地重擊',job:'guardian',kind:'active',cd:5,power:1.5,effect:{slow:2}},
 {id:'spark',name:'雷電鏈',job:'summoner',kind:'active',cd:2.5,power:1.2,chain:2},
 {id:'backstab',name:'背刺',job:'shadow',kind:'active',cd:5,power:3},
 {id:'venom',name:'毒刃',job:'shadow',kind:'active',cd:3,power:1,effect:{poison:5}},
 {id:'power',name:'力量強化',job:'all',kind:'passive',cd:0,power:1},
 {id:'haste',name:'快速攻擊',job:'all',kind:'passive',cd:0,power:1},
 {id:'guard',name:'霸體',job:'all',kind:'passive',cd:0,power:1},
 {id:'aim',name:'瞄準',job:'ranger',kind:'passive',cd:0,power:1},
 {id:'ward',name:'聖盾',job:'guardian',kind:'passive',cd:0,power:1},
 {id:'regen',name:'再生',job:'summoner',kind:'passive',cd:0,power:1},
 {id:'swift',name:'疾風步',job:'all',kind:'passive',cd:0,power:1},
 {id:'crit',name:'暴擊精通',job:'all',kind:'passive',cd:0,power:1},
 {id:'leech',name:'吸血',job:'all',kind:'passive',cd:0,power:1},
 {id:'vitality',name:'生命強化',job:'all',kind:'passive',cd:0,power:1},
 {id:'burst',name:'能量衝擊',job:'all',kind:'active',cd:3,power:1.5},
];
export const MAX_SKILL_RANK=5;
export function changeJob(p:Profile,job:Job):Profile{if(p.run||p.character.level<10||(p.job??'novice')!=='novice'||job==='novice'||!Object.hasOwn(jobs,job))throw Error('Cannot change job');return {...p,job};}
// 可選技能池：職業相符且未滿級（滿級技能不再出現）。
export function eligibleSkills(p:Profile){return skills.filter(s=>(s.job==='all'||s.job===p.job)&&(p.run?.skills?.[s.id]??0)<MAX_SKILL_RANK);}
// 三選一：依已選技能加權抽取（等級越低權重越高，職業專屬加權 1.5 倍），
// 減少同一批技能重複疊層；rng 可注入以便測試。
export function choices(p:Profile,rng:()=>number=Math.random){const pool=[...eligibleSkills(p)],out:SkillDef[]=[];while(pool.length&&out.length<3){const weights=pool.map(s=>(1/(1+(p.run?.skills?.[s.id]??0)))*(s.job===p.job?1.5:1)),total=weights.reduce((a,b)=>a+b,0);let roll=rng()*total,i=0;while(roll>weights[i]){roll-=weights[i];i++;}out.push(pool.splice(i,1)[0]);}return out;}
export function pending(p:Profile){return !!p.run&&p.run.phase==='active'&&(p.run.chosen??0)<p.run.progress.level-1&&eligibleSkills(p).length>0;}
export function choose(p:Profile,id:SkillId):Profile{if(!pending(p)||!p.run||!eligibleSkills(p).some(s=>s.id===id))throw Error('Invalid choice');const run={...p.run,chosen:(p.run.chosen??0)+1,skills:{...p.run.skills,[id]:(p.run.skills?.[id]??0)+1}};if(id==='vitality'){run.maxHp+=15;run.hp+=15;}return {...p,run};}
export function attackPower(p:Profile){return (12+supportStat(p,'power')+effective(p).str+talentStat(p,'power')+awakeningStat(p,'power')+forgeStat(p,'power')+3*(p.run?.skills?.power??0))*(1+.05*supplies(p).enchant)*(selected(p).includes('集中')?1.1:1)*(options(p)[data(p).unlocked[p.job!]]?.[0]==='狂戰士'&&p.run&&p.run.hp<p.run.maxHp*.4?1.25:1);}
// 階段 A：AGI 接入攻速（每點 +2%，與 haste 同池折算）。
export function attackCooldown(p:Profile){return Math.max(.2,.6/(1+(supportStat(p,'haste')+talentStat(p,'haste')+awakeningStat(p,'haste')+forgeStat(p,'haste')+effective(p).agi*2)/100)-.05*(p.run?.skills?.haste??0));}

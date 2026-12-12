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
// 轉職條件（2026-12-12）：Lv10 且至少通關第二關迷霧沼澤；舊存檔已轉職不受影響。
export function jobChangeStatus(p:Profile){const mistClears=Object.entries(p.records?.clears??{}).filter(([k])=>k.startsWith('mist:')).reduce((a,[,n])=>a+n,0);
 return {level:p.character.level,levelOk:p.character.level>=10,mistClears,mistOk:mistClears>=1,can:p.character.level>=10&&mistClears>=1&&(p.job??'novice')==='novice'&&!p.run};}
export function changeJob(p:Profile,job:Job):Profile{if(!jobChangeStatus(p).can||job==='novice'||!Object.hasOwn(jobs,job))throw Error('轉職條件未滿足：需 Lv10 且通關迷霧沼澤');return {...p,job};}
// 可選技能池：職業相符且未滿級（滿級技能不再出現）。
export function eligibleSkills(p:Profile){
 const lo=loadoutOf(p);
 // 選滿 4 個後三選一只出現已選技能的升級；未選滿可出現新技能供補滿。
 const pool=lo.length>=LOADOUT_MAX?skills.filter(s=>lo.includes(s.id)):skills.filter(s=>s.job==='all'||s.job===(p.job??'novice'));
 return pool.filter(s=>(p.run?.skills?.[s.id]??0)<MAX_SKILL_RANK);
}
// 三選一：依已選技能加權抽取（等級越低權重越高，職業專屬加權 1.5 倍），
// 減少同一批技能重複疊層；rng 可注入以便測試。
export function choices(p:Profile,rng:()=>number=Math.random){const pool=[...eligibleSkills(p)],out:SkillDef[]=[];while(pool.length&&out.length<3){const weights=pool.map(s=>(1/(1+(p.run?.skills?.[s.id]??0)))*(s.job===p.job?1.5:1)),total=weights.reduce((a,b)=>a+b,0);let roll=rng()*total,i=0;while(roll>weights[i]){roll-=weights[i];i++;}out.push(pool.splice(i,1)[0]);}return out;}
export function pending(p:Profile){return !!p.run&&p.run.phase==='active'&&(p.run.chosen??0)<p.run.progress.level-1&&eligibleSkills(p).length>0;}
export function choose(p:Profile,id:SkillId):Profile{if(!pending(p)||!p.run||!eligibleSkills(p).some(s=>s.id===id))throw Error('Invalid choice');const run={...p.run,chosen:(p.run.chosen??0)+1,skills:{...p.run.skills,[id]:(p.run.skills?.[id]??0)+1}};
 const lo=loadoutOf(p);const skillLoadout=lo.includes(id)||lo.length>=LOADOUT_MAX?lo:[...lo,id]; // 未選滿時選新技能即加入配置
 if(id==='vitality'&&skillLoadout.includes('vitality')){run.maxHp+=15;run.hp+=15;}return {...p,run,skillLoadout};}
export function attackPower(p:Profile){return (12+supportStat(p,'power')+effective(p).str+talentStat(p,'power')+awakeningStat(p,'power')+forgeStat(p,'power')+3*effectiveRank(p,'power'))*(1+.05*supplies(p).enchant)*(selected(p).includes('集中')?1.1:1)*(options(p)[data(p).unlocked[p.job!]]?.[0]==='狂戰士'&&p.run&&p.run.hp<p.run.maxHp*.4?1.25:1);}
// 階段 A：AGI 接入攻速（每點 +2%，與 haste 同池折算）。
export function attackCooldown(p:Profile){return Math.max(.2,.6/(1+(supportStat(p,'haste')+talentStat(p,'haste')+awakeningStat(p,'haste')+forgeStat(p,'haste')+effective(p).agi*2)/100)-.05*effectiveRank(p,'haste'));}

// 技能配置（2026-12-12 使用者定版）：初心者至一轉可自選 4 個技能裝備，
// 普攻固定不佔格（總共 5 個戰鬥技能）。選滿 4 個後副本三選一只出現已選技能升級；未選滿時可出現新技能，選了即加入配置。
export const LOADOUT_MAX=4;
export function loadoutOf(p:Profile):SkillId[]{
 const valid=(id:SkillId)=>skills.some(s=>s.id===id&&(s.job==='all'||s.job===(p.job??'novice')));
 if(p.skillLoadout)return [...new Set(p.skillLoadout)].filter(valid).slice(0,LOADOUT_MAX);
 // 舊存檔相容：未設定時自動帶入本局已學技能前 4 個；無已學則帶職業預設前 4。
 const learned=skills.filter(s=>(p.run?.skills?.[s.id]??0)>0).map(s=>s.id);
 return learned.slice(0,LOADOUT_MAX); // 未學技能時未選滿，三選一出現新技能補滿
}
export function toggleLoadout(p:Profile,id:SkillId):Profile{
 if(p.run)throw Error('副本中不能更換技能配置，請回主城調整');
 const cur=loadoutOf(p);
 if(cur.includes(id))return {...p,skillLoadout:cur.filter(x=>x!==id)};
 if(cur.length>=LOADOUT_MAX)throw Error('技能格已滿（4 格），請先卸下一個技能');
 if(!skills.some(s=>s.id===id&&(s.job==='all'||s.job===(p.job??'novice'))))throw Error('此技能不屬於目前職業');
 return {...p,skillLoadout:[...cur,id]};
}
/** 戰鬥生效等級：未裝備技能回 0（三選一升級保留，回主城裝備後生效）。 */
export function effectiveRank(p:Profile,id:SkillId):number{
 return loadoutOf(p).includes(id)?(p.run?.skills?.[id]??0):0;
}

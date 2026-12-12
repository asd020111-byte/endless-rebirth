import {supplies} from './supplies';
import {supportStat,selected} from './support';
import {forgeStat} from './forge';
import {awakeningStat,options,data} from './awakening';
import {talentStat} from './growth';
import {effective,equippedSkillStack} from './equipment';
import type {Profile} from './domain';
import {rollQualityTreasure,treasureRate,QUALITY_MUL,type QualityId} from './quality';
export type Job='novice'|'sword'|'mage'|'ranger'|'guardian'|'summoner'|'shadow';
export const jobs:Record<Job,string>={novice:'初心者',sword:'劍士',mage:'法師',ranger:'遊俠',guardian:'守護者',summoner:'召喚師',shadow:'暗影者'};
// 階段 B：技能池 5 → 20 個。每職業至少 1 個專屬主動技能；
// range 為主動技能半徑（預設 100），effect 為命中附加狀態（秒），
// chain 為額外連鎖目標數（50% 傷害）。
export type SkillId='bladewave'|'cyclone'|'swordmaster'|'ironwill'|'thunder'|'missile'|'focus'|'manashield'|'pierce'|'arrowrain2'|'trap'|'windrunner'|'shieldbash'|'holysmash'|'bulwark'|'thorns'|'soulbolt'|'spiritnova'|'bloom'|'spiritbond'|'shadowstrike'|'fan'|'assassination'|'shadowstep'|'strike'|'cleave'|'fireball'|'frost'|'multishot'|'quake'|'spark'|'backstab'|'venom'|'power'|'haste'|'guard'|'aim'|'ward'|'regen'|'swift'|'crit'|'leech'|'vitality'|'burst'|'brave'|'whirl'|'stone'|'mend'|'training'|'tough';
export interface SkillDef{id:SkillId;name:string;job:Job|'all';kind:'active'|'passive';cd:number;power:number;range?:number;effect?:Partial<Record<'burn'|'wet'|'slow'|'mark'|'poison',number>>;chain?:number;buffCd?:number;buffDur?:number;target?:'aoe'|'single'|'ranged'|'heal'}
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
 {id:'power',name:'力量強化',job:'all',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'haste',name:'快速攻擊',job:'all',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'guard',name:'霸體',job:'all',kind:'passive',cd:0,power:1,buffCd:16,buffDur:9},
 {id:'aim',name:'瞄準',job:'ranger',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'ward',name:'聖盾',job:'guardian',kind:'passive',cd:0,power:1,buffCd:18,buffDur:10},
 {id:'regen',name:'再生',job:'summoner',kind:'passive',cd:0,power:1,buffCd:12,buffDur:7},
 {id:'swift',name:'疾風步',job:'all',kind:'passive',cd:0,power:1,buffCd:12,buffDur:7},
 {id:'crit',name:'暴擊精通',job:'all',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'leech',name:'吸血',job:'all',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'vitality',name:'生命強化',job:'all',kind:'passive',cd:0,power:1,buffCd:16,buffDur:9},
 {id:'burst',name:'能量衝擊',job:'all',kind:'active',cd:3,power:1.5},
 // 初心者重新設計（2026-12-12）：過渡職業，簡單好上手、為轉職鋪路。
 // 4 主動（單體/範圍/遠程/治療）＋2 被動增益（其餘被動留給轉職職業）；轉職後保留可用但強度低於職業專屬，
 // 鼓勵換職業技能。舊技能（能量衝擊等）保留不刪，舊存檔等級/配置不遺失。
 {id:'brave',name:'奮力一擊',job:'novice',kind:'active',cd:3,power:1.6,range:100,target:'single'},
 {id:'whirl',name:'旋風斬',job:'novice',kind:'active',cd:5,power:1.0,range:130,target:'aoe'},
 {id:'stone',name:'投石',job:'novice',kind:'active',cd:2.5,power:1.3,range:240,target:'ranged'},
 {id:'mend',name:'回復',job:'novice',kind:'active',cd:10,power:1,target:'heal'},
 {id:'training',name:'體力訓練',job:'novice',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'tough',name:'堅韌',job:'novice',kind:'passive',cd:0,power:1,buffCd:16,buffDur:9},
 // 六職業技能擴充（2026-12-12）：每職業 4 主動＋2 被動專屬技能，
 // 分支/品質/冷卻持續沿用通用管線；初心者技能轉職後保留可用。
 {id:'bladewave',name:'劍氣波',job:'sword',kind:'active',cd:3.5,power:1.8,range:260,target:'ranged'},
 {id:'cyclone',name:'迴旋斬',job:'sword',kind:'active',cd:6,power:1.1,range:150,target:'aoe',effect:{slow:2}},
 {id:'swordmaster',name:'劍術精通',job:'sword',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'ironwill',name:'鐵血意志',job:'sword',kind:'passive',cd:0,power:1,buffCd:16,buffDur:9},
 {id:'thunder',name:'雷霆落',job:'mage',kind:'active',cd:5,power:1.6,range:170,target:'aoe',effect:{slow:2},chain:2},
 {id:'missile',name:'奧術飛彈',job:'mage',kind:'active',cd:3,power:2,range:280,target:'ranged',effect:{mark:4}},
 {id:'focus',name:'專注',job:'mage',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'manashield',name:'魔力護盾',job:'mage',kind:'passive',cd:0,power:1,buffCd:16,buffDur:9},
 {id:'pierce',name:'貫穿箭',job:'ranger',kind:'active',cd:4,power:2.2,range:300,target:'ranged'},
 {id:'arrowrain2',name:'箭雨',job:'ranger',kind:'active',cd:6,power:1.2,range:180,target:'aoe'},
 {id:'trap',name:'爆裂陷阱',job:'ranger',kind:'active',cd:5,power:1.5,range:150,target:'aoe',effect:{burn:3}},
 {id:'windrunner',name:'疾風獵手',job:'ranger',kind:'passive',cd:0,power:1,buffCd:12,buffDur:7},
 {id:'shieldbash',name:'盾擊',job:'guardian',kind:'active',cd:3,power:1.8,range:110,target:'single',effect:{slow:3}},
 {id:'holysmash',name:'聖光衝擊',job:'guardian',kind:'active',cd:6,power:1.3,range:150,target:'aoe',effect:{mark:4}},
 {id:'bulwark',name:'堅守回復',job:'guardian',kind:'active',cd:12,power:1,target:'heal'},
 {id:'thorns',name:'荊棘甲',job:'guardian',kind:'passive',cd:0,power:1,buffCd:16,buffDur:9},
 {id:'soulbolt',name:'靈魂彈',job:'summoner',kind:'active',cd:3,power:1.9,range:260,target:'ranged',effect:{mark:4},chain:1},
 {id:'spiritnova',name:'精靈新星',job:'summoner',kind:'active',cd:5,power:1.2,range:160,target:'aoe',effect:{slow:3}},
 {id:'bloom',name:'生命綻放',job:'summoner',kind:'active',cd:11,power:1,target:'heal'},
 {id:'spiritbond',name:'精靈羈絆',job:'summoner',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'shadowstrike',name:'影襲',job:'shadow',kind:'active',cd:4,power:2.4,range:160,target:'single'},
 {id:'fan',name:'飛刀亂舞',job:'shadow',kind:'active',cd:5,power:1.1,range:160,target:'aoe',effect:{poison:4}},
 {id:'assassination',name:'暗殺術',job:'shadow',kind:'passive',cd:0,power:1,buffCd:14,buffDur:8},
 {id:'shadowstep',name:'影步',job:'shadow',kind:'passive',cd:0,power:1,buffCd:12,buffDur:7},
];
export const MAX_SKILL_RANK=5;
// 轉職條件定版（2026-12-12）：永久 Lv10 ＋ 擊殺過森王（第一關大王，防刷）。
// 通關第一關即含擊殺森王；舊存檔以 forest 通關記錄作為擊殺證明相容，已轉職不受影響。
export function jobChangeStatus(p:Profile){
 const forestClears=Object.entries(p.records?.clears??{}).filter(([k])=>k.startsWith('forest:')).reduce((a,[,n])=>a+n,0);
 const forestKingKills=Math.max(p.records?.forestKingKills??0,forestClears>0?1:0);
 return {level:p.character.level,levelOk:p.character.level>=10,forestClears,forestOk:forestClears>=1,forestKingKills,kingOk:forestKingKills>=1,can:p.character.level>=10&&forestKingKills>=1&&(p.job??'novice')==='novice'&&!p.run};}
export function changeJob(p:Profile,job:Job):Profile{if(!jobChangeStatus(p).can||job==='novice'||!Object.hasOwn(jobs,job))throw Error('轉職條件未滿足：需永久 Lv10 且擊殺過森王');return {...p,job};}
// 可選技能池：職業相符且未滿級（滿級技能不再出現）。
export function eligibleSkills(p:Profile){
 const lo=loadoutOf(p);
 // 選滿 4 個後三選一只出現已選技能的升級；未選滿可出現新技能供補滿。
 const pool=lo.length>=LOADOUT_MAX?skills.filter(s=>lo.includes(s.id)):skills.filter(s=>s.job==='all'||s.job===(p.job??'novice'));
 return pool.filter(s=>(p.run?.skills?.[s.id]??0)<MAX_SKILL_RANK);
}
// 三選一：依已選技能加權抽取（等級越低權重越高，職業專屬加權 1.5 倍），
// 減少同一批技能重複疊層；rng 可注入以便測試。
// 技能分支+品質（2026-12-12）：升級三選一每張卡帶分支方向與品質等級
// （一般<優良<稀有<史詩<傳說，機率遞減/倍率遞增，尋寶率加成）。
export type BranchKind='damage'|'cd'|'targets'|'duration'|'heal'|'range';
export const BRANCH_NAMES:Record<BranchKind,string>={damage:'增加傷害',cd:'冷卻縮減',targets:'增加目標',duration:'持續延長',heal:'回復強化',range:'範圍擴大'};
export function branchPool(s:SkillDef):BranchKind[]{
 if(s.kind==='passive')return ['duration','damage','cd'];
 if(s.target==='heal')return ['heal','cd','duration'];
 if(s.target==='aoe'||(!s.target&&s.kind==='active')||(s.range??100)>=140)return ['damage','range','cd'];
 return ['damage','targets','cd'];
}
export type ChoiceOffer=SkillDef&{branch:BranchKind;quality:QualityId};
export function branchStack(p:Profile,id:SkillId,kind:BranchKind):number{return (p.run?.branches?.[id]?.[kind]??0)+equippedSkillStack(p,id,kind);} // 傳說第5詞條技能強化同公式疊加
export function branchEffectText(kind:BranchKind,quality:QualityId):string{
 const m=QUALITY_MUL[quality];
 return kind==='damage'?`技能傷害 +${Math.round(12*m)}%`:kind==='cd'?`冷卻時間 -${Math.round(8*m)}%`:kind==='targets'?`目標數 +${m>=2.5?2:1}（累積）`:kind==='duration'?`持續時間 +${(1.5*m).toFixed(1)} 秒`:kind==='heal'?`回復量 +${Math.round(15*m)}%`:`範圍 +${Math.round(15*m)}`;
}
export function choices(p:Profile,rng:()=>number=Math.random):ChoiceOffer[]{const pool=[...eligibleSkills(p)],out:ChoiceOffer[]=[];const rate=treasureRate(p);while(pool.length&&out.length<3){const weights=pool.map(s=>(1/(1+(p.run?.skills?.[s.id]??0)))*(s.job===p.job?1.5:1)),total=weights.reduce((a,b)=>a+b,0);let roll=rng()*total,i=0;while(roll>weights[i]){roll-=weights[i];i++;}const s=pool.splice(i,1)[0];const bp=branchPool(s);out.push({...s,branch:bp[Math.min(bp.length-1,Math.floor(rng()*bp.length))],quality:rollQualityTreasure(rate,rng)});}return out;}
// 暫停局（舊存檔恢復）也算待選：面板照常顯示、選完自動恢復戰鬥，永不卡死。
export function pending(p:Profile){return !!p.run&&p.run.phase!=='finished'&&(p.run.chosen??0)<p.run.progress.level-1&&eligibleSkills(p).length>0;}
export function choose(p:Profile,id:SkillId,branch:BranchKind='damage',quality:QualityId='normal'):Profile{if(!pending(p)||!p.run||!eligibleSkills(p).some(s=>s.id===id))throw Error('這個技能目前不能選擇，請重新選擇');const branches={...(p.run.branches??{}),[id]:{...(p.run.branches?.[id]??{}),[branch]:((p.run.branches?.[id]?.[branch]??0)+QUALITY_MUL[quality])}};const run={...p.run,phase:'active' as const,branches,chosen:(p.run.chosen??0)+1,skills:{...p.run.skills,[id]:(p.run.skills?.[id]??0)+1}};
 const lo=loadoutOf(p);const skillLoadout=lo.includes(id)||lo.length>=LOADOUT_MAX?lo:[...lo,id]; // 未選滿時選新技能即加入配置
 return {...p,run,skillLoadout};} // 生命強化改觸發式增益：持續期間臨時最大 HP（combat buff tick），不再永久疊加
export function attackPower(p:Profile,b?:BuffState){return (12+supportStat(p,'power')+effective(p).str+talentStat(p,'power')+awakeningStat(p,'power')+forgeStat(p,'power')+3*buffRank(p,b,'power')+2*buffRank(p,b,'training')+3.5*buffRank(p,b,'swordmaster')+3*buffRank(p,b,'focus')+2.5*buffRank(p,b,'spiritbond'))*(1+.05*supplies(p).enchant)*(selected(p).includes('集中')?1.1:1)*(options(p)[data(p).unlocked[p.job!]]?.[0]==='狂戰士'&&p.run&&p.run.hp<p.run.maxHp*.4?1.25:1);}
// 階段 A：AGI 接入攻速（每點 +2%，與 haste 同池折算）。
export function attackCooldown(p:Profile,b?:BuffState){return Math.max(.35,.95/(1+(supportStat(p,'haste')+talentStat(p,'haste')+awakeningStat(p,'haste')+forgeStat(p,'haste')+effective(p).agi*2)/100)-.06*buffRank(p,b,'haste'))} // 普攻放慢（2026-12-12）：基礎間隔 0.6→0.95 秒，攻速屬性與快速攻擊增益仍有效；普攻傷害在 combat 補償 x1.4，DPS 不崩
// 被動觸發式增益（2026-12-12）：冷卻 buffCd 秒觸發一次、持續 buffDur 秒，
// 持續期間效果 x1.4 補償覆蓋率；狀態存 Battle.buffs（可選欄位，舊存檔相容）。
export type BuffState={buffs?:Record<string,{active:number;cd:number;applied?:number}>};
export const BUFF_MUL=1.4;
export function buffRank(p:Profile,b:BuffState|undefined,id:SkillId):number{
 const rank=effectiveRank(p,id);if(!rank)return 0;
 if(!b)return rank; // 無戰鬥狀態（主城顯示）以滿效預覽
 return (b.buffs?.[id]?.active??0)>0?rank*BUFF_MUL*(1+.12*branchStack(p,id,'damage')):0;
}

// 技能配置（2026-12-12 使用者定版）：初心者至一轉可自選 4 個技能裝備，
// 普攻固定不佔格（總共 5 個戰鬥技能）。選滿 4 個後副本三選一只出現已選技能升級；未選滿時可出現新技能，選了即加入配置。
export const LOADOUT_MAX=4;
export function loadoutOf(p:Profile):SkillId[]{
 const valid=(id:SkillId)=>skills.some(s=>s.id===id&&(s.job==='all'||s.job==='novice'||s.job===(p.job??'novice'))); // 初心者技能轉職後保留可用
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
 if(!skills.some(s=>s.id===id&&(s.job==='all'||s.job==='novice'||s.job===(p.job??'novice'))))throw Error('此技能不屬於目前職業');
 return {...p,skillLoadout:[...cur,id]};
}
/** 戰鬥生效等級：未裝備技能回 0（三選一升級保留，回主城裝備後生效）。 */
export function effectiveRank(p:Profile,id:SkillId):number{
 return loadoutOf(p).includes(id)?(p.run?.skills?.[id]??0):0;
}

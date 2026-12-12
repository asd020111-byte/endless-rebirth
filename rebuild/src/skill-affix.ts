// 傳說裝備第 5 詞條（2026-12-12 使用者定版）：技能強化，職業限定。
// 掉落時依當下職業出該職業技能（初心者出初心者技能，轉職後出該職業技能），
// 不出現其他職業技能。value 以技能分支 stack 單位計（1 = 一般品質分支量），
// 經 skills.branchStack 疊加實際生效：傷害 +12%/冷卻 -8%/目標 +1/
// 持續 +1.5 秒/回復 +15%/範圍 +15（與三選一分支同一套公式）。
export type SkillAffixKind='damage'|'cd'|'targets'|'duration'|'heal'|'range';
export interface SkillAffix{skill:string;skillName:string;job:string;kind:SkillAffixKind;value:number}
export const SKILL_AFFIX_KIND_NAMES:Record<SkillAffixKind,string>={damage:'增加傷害',cd:'冷卻縮減',targets:'增加目標',duration:'持續延長',heal:'回復強化',range:'範圍擴大'};
// 每職業專屬技能池（與 skills.ts job 欄位一致；'all' 通用技能不入池，嚴格職業限定）。
// 分支種類與 skills.branchPool 規則一致：主動=傷害/範圍/冷卻（單體/遠程=傷害/目標/冷卻，
// 治療=回復/冷卻/持續），被動=持續/傷害/冷卻。
const ACTIVE:SkillAffixKind[]=['damage','range','cd'];
const SINGLE:SkillAffixKind[]=['damage','targets','cd'];
const PASSIVE:SkillAffixKind[]=['duration','damage','cd'];
export const SKILL_AFFIX_POOL:Record<string,{id:string;name:string;kinds:SkillAffixKind[]}[]>={
novice:[
{id:'brave',name:'奮力一擊',kinds:SINGLE},
{id:'whirl',name:'旋風斬',kinds:ACTIVE},
{id:'stone',name:'投石',kinds:SINGLE},
{id:'mend',name:'回復',kinds:['heal','cd','duration']},
{id:'training',name:'體力訓練',kinds:PASSIVE},
{id:'tough',name:'堅韌',kinds:PASSIVE},
],
sword:[
{id:'strike',name:'狂擊',kinds:ACTIVE},{id:'cleave',name:'橫掃',kinds:ACTIVE},{id:'bladewave',name:'劍氣波',kinds:SINGLE},{id:'cyclone',name:'迴旋斬',kinds:ACTIVE},{id:'swordmaster',name:'劍術精通',kinds:PASSIVE},{id:'ironwill',name:'鐵血意志',kinds:PASSIVE},
],
mage:[
{id:'fireball',name:'烈焰火球',kinds:ACTIVE},{id:'frost',name:'寒冰新星',kinds:ACTIVE},{id:'thunder',name:'雷霆落',kinds:ACTIVE},{id:'missile',name:'奧術飛彈',kinds:SINGLE},{id:'focus',name:'專注',kinds:PASSIVE},{id:'manashield',name:'魔力護盾',kinds:PASSIVE},
],
ranger:[
{id:'multishot',name:'多重射擊',kinds:ACTIVE},{id:'pierce',name:'貫穿箭',kinds:SINGLE},{id:'arrowrain2',name:'箭雨',kinds:ACTIVE},{id:'trap',name:'爆裂陷阱',kinds:ACTIVE},{id:'aim',name:'瞄準',kinds:PASSIVE},{id:'windrunner',name:'疾風獵手',kinds:PASSIVE},
],
guardian:[
{id:'quake',name:'震地重擊',kinds:ACTIVE},{id:'shieldbash',name:'盾擊',kinds:SINGLE},{id:'holysmash',name:'聖光衝擊',kinds:ACTIVE},{id:'bulwark',name:'堅守回復',kinds:['heal','cd','duration']},{id:'ward',name:'聖盾',kinds:PASSIVE},{id:'thorns',name:'荊棘甲',kinds:PASSIVE},
],
summoner:[
{id:'spark',name:'雷電鏈',kinds:ACTIVE},{id:'soulbolt',name:'靈魂彈',kinds:SINGLE},{id:'spiritnova',name:'精靈新星',kinds:ACTIVE},{id:'bloom',name:'生命綻放',kinds:['heal','cd','duration']},{id:'regen',name:'再生',kinds:PASSIVE},{id:'spiritbond',name:'精靈羈絆',kinds:PASSIVE},
],
shadow:[
{id:'backstab',name:'背刺',kinds:ACTIVE},{id:'venom',name:'毒刃',kinds:ACTIVE},{id:'shadowstrike',name:'影襲',kinds:SINGLE},{id:'fan',name:'飛刀亂舞',kinds:ACTIVE},{id:'assassination',name:'暗殺術',kinds:PASSIVE},{id:'shadowstep',name:'影步',kinds:PASSIVE},
],
};
export const SKILL_AFFIX_VALUE=1;
export function rollSkillAffix(job:string,rng:()=>number=Math.random):SkillAffix{
const pool=SKILL_AFFIX_POOL[job]??SKILL_AFFIX_POOL.novice;
const s=pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))];
const kind=s.kinds[Math.min(s.kinds.length-1,Math.floor(rng()*s.kinds.length))];
return {skill:s.id,skillName:s.name,job:SKILL_AFFIX_POOL[job]?job:'novice',kind,value:SKILL_AFFIX_VALUE};
}
export function skillAffixEffectText(a:SkillAffix):string{
const v=a.value;
return a.kind==='damage'?`技能傷害 +${Math.round(12*v)}%`:a.kind==='cd'?`冷卻時間 -${Math.round(8*v)}%`:a.kind==='targets'?`目標數 +${Math.floor(v)}`:a.kind==='duration'?`持續時間 +${(1.5*v).toFixed(1)} 秒`:a.kind==='heal'?`回復量 +${Math.round(15*v)}%`:`範圍 +${Math.round(15*v)}`;
}
export function skillAffixText(a:SkillAffix):string{
return `【傳說詞條】${a.skillName}・${SKILL_AFFIX_KIND_NAMES[a.kind]}（${skillAffixEffectText(a)}）`;
}

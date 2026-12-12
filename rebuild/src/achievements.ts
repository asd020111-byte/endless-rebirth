import type {Profile,Run} from './domain';
import {spentPoints} from './talent-web';
import type {Battle} from './combat';
import {monsterTypes} from './content';
import {dungeons} from './town';
import {sets} from './forge';
import {growth} from './growth';
import {pets} from './legacy-data';

// 階段 C：成就與進度回饋（成就、稱號、圖鑑、里程碑、每日目標、戰鬥歷史）。
// 獎勵一律於解鎖／完成時自動發放（金幣／稱號），不設另按領取，避免無效按鈕；
// 成就與稱號皆不給直接戰力數值。存檔欄位一律可選＋預設值（見 backfillAchievements）。

export type AchievementCategory='battle'|'growth'|'collection'|'explore'|'challenge';
export const CATEGORY_NAMES:Record<AchievementCategory,string>={battle:'戰鬥',growth:'養成',collection:'收藏',explore:'探索',challenge:'挑戰'};
export const CATEGORY_IDS: AchievementCategory[]=['battle','growth','collection','explore','challenge'];
export interface AchievementDef{id:string;category:AchievementCategory;name:string;desc:string;rewardGold:number;title?:string;check:(s:ProgressStats)=>boolean}
export type DailyGoalId='clear'|'kills'|'chest'|'elite'|'boss'|'runLevel';
export interface DailyGoalDef{id:DailyGoalId;name:string;desc:string;goal:number;rewardGold:number}
export interface BattleRecord{dungeon:string;difficulty:string;affix?:string;dps:number;kills:number;time:number;outcome:'clear'|'exit'|'dead';date:string}
export interface AchievementState{
 kills:number;eliteKills:number;bossKills:number;chests:number;maxRunLevel:number;bestDps:number;bestKills:number;bestTime:number;
 monsterKills:Record<string,number>;unlocked:Record<string,number>;titles:string[];activeTitle?:string;
 daily:{date:string;progress:Partial<Record<DailyGoalId,number>>;claimed:Partial<Record<DailyGoalId,boolean>>};
 history:BattleRecord[];loginStreak:number;lastLoginDate:string;elfKingdomClears?:number;
}
export interface ProgressStats{
 kills:number;clears:number;distinctDungeons:number;chests:number;eliteKills:number;bossKills:number;
 maxRunLevel:number;bestDps:number;bestKills:number;bestTime:number;monsterTypes:number;setPieces:number;setsCompleted:number;
 petsOwned:number;jobChanged:boolean;awakened:boolean;talentPoints:number;charLevel:number;loginStreak:number;dailyDone:number;
 hardClear:boolean;abyssClear:boolean;timedClear:boolean;elfKingdomClears:number;
}

export const ACHIEVEMENTS:readonly AchievementDef[]=[
 {id:'first-blood',category:'battle',name:'初露鋒芒',desc:'累計擊殺 1 隻怪物',rewardGold:5,check:s=>s.kills>=1},
 {id:'kill-100',category:'battle',name:'百人斬前哨',desc:'累計擊殺 100 隻怪物',rewardGold:20,check:s=>s.kills>=100},
 {id:'kill-500',category:'battle',name:'怪物剋星',desc:'累計擊殺 500 隻怪物',rewardGold:50,check:s=>s.kills>=500},
 {id:'kill-1000',category:'battle',name:'千人斬',desc:'累計擊殺 1000 隻怪物',rewardGold:100,title:'千人斬',check:s=>s.kills>=1000},
 {id:'kill-5000',category:'battle',name:'屠魔傳說',desc:'累計擊殺 5000 隻怪物',rewardGold:300,title:'屠魔傳說',check:s=>s.kills>=5000},
 {id:'elite-10',category:'battle',name:'精英獵手',desc:'累計擊殺 10 隻精英怪',rewardGold:30,title:'精英獵手',check:s=>s.eliteKills>=10},
 {id:'boss-5',category:'battle',name:'首領終結者',desc:'累計擊殺 5 隻 BOSS',rewardGold:50,title:'首領終結者',check:s=>s.bossKills>=5},
 {id:'run-kills-30',category:'battle',name:'單局三十殺',desc:'單一副本擊殺 30 隻以上',rewardGold:20,check:s=>s.bestKills>=30},
 {id:'dps-100',category:'battle',name:'傷害爆發',desc:'單局 DPS 達到 100',rewardGold:30,check:s=>s.bestDps>=100},
 {id:'job-change',category:'growth',name:'轉職者',desc:'完成一次職業轉職',rewardGold:20,check:s=>s.jobChanged},
 {id:'awaken',category:'growth',name:'覺醒者',desc:'完成一次職業覺醒',rewardGold:50,title:'覺醒者',check:s=>s.awakened},
 {id:'talent-20',category:'growth',name:'天賦學徒',desc:'累計投入 20 點天賦',rewardGold:30,check:s=>s.talentPoints>=20},
 {id:'level-20',category:'growth',name:'二十級冒險者',desc:'角色等級達到 20',rewardGold:20,check:s=>s.charLevel>=20},
 {id:'pet-3',category:'growth',name:'寵物夥伴',desc:'擁有 3 隻寵物',rewardGold:30,check:s=>s.petsOwned>=3},
 {id:'pet-8',category:'growth',name:'寵物大師',desc:'擁有全部 8 隻寵物',rewardGold:80,title:'寵物大師',check:s=>s.petsOwned>=8},
 {id:'codex-3',category:'collection',name:'怪物圖鑑入門',desc:'圖鑑收錄 3 種怪物',rewardGold:15,check:s=>s.monsterTypes>=3},
 {id:'codex-7',category:'collection',name:'怪物學者',desc:'圖鑑收錄全部 7 種怪物',rewardGold:60,title:'怪物學者',check:s=>s.monsterTypes>=7},
 {id:'set-2',category:'collection',name:'套裝收藏家',desc:'收藏 2 件套裝裝備',rewardGold:20,check:s=>s.setPieces>=2},
 {id:'set-4',category:'collection',name:'套裝齊備',desc:'收藏 4 件套裝裝備',rewardGold:50,check:s=>s.setPieces>=4},
 {id:'set-full',category:'collection',name:'傳奇收藏家',desc:'集滿一整套套裝（4 件）',rewardGold:100,title:'傳奇收藏家',check:s=>s.setsCompleted>=1},
 {id:'chest-10',category:'collection',name:'開箱達人',desc:'累計開啟 10 個寶箱',rewardGold:20,check:s=>s.chests>=10},
 {id:'clear-1',category:'explore',name:'初次通關',desc:'通關任意副本 1 次',rewardGold:10,check:s=>s.clears>=1},
 {id:'clear-all',category:'explore',name:'副本征服者',desc:'通關全部 5 個副本',rewardGold:80,title:'副本征服者',check:s=>s.distinctDungeons>=5},
 {id:'clear-hard',category:'explore',name:'困難征服者',desc:'通關任意困難難度副本',rewardGold:40,check:s=>s.hardClear},
 {id:'clear-abyss',category:'explore',name:'深淵征服者',desc:'通關任意深淵難度副本',rewardGold:80,title:'深淵征服者',check:s=>s.abyssClear},
 {id:'runlevel-10',category:'explore',name:'副本十級',desc:'單局副本等級達到 10',rewardGold:30,check:s=>s.maxRunLevel>=10},
 {id:'runlevel-20',category:'explore',name:'副本二十級',desc:'單局副本等級達到 20',rewardGold:60,check:s=>s.maxRunLevel>=20},
 {id:'login-3',category:'challenge',name:'連續登入三天',desc:'連續登入 3 天',rewardGold:20,check:s=>s.loginStreak>=3},
 {id:'login-7',category:'challenge',name:'不眠者',desc:'連續登入 7 天',rewardGold:50,title:'不眠者',check:s=>s.loginStreak>=7},
 {id:'daily-3',category:'challenge',name:'一日三事',desc:'同一天完成 3 個每日目標',rewardGold:20,check:s=>s.dailyDone>=3},
 {id:'timed-clear',category:'challenge',name:'疾風挑戰者',desc:'通關一次限時挑戰詞綴副本',rewardGold:40,title:'疾風挑戰者',check:s=>s.timedClear},
 // 速通者改為 16 分鐘內通關：限時副本制下一局至少 15 分鐘，舊的 120 秒已不可能達成。
 {id:'clear-fast',category:'challenge',name:'速通者',desc:'16 分鐘內通關一次副本',rewardGold:40,check:s=>s.bestTime>0&&s.bestTime<=960},
 // 小精靈彩蛋：擊殺精靈國度大 BOSS，稱號「精靈獵手」（收藏外觀造型另由衣櫃發放）。
 {id:'elf-hunter',category:'collection',name:'精靈獵手',desc:'擊殺精靈國度的大 BOSS',rewardGold:60,title:'精靈獵手',check:s=>s.elfKingdomClears>=1},
];
const byId=new Map(ACHIEVEMENTS.map(a=>[a.id,a]));
export function achievementById(id:string){return byId.get(id);}
export const JOB_TITLES=['劍士・一轉','法師・一轉','遊俠・一轉','守護者・一轉','召喚師・一轉','暗影者・一轉'];
export const ALL_TITLES=[...new Set([...ACHIEVEMENTS.filter(a=>a.title).map(a=>a.title!),...JOB_TITLES])];

export const DAILY_POOL:readonly DailyGoalDef[]=[
 {id:'clear',name:'副本通關',desc:'通關任意副本 1 次',goal:1,rewardGold:10},
 {id:'kills',name:'怪物討伐',desc:'擊殺 50 隻怪物',goal:50,rewardGold:10},
 {id:'chest',name:'尋寶',desc:'開啟 1 個寶箱',goal:1,rewardGold:10},
 {id:'elite',name:'精英討伐',desc:'擊殺 1 隻精英怪',goal:1,rewardGold:15},
 {id:'boss',name:'首領討伐',desc:'擊殺 1 隻 BOSS',goal:1,rewardGold:15},
 {id:'runLevel',name:'副本衝等',desc:'單局副本等級達到 5',goal:5,rewardGold:10},
];
const dailyById=new Map<string,DailyGoalDef>(DAILY_POOL.map(d=>[d.id,d]));
export function dailyGoalById(id:string){return dailyById.get(id);}
// 每日目標依日期輪替（已套用建議值）：取 3 個連續目標，起始位置由日期決定。
export function dailyGoalsFor(date:string):DailyGoalDef[]{const day=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);const start=((day%DAILY_POOL.length)+DAILY_POOL.length)%DAILY_POOL.length;return [0,1,2].map(i=>DAILY_POOL[(start+i)%DAILY_POOL.length]);}

export function todayString(now:number):string{const d=new Date(now);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function addDays(date:string,days:number):string{const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function freshAchievements(now=Date.now()):AchievementState{const today=todayString(now);return {kills:0,eliteKills:0,bossKills:0,chests:0,maxRunLevel:0,bestDps:0,bestKills:0,bestTime:0,monsterKills:{},unlocked:{},titles:[],daily:{date:today,progress:{},claimed:{}},history:[],loginStreak:1,lastLoginDate:today,elfKingdomClears:0};}
// 讀取時以預設值補齊缺失欄位（舊存檔／舊版成就狀態皆可安全讀取）。
export function achievements(p:Profile):AchievementState{return p.achievements?{...freshAchievements(),...p.achievements}:freshAchievements();}
function ensureDaily(a:AchievementState,now:number):AchievementState{const today=todayString(now);return a.daily.date===today?a:{...a,daily:{date:today,progress:{},claimed:{}}};}
export function updateLogin(a:AchievementState,now:number):AchievementState{const today=todayString(now);if(a.lastLoginDate===today)return a;const streak=a.lastLoginDate===addDays(today,-1)?a.loginStreak+1:1;return {...a,loginStreak:streak,lastLoginDate:today};}

export function progressStats(p:Profile):ProgressStats{
 const a=achievements(p);const clearsMap=p.records?.clears??{};
 const clears=Object.values(clearsMap).reduce((x,y)=>x+y,0);
 const keys=Object.keys(clearsMap);const distinctDungeons=new Set(keys.map(k=>k.split(':')[0])).size;
 const ownedNames=new Set((p.inventory?.items??[]).map(i=>String(i.legacyData?.name??'')).filter(Boolean));
 const setCounts=sets.map(s=>s.filter(n=>ownedNames.has(n)).length);
 const g=growth(p);const todayGoals=dailyGoalsFor(a.daily.date);
 return {
  kills:a.kills,clears,distinctDungeons,chests:a.chests,
  eliteKills:Math.max(a.eliteKills,p.records?.eliteKills??0),bossKills:Math.max(a.bossKills,p.records?.bossKills??0),
  maxRunLevel:a.maxRunLevel,bestDps:a.bestDps,bestKills:a.bestKills,bestTime:a.bestTime,
  monsterTypes:Object.values(a.monsterKills).filter(n=>n>0).length,
  setPieces:setCounts.reduce((x,y)=>x+y,0),setsCompleted:setCounts.filter(n=>n>=4).length,
  petsOwned:Object.keys(g.book).length,jobChanged:(p.job??'novice')!=='novice',
  awakened:Object.values(p.awakening?.unlocked??{}).some(v=>v>=1),
  talentPoints:spentPoints(p),charLevel:p.character.level,
  loginStreak:a.loginStreak,
  dailyDone:todayGoals.filter(d=>(a.daily.progress[d.id]??0)>=d.goal).length,
  hardClear:keys.some(k=>k.endsWith(':hard')),abyssClear:keys.some(k=>k.endsWith(':abyss')),
  timedClear:a.history.some(h=>h.outcome==='clear'&&h.affix==='timed'),
  elfKingdomClears:a.elfKingdomClears??0,
 };
}
// 進度文字：可量化的成就顯示「目前／目標」，布林型只顯示狀態。
export function progressText(def:AchievementDef,s:ProgressStats):string{
 const m:Partial<Record<string,[number,number]>>={
  'first-blood':[s.kills,1],'kill-100':[s.kills,100],'kill-500':[s.kills,500],'kill-1000':[s.kills,1000],'kill-5000':[s.kills,5000],
  'elite-10':[s.eliteKills,10],'boss-5':[s.bossKills,5],'run-kills-30':[s.bestKills,30],'dps-100':[s.bestDps,100],
  'talent-20':[s.talentPoints,20],'level-20':[s.charLevel,20],'pet-3':[s.petsOwned,3],'pet-8':[s.petsOwned,8],
  'codex-3':[s.monsterTypes,3],'codex-7':[s.monsterTypes,7],'set-2':[s.setPieces,2],'set-4':[s.setPieces,4],'set-full':[s.setsCompleted,1],
  'chest-10':[s.chests,10],'clear-1':[s.clears,1],'clear-all':[s.distinctDungeons,5],
  'runlevel-10':[s.maxRunLevel,10],'runlevel-20':[s.maxRunLevel,20],
  'login-3':[s.loginStreak,3],'login-7':[s.loginStreak,7],'daily-3':[s.dailyDone,3],
  'clear-fast':[s.bestTime>0?s.bestTime:0,960],'elf-hunter':[s.elfKingdomClears,1],
 };
 const v=m[def.id];return v?Math.min(v[0],v[1])+'/'+v[1]:def.check(s)?'已達成':'進行中';
}

// 每日進度：sum 累加（runLevel 取最大值）。達標且未發獎時自動發金幣並標記。
function bumpDaily(a:AchievementState,id:DailyGoalId,value:number,isMax=false,now=Date.now()):{state:AchievementState;completed?:DailyGoalDef}{
 const s=ensureDaily(a,now);const def=dailyGoalById(id)!;
 const prev=s.daily.progress[id]??0;const next=isMax?Math.max(prev,value):prev+value;
 const daily={...s.daily,progress:{...s.daily.progress,[id]:next}};
 let out={...s,daily};
 if(next>=def.goal&&!daily.claimed[id])out={...out,daily:{...daily,claimed:{...daily.claimed,[id]:true}}};
 return {state:out,completed:next>=def.goal&&!s.daily.claimed[id]?def:undefined};
}
function grantDailyGold(p:Profile,completed?:DailyGoalDef):Profile{return completed?{...p,gold:p.gold+completed.rewardGold}:p;}

// 評估全部成就：新解鎖者發金幣並加入稱號（冪等，已解鎖不再重發）。
export function checkAchievements(p:Profile,now=Date.now()):{profile:Profile;unlocked:AchievementDef[]}{
 let a=ensureDaily(achievements(p),now);const s=progressStats({...p,achievements:a});
 const unlocked:AchievementDef[]=[];let gold=p.gold;const unlockedMap={...a.unlocked};const titles=[...a.titles];
 for(const def of ACHIEVEMENTS){if(unlockedMap[def.id]!==undefined)continue;if(!def.check(s))continue;unlockedMap[def.id]=now;gold+=def.rewardGold;unlocked.push(def);if(def.title&&!titles.includes(def.title))titles.push(def.title);}
 return {profile:{...p,gold,achievements:{...a,unlocked:unlockedMap,titles}},unlocked};
}

export function trackKill(p:Profile,type:number,elite:boolean,boss:boolean,now=Date.now()):Profile{
 let a=ensureDaily(achievements(p),now);
 a={...a,kills:a.kills+1,eliteKills:a.eliteKills+(elite?1:0),bossKills:a.bossKills+(boss?1:0),monsterKills:{...a.monsterKills,[String(type)]:((a.monsterKills[String(type)]??0)+1)}};
 let q:Profile={...p,achievements:a};
 const bump=(id:DailyGoalId,value:number,isMax=false)=>{const r=bumpDaily(a,id,value,isMax,now);a=r.state;q=grantDailyGold({...q,achievements:a},r.completed);};
 bump('kills',1);
 if(elite)bump('elite',1);
 if(boss)bump('boss',1);
 if(p.run)bump('runLevel',p.run.progress.level,true);
 return checkAchievements({...q,achievements:a},now).profile;
}
export function trackChest(p:Profile,now=Date.now()):Profile{
 let a=ensureDaily(achievements(p),now);a={...a,chests:a.chests+1};
 const r=bumpDaily(a,'chest',1,false,now);a=r.state;
 const q=grantDailyGold({...p,achievements:a},r.completed);
 return checkAchievements(q,now).profile;
}

// 精靈國度通關計數：擊殺特殊大 BOSS 時呼叫，評估「精靈獵手」成就與稱號。
export function trackElfKingdom(p:Profile,now=Date.now()):Profile{
 const a=ensureDaily(achievements(p),now);
 return checkAchievements({...p,achievements:{...a,elfKingdomClears:(a.elfKingdomClears??0)+1}},now).profile;
}

// 副本結算時折入：最佳紀錄、最高副本等級、戰鬥歷史、每日通關進度，再評估成就。
export function recordRun(p:Profile,run:Run|null,battle:Battle,now=Date.now()):{profile:Profile;unlocked:AchievementDef[]}{
 if(!run)return {profile:p,unlocked:[]};
 let a=ensureDaily(achievements(p),now);
 const total=Object.values(battle.report??{}).reduce((x,y)=>x+y,0);
 const dps=Math.round(total/Math.max(1,battle.time));
 const time=Math.round(battle.time);
 const history:BattleRecord[]=[{dungeon:run.dungeon??'',difficulty:run.difficulty??'normal',affix:run.affix??undefined,dps,kills:battle.kills,time,outcome:run.outcome??'exit',date:todayString(now)},...a.history].slice(0,10);
 a={...a,maxRunLevel:Math.max(a.maxRunLevel,run.progress.level),bestDps:Math.max(a.bestDps,dps),bestKills:Math.max(a.bestKills,battle.kills),bestTime:run.outcome==='clear'?(a.bestTime>0?Math.min(a.bestTime,time):time):a.bestTime,history};
 let q:Profile={...p,achievements:a};
 if(run.outcome==='clear'){const r=bumpDaily(a,'clear',1,false,now);a=r.state;q=grantDailyGold({...q,achievements:a},r.completed);}
 return checkAchievements(q,now);
}

export function setActiveTitle(p:Profile,title:string):Profile{const a=achievements(p);if(!a.titles.includes(title))throw Error('稱號尚未解鎖');return {...p,achievements:{...a,activeTitle:title}};}

// 舊存檔回填：成就狀態缺失時從既有統計建立（通關／精英／BOSS 擊殺來自 records，
// 寵物／套裝／職業／天賦來自現有欄位）；累計擊殺總數舊存檔未記錄，只能從 0 開始累計。
// 同時更新連續登入天數並評估已達成的成就。
export function backfillAchievements(p:Profile,now=Date.now()):Profile{
 let a=p.achievements??freshAchievements(now);
 a=updateLogin(ensureDaily(a,now),now);
 // 既有 records 的精英／BOSS 擊殺併入成就計數（取較大者，避免重複計算）。
 a={...a,eliteKills:Math.max(a.eliteKills,p.records?.eliteKills??0),bossKills:Math.max(a.bossKills,p.records?.bossKills??0)};
 const q=checkAchievements({...p,achievements:a},now);
 return q.profile;
}

export function codexProgress(p:Profile){
 const a=achievements(p);
 const monsters=monsterTypes.map((m,i)=>({type:i,name:m.name,behavior:m.behavior,kills:a.monsterKills[String(i)]??0}));
 const ownedNames=new Set((p.inventory?.items??[]).map(i=>String(i.legacyData?.name??'')).filter(Boolean));
 const setNames=['翠木套裝','遺跡套裝','星界套裝'];
 const setsProgress=sets.map((s,i)=>({name:setNames[i]??('套裝 '+(i+1)),owned:s.filter(n=>ownedNames.has(n)),total:s.length}));
 const g=growth(p);
 const petsProgress=pets.map((pet,i)=>({id:i,name:pet[0],owned:!!g.book[i]}));
 return {monsters,sets:setsProgress,pets:petsProgress};
}

// 前後對照：新解鎖的成就與新完成的每日目標（供主程式彈跳提示）。
export function diffUnlocked(before:Profile,after:Profile):{achievements:AchievementDef[];dailies:DailyGoalDef[]}{
 const b=before.achievements?.unlocked??{},x=after.achievements?.unlocked??{};
 const achievements=Object.keys(x).filter(id=>!(id in b)).map(id=>achievementById(id)).filter((d):d is AchievementDef=>!!d);
 const bd=before.achievements?.daily?.claimed??{},ad=after.achievements?.daily?.claimed??{};
 const dailies=Object.keys(ad).filter(id=>!bd[id as DailyGoalId]).map(id=>dailyGoalById(id)).filter((d):d is DailyGoalDef=>!!d);
 return {achievements,dailies};
}

const int=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const isDate=(s:unknown)=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'));
export function validAchievements(v:unknown):boolean{
 if(!v||typeof v!=='object'||Array.isArray(v))return false;const a=v as AchievementState;
 if(!int(a.kills)||!int(a.eliteKills)||!int(a.bossKills)||!int(a.chests)||!int(a.maxRunLevel)||!int(a.bestDps)||!int(a.bestKills)||!int(a.bestTime)||(a.elfKingdomClears!==undefined&&!int(a.elfKingdomClears)))return false;
 if(!a.monsterKills||typeof a.monsterKills!=='object'||Array.isArray(a.monsterKills)||Object.entries(a.monsterKills).some(([k,n])=>!/^[0-6]$/.test(k)||!int(n)))return false;
 if(!a.unlocked||typeof a.unlocked!=='object'||Array.isArray(a.unlocked)||Object.entries(a.unlocked).some(([k,n])=>!byId.has(k)||!int(n)))return false;
 if(!Array.isArray(a.titles)||a.titles.some(t=>typeof t!=='string'||!ALL_TITLES.includes(t))||new Set(a.titles).size!==a.titles.length)return false;
 if(a.activeTitle!==undefined&&(typeof a.activeTitle!=='string'||!a.titles.includes(a.activeTitle)))return false;
 if(!a.daily||typeof a.daily!=='object'||!isDate(a.daily.date)||!a.daily.progress||typeof a.daily.progress!=='object'||Object.entries(a.daily.progress).some(([k,n])=>!dailyById.has(k)||!int(n))||!a.daily.claimed||typeof a.daily.claimed!=='object'||Object.entries(a.daily.claimed).some(([k,n])=>!dailyById.has(k)||typeof n!=='boolean'))return false;
 if(!Array.isArray(a.history)||a.history.length>10||a.history.some(h=>!h||typeof h!=='object'||typeof h.dungeon!=='string'||typeof h.difficulty!=='string'||!['normal','hard','abyss'].includes(h.difficulty)||h.affix!==undefined&&!['swift','rich','timed'].includes(h.affix)||!int(h.dps)||!int(h.kills)||!int(h.time)||!['clear','exit','dead'].includes(h.outcome)||!isDate(h.date)))return false;
 if(!int(a.loginStreak)||a.loginStreak<1||!isDate(a.lastLoginDate))return false;
 return true;
}

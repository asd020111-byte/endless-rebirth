import {advance,type QuestBook} from './guild';
import {supplies,type Supplies} from './supplies';
import type {Support} from './support';
import type {Awakening} from './awakening';
import type {PartyConfig} from './party';
import {awardLevels,type Growth} from './growth';
import {effective,emptyInventory,DUNGEON_EQUIP_TIER,type Inventory} from './equipment';import {forgeStat} from './forge';
import type {Job,SkillId} from './skills';
import type {SaveV1} from './save';
import {difficulties,type AffixId,type Difficulty} from './content';
import {BALANCE} from './balance';
import type {AchievementState} from './achievements';
import type {TalentWeb} from './talent-web';
export type Progress={level:number;xp:number};
export type Stats={str:number;agi:number;vit:number;int:number;dex:number;luk:number};
// 階段 B：通關與擊殺統計（可選欄位；舊存檔缺欄位視為未通關）。
export type RunRecords={clears?:Record<string,number>;eliteKills?:number;bossKills?:number;forestKingKills?:number};
// 結算修復：carry* 追蹤本局實際帶出到永久背包／帳戶的東西（素材、精靈金幣、新收藏外觀）。
// 皆為可選欄位：修復前開始的舊局沒有 carryMaterials，結算畫面會如實標示素材未追蹤，
// 不把整個背包冒充本局掉落。裝備則以物品 id 的 run 前綴判定（掉落當下即入背包）。
export type Run={branches?:Record<string,Partial<Record<'damage'|'cd'|'targets'|'duration'|'heal'|'range',number>>>;chosen?:number;skills?:Partial<Record<SkillId,number>>;id:string;phase:'active'|'paused'|'finished';progress:Progress;gold:number;hp:number;maxHp:number;skillXp:number;characterXp:number;outcome?:'clear'|'exit'|'dead';dungeon?:string;difficulty?:Difficulty;affix?:AffixId|null;eliteKills?:number;bossKills?:number;carryMaterials?:Record<string,number>;carryGold?:number;carryOutfit?:string;carryCards?:Record<string,number>;autoCollected?:{xp:number;gold:number;cards:number;equipment:number};durationSec?:number;skillXpCarry?:number;forestKingKill?:boolean};
export type Appearance={hair:number;hairColor:number;face:number;skin:number;eyes?:number};
export type RosterEntry={id:string;profile:Profile};
export type Outfit={id:string;name:string;body:'male'|'female';appearance:Appearance};
export type Wardrobe={outfits:Outfit[];active?:string};
export type AssistSettings={autoIdle?:boolean;autoPick?:boolean;autoNextWave?:boolean;autoSkill:boolean;autoChest:boolean;skillPriority:string[];lootPriority:string[];focusSkills:string[];banishSkills:string[];focusLoot:string[];banishLoot:string[];autoMove:boolean;dodgeBoss:boolean;lowHpDodge:boolean;pickup:boolean;openChests:boolean;autoSell:boolean;sellMaxQuality:number;keepQuality:number;stats:{runs:number;deaths:number;goldEarned:number;itemsSold:number}};
export type TutorialState={step:number;done?:boolean;skipped?:boolean};
export type Profile={tutorial?:TutorialState;skillLoadout?:SkillId[];itemLoadout?:import('./loot').Loot[];talentWeb?:TalentWeb;cards?:Record<string,number>;assist?:AssistSettings;questBook?:QuestBook;supplies?:Supplies;supports?:Support[];lastSeen?:number;legacyExtrasMapped?:boolean;offlineClaimed?:boolean;awakening?:Awakening;guildXP?:number;party?:PartyConfig;growth?:Growth;legacyMapped?:boolean;body?:'male'|'female';questClaimed?:boolean;inventory?:Inventory;job?:Job;character:Progress;skill:Progress;gold:number;stats:Stats;legacy:SaveV1['legacy']|null;settled:string[];run:Run|null;id?:string;name?:string;appearance?:Appearance;roster?:RosterEntry[];wardrobe?:Wardrobe;records?:RunRecords;achievements?:AchievementState};
function amount(n:number){if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid amount');return n;}
function add(a:number,b:number){return amount(amount(a)+amount(b));}
export function gainRun(p:Progress,xp:number):Progress{let level=p.level,total=add(p.xp,xp);while(total>=level*5){total-=level*5;level++;}return {level,xp:total};}
export function gainPermanent(p:Progress,xp:number):Progress{let level=p.level,total=add(p.xp,xp);while(total>=level*10){total-=level*10;level++;}return {level,xp:total};}
export const gain=gainPermanent;
export const defaultAppearance=():Appearance=>({hair:0,hairColor:0,face:0,skin:0});
export function profile(old?:SaveV1):Profile{return {id:'char-1',name:'冒險者',appearance:defaultAppearance(),body:'male',inventory:emptyInventory(),job:'novice',character:old?.character??{level:1,xp:0},skill:old?.skill??{level:1,xp:0},gold:old?.gold??0,legacy:old?.legacy??null,stats:{str:1,agi:1,vit:1,int:1,dex:1,luk:1},settled:[],run:null};}
export function maxHp(p:Profile){return 100+effective(p).vit*5+forgeStat(p,'hp');} // 精靈王之心生命詞條
export function enter(p:Profile,id:string):Profile{if(p.run||!id||p.settled.includes(id))throw Error('Cannot enter');const s=supplies(p),hp=maxHp(p)+(s.ration?20:0);return {...p,supplies:{...s,ration:false},run:{id,phase:'active',progress:{level:1,xp:0},gold:0,hp,maxHp:hp,skillXp:0,characterXp:0,carryMaterials:{},carryGold:0,carryCards:{}}};}
function active(p:Profile):Run{if(!p.run||p.run.phase!=='active')throw Error('Run not active');return p.run;}
export function pause(p:Profile):Profile{return {...p,run:{...active(p),phase:'paused'}};}
export function resume(p:Profile):Profile{if(p.run?.phase!=='paused')throw Error('Not paused');return {...p,run:{...p.run,phase:'active'}};}
// 永久經驗依副本存活時長（2026-12-12 定版）：15 分鐘=45 點（T1 基準），
// 每 90 秒 4.5 點線性無條件捨去（7.5 分鐘=22 點），T 階倍率遞增，上限以 15 分鐘計。
// Lv1→10 門檻總和 450（level*10），T1 通關 45 點/場，10 場到 Lv10。
export function permanentXpForDuration(durationSec:number,dungeon?:string):number{
 const tier=DUNGEON_EQUIP_TIER[dungeon??'forest']??1;
 const capped=Math.max(0,Math.min(900,Math.floor(durationSec)));
 return Math.floor(capped/90*(BALANCE.xpByDuration.basePer15Min/10)*(BALANCE.xpByDuration.tierMul[tier-1]??1));
}
export function permanentXpForRun(r:Run):number{
 if(r.durationSec===undefined)return r.characterXp; // 舊局未記錄時長：依舊制已累積經驗結算，不倒退
 // 通關（7 波打完提前打王）以完整 15 分鐘計：快速推波不懲罰永久經驗，10 場通關到 Lv10 不變。
 return permanentXpForDuration(r.outcome==='clear'?900:r.durationSec,r.dungeon);
}
export function reward(p:Profile,xp:number,gold:number,skillXp:number):Profile{const r=active(p);amount(skillXp);
 // 副本經驗進局內等級；永久角色經驗結算依時長，擊殺不再直接給。技能經驗依副本經驗比例累積（小數進位）。
 const carry=(r.skillXpCarry??0)+xp*BALANCE.kill.skillRate;const gained=Math.floor(carry);
 return {...p,run:{...r,progress:gainRun(r.progress,xp),gold:add(r.gold,gold),skillXp:add(r.skillXp,gained),skillXpCarry:carry-gained}};}
export function spendChest(p:Profile,cost:number):Profile{const r=active(p);amount(cost);if(r.gold<cost)throw Error('Insufficient dungeon gold');return {...p,run:{...r,gold:r.gold-cost}};}
export function finish(p:Profile,outcome:'clear'|'exit'|'dead'):Profile{if(!p.run||p.run.phase==='finished')throw Error('Cannot finish');return {...p,run:{...p.run,phase:'finished',outcome}};}
export function damage(p:Profile,n:number):Profile{const r=active(p);const hp=Math.max(0,r.hp-amount(n));const next={...p,run:{...r,hp}};return hp===0?finish(next,'dead'):next;}
export function settle(p:Profile):Profile{const r=p.run;if(!r||r.phase!=='finished'||p.settled.includes(r.id))throw Error('Cannot settle');const diff=difficulties[r.difficulty??'normal'];const rec=p.records??{};const clears={...(rec.clears??{})};if(r.outcome==='clear'&&r.dungeon)clears[`${r.dungeon}:${r.difficulty??'normal'}`]=(clears[`${r.dungeon}:${r.difficulty??'normal'}`]??0)+1;const cards={...(p.cards??{})};for(const [k,n] of Object.entries(r.carryCards??{}))cards[k]=(cards[k]??0)+n;
return awardLevels(p,{...(r.outcome==='clear'?advance(p,'clear'):p),cards,character:gainPermanent(p.character,permanentXpForRun(r)),skill:gainPermanent(p.skill,r.skillXp),gold:add(p.gold,r.outcome==='clear'?Math.round(BALANCE.clear.gold*diff.goldMul*(r.affix==='timed'?BALANCE.affix.timedGoldMul:1)):0),guildXP:(p.guildXP??0)+(r.outcome==='clear'?BALANCE.clear.guildXp:0),records:{clears,eliteKills:(rec.eliteKills??0)+(r.eliteKills??0),bossKills:(rec.bossKills??0)+(r.bossKills??0),forestKingKills:(rec.forestKingKills??0)+((r.forestKingKill||(r.outcome==='clear'&&r.dungeon==='forest'))?1:0)},settled:[...p.settled,r.id],run:null});}

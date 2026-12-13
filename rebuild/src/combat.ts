import {deal,type Report,type Source} from './report';
const MONSTER_NAMES=['slime','bat','skeleton','archer','charger','summoner','splitter'];
import {advance} from './guild';
import {harvest,enchantHit} from './supplies';
import {supportStat} from './support';
import {regionalReward} from './forge';import {grant,equippedWeaponStyle,DUNGEON_EQUIP_TIER,makeItem} from './equipment';
import {forgeStat} from './forge';import {SKILL_AFFIX_POOL} from './skill-affix';import {awakeningStat} from './awakening';
import {awakeTick,trialKill} from './awakening';
import {resonance,hit} from './reactions';
import {partyTick,target,allyPassive,type Ally} from './party';
import {petCombat} from './pet-combat';
import {petXP} from './growth';
import {smartMove,unstuck} from './strategy';
import {assistOf,pickAutoSkill,pickAutoLoot} from './assist';
import {type Profile,damage,reward,finish,gainRun} from './domain';
import {derivedStats} from './stats';
import {pending,attackPower,attackCooldown,skills,effectiveRank,buffRank,branchStack} from './skills';
import {rollQualityTreasure,treasureRate,qualityTier,expDecayFactor} from './quality';
import {freshLoot,open,pick,lootDamageBonus,lootHasteCut,lootGuardCut,lootFortuneBonus,type ChestState} from './loot';
import {choose,choices} from './skills';
import {difficulties,monsterTypes,spawnTypeForDungeon,pickStageMonster,stageMonsterOf,waveTargetFor,elfKingdomTierHp,KINGDOM_MINI_ATTACKS,ELF_KING_HEART,ELF_KING_HEART_TIER_MUL,elfKingNameFor,MINION_HP,monsterLevelAt,monsterLevelHpMul,monsterLevelDmgMul,monsterLevelXp,type AffixId,type Difficulty} from './content';
import {BALANCE} from './balance';
import {cardIdFor,cardDropChance} from './cards';
import {miniBossTimes,bigBossTime,chestCostFor,rollElf,elfSpawnAt,miniBossHp,bigBossHp,kingdomMiniHp,kingdomBossHp,grantElfKingdomRewards,ELF_COLORS} from './timed';
import {trackKill,trackChest} from './achievements';
import {talentCores,talentFx} from './talent-web';
import {pushOutOfProps} from './dungeon-props';
export type Point={x:number;y:number};
export function enemyRadius(e:Enemy){return e.bigBoss||e.kingdomBoss?34:e.boss?24:e.elite?18:13;} // 與新體型同步
export type Enemy=Point&{level?:number;type?:number;variant?:number;boss?:boolean;bigBoss?:boolean;kingdomBoss?:boolean;kingdomMini?:boolean;kingdomAtk?:number;elf?:boolean;elfColor?:number;fleeUntil?:number;mark?:number;slow?:number;partyScaled?:boolean;hp:number;poison?:number;wet?:number;burn?:number;burnPower?:number;elite?:boolean;cd?:number;charge?:number;windup?:number;atkT?:number;tx?:number;ty?:number;hitDone?:boolean;maxHp?:number;phase?:number;kbx?:number;kby?:number;riot?:boolean;skillIdx?:number;bossSkill?:string};
export type Drop=Point&{xp:number;gold:number};
// 怪物投射物（2026-12-12）：箭矢直線、魔法彈微追蹤、精英/森王魔法範圍彈；可閃避、命中才扣血。
export type Projectile=Point&{vx:number;vy:number;dmg:number;kind:'arrow'|'magic'|'aoe';ttl:number;homing?:number};
export type BossDrop={name:string;quality:string;x?:number;y?:number;slot?:string};
export type ElfState={planned:boolean;spawnAt:number;state:'waiting'|'active'|'escaped'|'killed'|'done';countdown:number};
export type KingdomState={minisSpawned:number;minisKilled:number;bigSpawned:boolean};
export type Battle={report?:Report;healing?:number;received?:number;bossWave?:number;chest?:Point;timeLimit?:number;motion?:{x:number;y:number;time:number;escape:number};autoV?:{x:number;y:number;t:number};vel?:{x:number;y:number};allies?:Ally[];goal?:number;loot?:ChestState;chests:Point[];dungeonId?:string;miniBosses?:number;bigBossSpawned?:boolean;settleAt?:number;elf?:ElfState;portal?:Point;kingdom?:KingdomState;riots?:number;waveQueue?:number;waveSpawnAcc?:number;nextRiotAt?:number;lastRiotAt?:number;waveStartKills?:number;zones?:{x:number;y:number;r:number;ttl:number;delay:number;dmg:number;kind:string;tick:number}[];kingdomReturn?:{time:number;battle:Battle};autoChoose?:boolean;cooldowns?:Record<string,number>;buffs?:Record<string,{active:number;cd:number;applied?:number}>;player:Point;enemies:Enemy[];drops:Drop[];time:number;spawn:number;attack:number;kills:number;region?:number;difficulty?:Difficulty;affix?:AffixId|null;eliteKills?:number;bossKills?:number;bossDrops?:BossDrop[];cardDrops?:{id:string;x:number;y:number}[];healDrops?:Point[];magnetDrops?:Point[];arrows?:Projectile[];combo?:number;comboT?:number;bestCombo?:number;talent?:{stacks:number;rage:number;sac:number;undying?:boolean;guardCd:number}};

// 結算自動回收（2026-12-12 使用者要求）：結算時地上未撿的經驗/金幣/卡片直接吸到身上帶出，
// 裝備掉落當下已 grant 進背包（背包滿時依既有規則未發放、不假造），一併計入回收標示。
// 通關/死亡/退出皆適用；清空地面清單防重複回收，run.autoCollected 供結算畫面標示。
export function collectGroundDrops(p:Profile,b:Battle):Profile{
 const r=p.run;if(!r)return p;
 const drops=b.drops??[],cards=b.cardDrops??[],equip=b.bossDrops??[];
 if(!drops.length&&!cards.length&&!equip.length)return p;
 const xp=drops.reduce((a,d)=>a+d.xp,0);
 const gold=drops.reduce((a,d)=>a+d.gold+lootFortuneBonus(b.loot?.owned.fortune??0),0);
 const carryCards={...(r.carryCards??{})};
 for(const c of cards)carryCards[c.id]=(carryCards[c.id]??0)+1;
 const prev=r.autoCollected??{xp:0,gold:0,cards:0,equipment:0};
 b.drops=[];b.cardDrops=[];b.bossDrops=[];
 const carry=(r.skillXpCarry??0)+xp*BALANCE.kill.skillRate;const gained=Math.floor(carry);
 return {...p,run:{...r,progress:gainRun(r.progress,xp),gold:r.gold+gold,
  skillXp:r.skillXp+gained,skillXpCarry:carry-gained,carryCards,
  autoCollected:{xp:prev.xp+xp,gold:prev.gold+gold,cards:prev.cards+cards.length,equipment:prev.equipment+equip.length}}};
}
export const freshBattle=():Battle=>({player:{x:400,y:300},enemies:[],drops:[],chests:[],time:0,spawn:0,attack:0,kills:0});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
// 難度 v4：怪物血量/傷害隨區域與局內時間成長（balance.monster）。
export function monsterHpMul(time:number,region:number){return BALANCE.monster.hpMul*(BALANCE.monster.regionHpMul[region]??1)*(1+BALANCE.monster.timeHpPerMin*time/60);} // 普通/精英/暴動/召喚小怪血×5，王走 bossHp×20 分開
export function monsterDmgMul(time:number,region:number){return (BALANCE.monster.regionDmgMul[region]??1)*(1+BALANCE.monster.timeDmgPerMin*time/60);}
export function spawnInterval(time:number){const m=BALANCE.monster;const t=Math.min(1,time/m.spawnRampSec);return m.spawnIntervalStart+(m.spawnIntervalEnd-m.spawnIntervalStart)*t;}
// R2 邊界修復＋卡住修復：戰場 800×600，直向手機鏡頭 zoom 後整高可見，
// 上方 HUD 約佔 110 世界單位、下方技能列約 70；掉落／寶箱／傳送門夾在
// HUD 安全區（x56..744、y124..500），不再被 HUD 切掉。舊存檔已卡邊緣的
// 掉落，暫停中也會被夾回安全區（clampBattleDrops）。
// 副本面積擴大5倍（2026-12-12）：5400x4050（舊2400x1800的5.06倍面積），中心仍(400,300)舊存檔位置不變。
export const ARENA={w:5400,h:4050,x0:-2300,y0:-1725,dropMargin:40,pickupRadius:28,magnetRadius:120,safe:{left:-2260,right:3060,top:-1685,bottom:2285}};
export function clampToArena<T extends Point>(pt:T,margin=ARENA.dropMargin):T{
 if(margin===ARENA.dropMargin){
  pt.x=Math.max(ARENA.safe.left,Math.min(ARENA.safe.right,pt.x));
  pt.y=Math.max(ARENA.safe.top,Math.min(ARENA.safe.bottom,pt.y));
 }else{
  pt.x=Math.max(ARENA.x0+margin,Math.min(ARENA.x0+ARENA.w-margin,pt.x));
  pt.y=Math.max(ARENA.y0+margin,Math.min(ARENA.y0+ARENA.h-margin,pt.y));
 }
 return pt;
}
/** 把掉落／寶箱／傳送門夾回 HUD 安全區（暫停恢復舊局時也要呼叫）。 */
export function clampBattleDrops(b:Battle):void{
 for(const d of b.drops){clampToArena(d);pushOutOfProps(d,6);}
 for(const c of b.chests??[]){clampToArena(c);pushOutOfProps(c,10);}
 for(const h of b.healDrops??[]){clampToArena(h);pushOutOfProps(h,6);}
 for(const m of b.magnetDrops??[]){clampToArena(m);pushOutOfProps(m,6);}
 for(const d of b.bossDrops??[])if(d.x!==undefined&&d.y!==undefined){const pt={x:d.x,y:d.y};clampToArena(pt);pushOutOfProps(pt,8);d.x=pt.x;d.y=pt.y;}
 for(const d of b.cardDrops??[]){clampToArena(d);pushOutOfProps(d,8);}
 if(b.portal)clampToArena(b.portal);
}
export type HitFx={x:number;y:number;n:number;crit:boolean};
function toward(a:Point,b:Point,s:number){const d=distance(a,b);return d?{x:(b.x-a.x)/d*s,y:(b.y-a.y)/d*s}:{x:0,y:0};}
export type BattleEvent=`cast:${string}`|`attack:${string}`|`matk:${string}`|`combo:${number}`|'attack'|'cast'|'hit'|'death'|'bossPhase'|'bossWarn'|'miniBoss'|'bigBoss'|'bossDown'|'elfSpawn'|'elfEscape'|'elfKilled'|'kingdomEnter'|'kingdomBoss'|'kingdomReturn'|'cardDrop'|'cardPickup'|'healPickup'|'magnetPickup'|'riot';
export const WAVE_KILL_TARGET=300;export const TOTAL_WAVES=7; // WAVE_KILL_TARGET 為舊預設；實際波次要求依關卡 waveTargetFor（240/280/320/360/400）
export function waveKills(b:Battle){return Math.max(0,b.kills-(b.waveStartKills??0));}
export const WAVE_SIZE=300;export const WAVE_SPAWN_PER_SEC=40; // 300 隻分批陸續湧入（每秒一批 40 隻，約 7.5 秒出完），不一次生成卡死畫面
export function spawnWave(b:Battle,region:number,diff:{hpMul:number}){
 b.riots=(b.riots??0)+1;b.lastRiotAt=b.time;b.nextRiotAt=b.time+120;b.waveStartKills=b.kills;
 b.waveQueue=(b.waveQueue??0)+WAVE_SIZE; // 只排隊，step 內分批生成
}
/** 分批生成波次怪物：每秒 WAVE_SPAWN_PER_SEC 隻，生成位置在玩家周圍環形陸續湧入。 */
export function drainWaveQueue(b:Battle,region:number,diff:{hpMul:number},dt:number){
 if(!b.waveQueue||b.waveQueue<=0)return;
 b.waveSpawnAcc=(b.waveSpawnAcc??0)+WAVE_SPAWN_PER_SEC*dt;
 let n=Math.min(b.waveQueue,Math.floor(b.waveSpawnAcc));
 if(n<=0)return;
 b.waveSpawnAcc-=n;b.waveQueue-=n;
 const level=monsterLevelAt(b.dungeonId,b.time,'normal');
 for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2;const rad=520+Math.random()*180;const pick=pickStageMonster(Math.random,b.dungeonId);const type=pick.monster.type;const hp=Math.max(1,Math.round(monsterTypes[type].hp*pick.monster.hpMul*0.5*diff.hpMul*monsterHpMul(b.time,region)*monsterLevelHpMul(level,b.dungeonId)));
  b.enemies.push(clampToArena({x:b.player.x+rad*Math.cos(a),y:b.player.y+rad*0.72*Math.sin(a),hp,maxHp:hp,type,variant:pick.variant,level,cd:0,riot:true},16));}
}
/** 下一波功能鍵：提前召喚下一波 300 隻，2 分鐘計時重置。 */
export function callNextWave(p:Profile,b:Battle):boolean{
 if(!p.run||p.run.phase!=='active'||b.kingdom)return false;
 if((b.riots??0)>=TOTAL_WAVES)return false; // 7波打完直接打王
 if((b.riots??0)>0&&waveKills(b)<waveTargetFor(b.dungeonId))return false; // 擊殺達標才能下一波
 const region=b.region??0;spawnWave(b,region,difficulties[p.run.difficulty??'normal']);return true;
}
// 手寫戰鬥拷貝（2026-12-13 卡死根治）：structuredClone 整場（250 怪＋
// 掉落）桌機量測 1.2ms/步、X3 每幀 3 步，手機數倍直接卡死。只拷貝
// step 會原地修改的欄位（敵人/掉落/投射物/區域/增益/冷卻/隊友/寶箱
// 狀態），其餘欄位淺拷貝共用；kingdomReturn 不在 step 內修改（通關
// 時另行 structuredClone 還原），共用安全。舊存檔欄位缺失皆容忍。
export function cloneBattle(old:Battle):Battle{
 const cp=<T extends object>(a:T[]|undefined)=>a?.map(x=>({...x}));
 return {...old,
  player:{...old.player},vel:old.vel?{...old.vel}:undefined,motion:old.motion?{...old.motion}:undefined,autoV:old.autoV?{...old.autoV}:undefined,
  enemies:old.enemies.map(e=>({...e})),drops:cp(old.drops)??[],chests:cp(old.chests)??[],
  healDrops:cp(old.healDrops),magnetDrops:cp(old.magnetDrops),cardDrops:cp(old.cardDrops),
  bossDrops:cp(old.bossDrops),arrows:cp(old.arrows),zones:cp(old.zones),allies:cp(old.allies),
  chest:old.chest?{...old.chest}:undefined,portal:old.portal?{...old.portal}:undefined,
  elf:old.elf?{...old.elf}:undefined,kingdom:old.kingdom?{...old.kingdom}:undefined,
  talent:old.talent?{...old.talent}:undefined,report:old.report?{...old.report}:undefined,
  cooldowns:old.cooldowns?{...old.cooldowns}:undefined,
  buffs:old.buffs?Object.fromEntries(Object.entries(old.buffs).map(([k,v])=>[k,{...v}])):undefined,
  loot:old.loot?{...old.loot,offers:[...old.loot.offers],banished:[...old.loot.banished],owned:{...old.loot.owned}}:undefined};
}
export function step(p:Profile,old:Battle,dt:number,input:Point,auto:boolean):{profile:Profile;battle:Battle;events?:BattleEvent[];hits?:HitFx[]}{
 if(p.run?.phase!=='active'){clampBattleDrops(old);return {profile:p,battle:old};}
 // 升級三選一彈出時計時暫停（battle 不推進，b.time 不增加），避免玩家被懲罰。
 const portalNear=!!old.portal&&distance(old.portal,old.player)<60; // 傳送門前不被三選一/寶箱面板凍結卡死，進門時自動結清待選
 if(pending(p)&&!portalNear){if(assistOf(p).autoPick&&assistOf(p).autoSkill){const offers=choices(p);const pickId=pickAutoSkill(p,offers.map(s=>s.id));const offer=offers.find(o=>o.id===pickId)??offers[0];return {profile:choose(p,offer.id,offer.branch,offer.quality),battle:old};}return {profile:p,battle:old};}
 if(old.loot?.offers.length&&!portalNear){if(assistOf(p).autoPick&&assistOf(p).autoChest){const n=pick(p,old.loot,pickAutoLoot(p,old.loot.offers));return {profile:n.profile,battle:{...old,loot:n.loot}};}return {profile:p,battle:old};}
 dt=Math.max(0,Math.min(.05,dt));const events:BattleEvent[]=[];const initialHp=p.run.hp;const dv=derivedStats(p);const cores=talentCores(p);const tfx=talentFx(p);const diff=difficulties[p.run.difficulty??'normal'];const affix=p.run.affix??null;const region=old.region??(old.goal===60?2:old.goal===45?1:0);
 // 玩家承傷（階段 B：霸體＋聖盾減免，低血量時不滅誓約再減傷）。
 const hitDamage=(base:number)=>{const low=!!p.run&&p.run.hp<p.run.maxHp*.3;return Math.max(1,Math.round((base-buffRank(p,b,'guard')-buffRank(p,b,'ward')-0.8*buffRank(p,b,'tough')-1.2*buffRank(p,b,'ironwill')-1*buffRank(p,b,'manashield')-1.4*buffRank(p,b,'thorns')-lootGuardCut(b.loot?.owned.guard??0))*(1-Math.min(.9,(forgeStat(p,'guard')+awakeningStat(p,'guard'))/100))*(1-(low?dv.guardBonus:0))));};
 const b=cloneBattle(old);b.time+=dt;if(p.run)p={...p,run:{...p.run,durationSec:Math.floor(Math.min(900,b.time))}}; // 永久經驗依時長結算
 // 被動觸發式增益 tick：冷卻到自動觸發、持續秒數倒數、到期進冷卻；生命強化臨時最大 HP 到期回收。
 b.buffs??={};
 for(const s of skills){if(s.kind!=='passive')continue;const rank=effectiveRank(p,s.id);if(!rank)continue;
  const st=b.buffs[s.id]??={active:0,cd:0};b.buffs[s.id]=st;
  if(st.active>0){st.active=Math.max(0,st.active-dt);
   if(st.active<=0){st.cd=Math.max(0,((s.buffCd??14)-(s.buffDur??8))*(1-Math.min(.6,.08*branchStack(p,s.id,'cd'))));
    if(s.id==='vitality'&&st.applied&&p.run){const applied=st.applied;st.applied=0;p={...p,run:{...p.run,maxHp:Math.max(1,p.run.maxHp-applied),hp:Math.min(p.run.hp,Math.max(1,p.run.maxHp-applied))}};}}}
  else if(st.cd>0)st.cd=Math.max(0,st.cd-dt);
  else{st.active=(s.buffDur??8)+1.5*branchStack(p,s.id,'duration');events.push(('cast:'+s.id) as BattleEvent);
   if(s.id==='vitality'&&p.run){const bonus=15*rank;st.applied=bonus;p={...p,run:{...p.run,maxHp:p.run.maxHp+bonus,hp:Math.min(p.run.maxHp+bonus,p.run.hp+bonus)}};}}}
 Object.assign(dv,derivedStats(p,b));if((b.comboT??0)>0){b.comboT=Math.max(0,(b.comboT??0)-dt);if(b.comboT<=0)b.combo=0;}b.spawn-=dt;b.attack-=dt;b.loot??=freshLoot();b.chests??=[];
 const hits:HitFx[]=[];
 // 舊存檔／邊界外掉落回收：夾回可拾取範圍（不改掉落價值）。
 for(const d of b.drops)clampToArena(d);
 for(const c of b.chests)clampToArena(c);
 if(b.portal)clampToArena(b.portal);
 for(const e of b.enemies)clampToArena(e,16);
 // 小精靈彩蛋：進副本第一步擲一次 5%，決定本局是否會出現。
 if(b.elf===undefined)b.elf={planned:rollElf(Math.random),spawnAt:elfSpawnAt(Math.random),state:'waiting',countdown:BALANCE.elf.countdownSec};
 // 大 BOSS 擊殺後的 5 秒結算窗口：畫面凍結（不生成、不承傷），時間到即通關。
 if(b.settleAt!==undefined){if(b.time>=b.settleAt+BALANCE.timed.settleDelaySec&&p.run?.phase==='active')p=finish(collectGroundDrops(p,b),'clear');return {profile:p,battle:b,events};}
 // 限時副本制（2026-12-11 新設計）：定時小 BOSS／大 BOSS，取代舊的 90 秒波次。
 if(!b.kingdom){
  const times=miniBossTimes(affix);const mb=b.miniBosses??0;
  if(mb<times.length&&b.time>=times[mb]){b.miniBosses=mb+1;const level=monsterLevelAt(b.dungeonId,b.time,'mini');const hp=Math.round(miniBossHp(region,p.run!.difficulty??'normal')*monsterLevelHpMul(level,b.dungeonId));const pick=pickStageMonster(Math.random,b.dungeonId);b.enemies.push(clampToArena({x:b.player.x,y:b.player.y+320,hp,maxHp:hp,boss:true,type:pick.monster.type,variant:pick.variant,level,phase:0,cd:0},16));events.push('miniBoss');}
  if(!b.bigBossSpawned&&(b.time>=bigBossTime(affix)||((b.riots??0)>=TOTAL_WAVES&&waveKills(b)>=waveTargetFor(b.dungeonId)))){b.bigBossSpawned=true;const level=monsterLevelAt(b.dungeonId,b.time,'big');const hp=Math.round(bigBossHp(region,p.run!.difficulty??'normal')*monsterLevelHpMul(level,b.dungeonId));b.enemies.push(clampToArena({x:b.player.x,y:b.player.y+320,hp,maxHp:hp,boss:true,bigBoss:true,level,phase:0,cd:0},16));events.push('bigBoss');}
 }
 // 小精靈生成（5 分鐘過後隨機時刻，只出現一隻）與 30 秒倒數。
 if(!b.kingdom&&b.elf.planned&&b.elf.state==='waiting'&&b.time>=b.elf.spawnAt){
  b.elf.state='active';b.elf.countdown=BALANCE.elf.countdownSec;
  const a=Math.random()*Math.PI*2;
  b.enemies.push({x:b.player.x+Math.cos(a)*260,y:b.player.y+Math.sin(a)*260,hp:BALANCE.elf.hitsToKill,maxHp:BALANCE.elf.hitsToKill,type:0,elf:true,cd:0});
  events.push('elfSpawn');
 }
 if(b.elf.state==='active'){b.elf.countdown-=dt;if(b.elf.countdown<=0){b.elf.countdown=0;b.elf.state='escaped';b.enemies=b.enemies.filter(e=>!e.elf);events.push('elfEscape');}}
 // 精靈國度：約 10 隻小 BOSS 強度彩色小精靈（每 2 秒出一隻），殺光後出大 BOSS；無時間限制。
 if(b.kingdom){
  if(b.kingdom.minisSpawned===0&&b.enemies.length===0&&b.spawn>0.5)b.spawn=0.5; // 舊卡死存檔恢復：進國度第一隻立即生成，不再 0/10 卡住
  if(b.spawn<=0&&b.kingdom.minisSpawned<BALANCE.elf.kingdomMinis&&b.enemies.length<80){
   b.spawn=0.8;const i=b.kingdom.minisSpawned;b.kingdom.minisSpawned++;
   const level=monsterLevelAt(b.dungeonId,b.kingdomReturn?.time??b.time,'mini');const hp=Math.round(kingdomMiniHp(region,p.run!.difficulty??'normal')*monsterLevelHpMul(level,b.dungeonId)*elfKingdomTierHp(DUNGEON_EQUIP_TIER[b.dungeonId??'forest']??1));const a=b.time*2.399+i;
   b.enemies.push(clampToArena({x:b.player.x+430*Math.cos(a),y:b.player.y+310*Math.sin(a) /* 國度小精靈生成圈縮小，進場不拖沓 */,hp,maxHp:hp,type:0,elfColor:i%ELF_COLORS.length,kingdomMini:true,kingdomAtk:i%20,level,cd:0},16));
  }else if(b.kingdom.minisKilled>=BALANCE.elf.kingdomMinis&&!b.kingdom.bigSpawned&&b.enemies.length<80){
   b.kingdom.bigSpawned=true;const level=monsterLevelAt(b.dungeonId,b.kingdomReturn?.time??b.time,'big');const hp=Math.round(kingdomBossHp(region,p.run!.difficulty??'normal')*monsterLevelHpMul(level,b.dungeonId)*elfKingdomTierHp(DUNGEON_EQUIP_TIER[b.dungeonId??'forest']??1));
   b.enemies.push(clampToArena({x:b.player.x,y:b.player.y+320,hp,maxHp:hp,boss:true,kingdomBoss:true,level,phase:0,cd:0},16));events.push('kingdomBoss');
  }
 }
 if(b.spawn<=0&&b.enemies.length<BALANCE.monster.maxEnemies&&!b.kingdom){b.spawn=spawnInterval(b.time);const a=b.time*2.399;const pick=pickStageMonster(Math.random,b.dungeonId);const type=pick.monster.type;const elite=Math.random()<BALANCE.elite.chance;const base=monsterTypes[type];const level=monsterLevelAt(b.dungeonId,b.time,elite?'elite':'normal');const hp=Math.round(base.hp*pick.monster.hpMul*(elite?BALANCE.elite.hpMul:1)*diff.hpMul*monsterHpMul(b.time,region)*monsterLevelHpMul(level,b.dungeonId));b.enemies.push(clampToArena({x:b.player.x+560*Math.cos(a),y:b.player.y+400*Math.sin(a) /* 生成在畫面外走進來，不在眼前冒出 */,hp,maxHp:hp,type,variant:pick.variant,level,elite:elite||undefined,cd:0},16));}
 // 怪物暴動（2026-12-13 使用者規則）：每 2 分鐘暴動一次，畫面怪物增加 300 隻普通怪。
 // 暴動怪血量 0.5 倍（割草素材）、經驗/金幣/掉落機率 0.1 倍（不膨脹經濟）；
 // 只聚攏碰撞攻擊不放技能。渲染只畫最近 170 隻普通怪＋精英以上（main/monster-art），
 // 邏輯全數保留，HUD 顯示怪物總數。
 const riotDue=b.time>=(b.nextRiotAt??120*((b.riots??0)+1));
 const autoWave=!!assistOf(p).autoNextWave&&(b.riots??0)<TOTAL_WAVES&&b.time-(b.lastRiotAt??-99)>=5&&(((b.riots??0)===0&&b.enemies.length<40&&b.time>=10)||waveKills(b)>=waveTargetFor(b.dungeonId)); // 自動下一波：擊殺達標自動召喚
 if(!b.kingdom&&(b.riots??0)<TOTAL_WAVES&&(riotDue||autoWave)){spawnWave(b,region,diff);events.push('riot');}
 if(!b.kingdom)drainWaveQueue(b,region,diff,dt); // 分批湧入，不一次生成 300 隻
 let v=input;const assist=assistOf(p);
 // 掛機決策降頻（怪群效能）：smartMove 最多每 0.05 遊戲秒重算一次
 // （60fps 時每 3 步），沿用上次決策向量含避險節流幅度，平衡模擬驗證不暴斃。
 if(auto&&assist.autoMove&&!v.x&&!v.y){
  if(b.enemies.length>150&&b.autoV&&b.time-b.autoV.t<0.05&&b.elf?.state!=='active'&&!b.portal)v={x:b.autoV.x,y:b.autoV.y};
  else{v=b.elf?.state==='active'||b.portal?smartMove(p,b,assist):unstuck(b,smartMove(p,b,assist),dt);b.autoV={x:v.x,y:v.y,t:b.time};}} // 自動掛機上限同一移速（vn 封頂 1×moveSpeed）；向量大小保留 AI 避險節流，強制全速會衝入怪群暴斃（深淵模擬驗證）
 // 移動平滑（隨機跳動修復）：輸入方向/掛機方向以加速度趨近，不瞬間反向；
 // 速度向量存 battle.vel（舊存檔無此欄位時從零開始，存檔相容）。
 const vn=Math.max(1,Math.hypot(v.x,v.y));
 const tv={x:v.x/vn*dv.moveSpeed,y:v.y/vn*dv.moveSpeed};
 b.vel??={x:0,y:0};
 const accel=1-Math.exp(-dt*9);
 b.vel.x+=(tv.x-b.vel.x)*accel;b.vel.y+=(tv.y-b.vel.y)*accel;
 if(Math.hypot(tv.x,tv.y)<1&&Math.hypot(b.vel.x,b.vel.y)<4)b.vel={x:0,y:0};
 b.player.x=Math.max(ARENA.x0+12,Math.min(ARENA.x0+ARENA.w-12,b.player.x+b.vel.x*dt));
 b.player.y=Math.max(ARENA.y0+12,Math.min(ARENA.y0+ARENA.h-12,b.player.y+b.vel.y*dt));pushOutOfProps(b.player,8); // 不穿石柱/樹木/岩石
 p=partyTick(p,b,dt);
 for(const e of b.enemies){e.mark=Math.max(0,(e.mark??0)-dt);e.slow=Math.max(0,(e.slow??0)-dt);
  // 擊退改速度衰減滑動，不再瞬間瞬移 7-12px（隨機跳動感來源之一）。
  if(e.kbx||e.kby){e.x+=(e.kbx??0)*dt;e.y+=(e.kby??0)*dt;const decay=Math.exp(-dt*10);e.kbx=(e.kbx??0)*decay;e.kby=(e.kby??0)*decay;if(Math.hypot(e.kbx,e.kby)<3){e.kbx=0;e.kby=0;}clampToArena(e,16);}
  // 小精靈：每受擊往玩家反方向逃跑（受擊加速見 report.ts deal），平時也緩慢遠離玩家；不攻擊、不承接隊友反擊。
  if(e.elf){const boost=b.time<(e.fleeUntil??0)?BALANCE.elf.fleeBoostMul:1;const away=toward(e,{x:e.x+(e.x-b.player.x),y:e.y+(e.y-b.player.y)},BALANCE.elf.speed*boost*dt);e.x=Math.max(ARENA.x0+12,Math.min(ARENA.x0+ARENA.w-12,e.x+away.x));e.y=Math.max(ARENA.y0+12,Math.min(ARENA.y0+ARENA.h-12,e.y+away.y));pushOutOfProps(e,7);continue;}
  const type=e.type??0,behavior=e.boss?'boss':monsterTypes[type]?.behavior??'chase';
  // 怪群效能：遠處普通怪（>520px）只做簡化聚攏移動，不建攻擊閉包/不查目標，精靈追擊時不卡。
  if(!e.boss&&!e.elite&&!e.kingdomMini&&!e.elf){const dx=b.player.x-e.x,dy=b.player.y-e.y;const d2=dx*dx+dy*dy;
   if(d2>520*520){const d=Math.sqrt(d2)||1;const sp=45*(1+BALANCE.monster.speedPerMin*b.time/60)*monsterTypes[type].speed*(stageMonsterOf(b.dungeonId,e.variant)?.speedMul??1)*((e.slow??0)>0?.5:1);
    e.x+=dx/d*sp*dt;e.y+=dy/d*sp*dt;clampToArena(e,16);continue;}}
  // 普通怪快速路徑（2026-12-13 卡死根治）：只聚攏移動，不建攻擊閉包、
  // 不查目標/傷害公式；精英/小王/大王/國度小王走完整邏輯。
  if(!e.boss&&!e.elite&&!e.kingdomMini){
   e.windup=0;e.atkT=0;
   const t:ReturnType<typeof target>=b.allies?.length?target(b,e):b.player;const dx=t.x-e.x,dy=t.y-e.y;const distT=Math.hypot(dx,dy);
   if(distT>0.01){ /* 普通怪一律聚攏（含遠程型） */
    const sp=45*(1+BALANCE.monster.speedPerMin*b.time/60)*monsterTypes[type].speed*(stageMonsterOf(b.dungeonId,e.variant)?.speedMul??1)*((e.slow??0)>0?.5:1)*(affix==='swift'?BALANCE.affix.swiftSpeedMul:1);
    e.x+=dx/distT*sp*dt;e.y+=dy/distT*sp*dt;clampToArena(e,16);}
   pushOutOfProps(e,7);
   if('hp' in t&&distance(e,t)<20&&Math.floor(b.time*5)>Math.floor(old.time*5)){const al=t as Ally;const a=allyPassive(al);al.hp=Math.max(0,al.hp-3*(1-Math.min(.9,(a.guard??0)/100)));deal(b,e,(a.thorn??0)*.2,'ally');}
   continue;}
  if((e.cd??0)>0)e.cd=Math.max(0,(e.cd??0)-dt);
  const t=target(b,e),distT=distance(e,t);
  // 怪物 distinct 攻擊（2026-12-12）：前搖預警可閃避、命中判定正確、傷害沿用 balance v4 縮放。
  const mdmg=(base:number)=>hitDamage(base*diff.dmgMul*monsterDmgMul(b.time,region)*monsterLevelDmgMul(e.level??monsterLevelAt(b.dungeonId,b.time,e.bigBoss?'big':e.boss?'mini':e.elite?'elite':'normal'),b.dungeonId)*(e.elite?BALANCE.monster.eliteDamageMul:1)*(stageMonsterOf(b.dungeonId,e.variant)?.dmgMul??1)*((e.kingdomMini||e.kingdomBoss)?1+0.35*((DUNGEON_EQUIP_TIER[b.dungeonId??'forest']??1)-1):1)*(e.boss?[1,1.15,1.3][Math.min(2,e.phase??0)]:1)); // 精靈國度傷害依 T1-T5 // 王三階段強度：傷害×1/1.15/1.3
  const hurt=(base:number)=>{if(p.run?.phase==='active'&&t===b.player){const bd=p.run.hp;p=damage(p,mdmg(base));b.received=(b.received??0)+Math.max(0,bd-(p.run?.hp??0));events.push('hit');}};
  const fire=(kind:Projectile['kind'],sp:number,base:number,homing=0)=>{const d=Math.max(1,Math.hypot((e.tx??t.x)-e.x,(e.ty??t.y)-e.y));(b.arrows??=[]).push({x:e.x,y:e.y-10,vx:((e.tx??t.x)-e.x)/d*sp,vy:((e.ty??t.y)-e.y)/d*sp,dmg:mdmg(base),kind,ttl:2.2,homing:homing||undefined});if(b.arrows.length>120)b.arrows.splice(0,b.arrows.length-120);};
  const names=MONSTER_NAMES;
  let busy=false;
  const skilled=!!e.boss||!!e.elite||!!e.kingdomMini; // 普通怪只聚攏碰撞攻擊，不放技能與投射物（2026-12-13）；精英/小王/大王保留
  if(!skilled&&(e.windup||e.atkT)){e.windup=0;e.atkT=0;}
  if((e.windup??0)>0){busy=true;e.windup=Math.max(0,(e.windup??0)-dt);
   if(e.windup<=0){events.push(('matk:'+(e.boss?'boss':names[type])) as BattleEvent);
    if(e.boss){const sk=e.bossSkill??'shock';const baseAng=Math.atan2(b.player.y-e.y,b.player.x-e.x);
     if(sk==='shock'){if(distance(e,b.player)<170)hurt(BALANCE.monster.bossShockDamage);}
     else if(sk==='fan'){for(const off of[-.5,-.25,0,.25,.5]){e.tx=e.x+Math.cos(baseAng+off)*320;e.ty=e.y+Math.sin(baseAng+off)*320;fire('aoe',210,BALANCE.monster.bossShockDamage*.55);}}
     else if(sk==='homing'){for(const off of[-.4,0,.4]){e.tx=e.x+Math.cos(baseAng+off)*320;e.ty=e.y+Math.sin(baseAng+off)*320;fire('magic',180,BALANCE.monster.bossShockDamage*.5,2.2);}}
     else if(sk==='summon'){for(let i=0;i<4;i++){const a=i/4*Math.PI*2;const pick=pickStageMonster(Math.random,b.dungeonId);const ty=pick.monster.type;const hp=Math.round(monsterTypes[ty].hp*pick.monster.hpMul*diff.hpMul*monsterHpMul(b.time,region)*monsterLevelHpMul(e.level??monsterLevelAt(b.dungeonId,b.time),b.dungeonId));b.enemies.push(clampToArena({x:e.x+Math.cos(a)*70,y:e.y+Math.sin(a)*50,hp,maxHp:hp,type:ty,variant:pick.variant,level:e.level,cd:1},16));}}
     else if(sk==='charge'){e.atkT=.6;e.hitDone=false;const d=Math.max(1,distT);e.tx=e.x+(b.player.x-e.x)/d*380;e.ty=e.y+(b.player.y-e.y)/d*380;}
     else if(sk==='zone'||sk==='rain'){const n=sk==='rain'?5:3;(b.zones??=[]).push(...Array.from({length:n},(_,i)=>({x:(e.tx??b.player.x)+((i*67)%120)-60,y:(e.ty??b.player.y)+((i*43)%90)-45,r:sk==='rain'?55:72,ttl:sk==='rain'?3.5:5,delay:.8,dmg:mdmg(BALANCE.monster.bossShockDamage*.45),kind:b.dungeonId??'forest',tick:0})));}
    }
    else if(e.kingdomMini){const atk=KINGDOM_MINI_ATTACKS[(e.kingdomAtk??0)%20];const baseAng=Math.atan2(b.player.y-e.y,b.player.x-e.x);
     const shoot=(ang:number,kind:Projectile['kind'],sp:number,base:number,homing=0)=>{e.tx=e.x+Math.cos(ang)*320;e.ty=e.y+Math.sin(ang)*320;fire(kind,sp,base,homing);};
     if(atk.kind==='jump'){e.atkT=.38;e.hitDone=false;}
     else if(atk.kind==='charge'){e.atkT=.55;e.hitDone=false;const d=Math.max(1,distT);e.tx=e.x+(b.player.x-e.x)/d*380;e.ty=e.y+(b.player.y-e.y)/d*380;}
     else if(atk.kind==='fan'||atk.kind==='spiral'||atk.kind==='cross'){for(let i=0;i<atk.count;i++)shoot(baseAng+(i-(atk.count-1)/2)*atk.spread+(atk.kind==='spiral'?Math.sin(b.time*3+i)*.2:0),'aoe',atk.speed,BALANCE.monster.rangedDamage);}
     else if(atk.kind==='homing'||atk.kind==='finale'){for(let i=0;i<atk.count;i++)shoot(baseAng+(i-(atk.count-1)/2)*atk.spread,'magic',atk.speed,BALANCE.monster.rangedDamage,atk.homing);if(atk.kind==='finale')(b.zones??=[]).push({x:b.player.x,y:b.player.y,r:72,ttl:4,delay:.8,dmg:mdmg(BALANCE.monster.bossShockDamage*.45),kind:b.dungeonId??'forest',tick:0});}
     else if(atk.kind==='ring'){for(let i=0;i<atk.count;i++)shoot(i/atk.count*Math.PI*2,'aoe',atk.speed,BALANCE.monster.rangedDamage*.9);}
     else if(atk.kind==='snipe')shoot(baseAng,'arrow',atk.speed,BALANCE.monster.rangedDamage*1.4);
     else if(atk.kind==='zone'||atk.kind==='rain'){(b.zones??=[]).push(...Array.from({length:atk.count},(_,i)=>({x:(e.tx??b.player.x)+((i*67)%140)-70,y:(e.ty??b.player.y)+((i*43)%100)-50,r:atk.kind==='rain'?55:78,ttl:atk.kind==='rain'?3.5:5,delay:atk.name==='延遲爆圈'?1.4:.8,dmg:mdmg(BALANCE.monster.bossShockDamage*.45),kind:b.dungeonId??'forest',tick:0})));}
     else if(atk.kind==='shock'){if(distance(e,b.player)<170)hurt(BALANCE.monster.bossShockDamage);}
     else if(atk.kind==='whirl'){if(distance(e,b.player)<115)hurt(BALANCE.monster.contactDamage*1.3);}
    }
    else if(type===0||type===1){e.atkT=type===0?.38:.34;e.hitDone=false;} // 史萊姆跳撲/蝙蝠俯衝：朝預警落點移動
    else if(type===2){const ang=Math.atan2((e.ty??t.y)-e.y,(e.tx??t.x)-e.x);const pa=Math.atan2(b.player.y-e.y,b.player.x-e.x);let da=Math.abs(pa-ang);if(da>Math.PI)da=2*Math.PI-da;if(distT<62&&da<1.0)hurt(BALANCE.monster.contactDamage*0.9);} // 骷髏揮劍弧
    else if(type===3)fire('arrow',280,BALANCE.monster.rangedDamage*0.9); // 射手箭矢直線可閃
    else if(type===4){e.atkT=.55;e.hitDone=false;} // 野豬蓄力衝鋒直線
    else if(type===5){if(b.enemies.length<80)for(let i=0;i<2;i++){const hp=Math.round(MINION_HP.summoner*diff.hpMul*monsterHpMul(b.time,region)*monsterLevelHpMul(e.level??monsterLevelAt(b.dungeonId,b.time),b.dungeonId));b.enemies.push(clampToArena({x:e.x+(i?16:-16),y:e.y+8,hp,maxHp:hp,type:0,level:e.level,cd:1.2},16));}fire('magic',170,BALANCE.monster.rangedDamage*0.9,1.6);} // 召喚+魔法彈微追蹤
    else if(type===6){if(distT<62)hurt(BALANCE.monster.contactDamage*0.6);e.atkT=.2;e.hitDone=false;} // 雙頭撕咬第一口
    if(e.elite&&!e.boss&&type!==3&&type!==5&&distT>90)fire('aoe',200,BALANCE.monster.rangedDamage*1.0); // 精英魔法範圍彈
   }}
  else if((e.atkT??0)>0){busy=true;e.atkT=Math.max(0,(e.atkT??0)-dt);
   if(type===6){if(e.atkT<=0&&!e.hitDone){e.hitDone=true;if(distance(e,b.player)<62)hurt(BALANCE.monster.contactDamage*0.6);}} // 第二口
   else{const sp=e.boss?420:type===4?360:type===1?330:300;const d=Math.max(1,Math.hypot((e.tx??e.x)-e.x,(e.ty??e.y)-e.y));e.x+=(e.tx!-e.x)/d*sp*dt;e.y+=(e.ty!-e.y)/d*sp*dt;clampToArena(e,16);
    if(!e.hitDone&&distance(e,b.player)<(e.boss?34:26)){e.hitDone=true;hurt(e.boss?BALANCE.monster.bossShockDamage*.8:BALANCE.monster.contactDamage*(type===4?1.2:0.9));}
    if(!e.boss&&type===0&&e.atkT<=0&&!e.hitDone){e.hitDone=true;if(distance(e,b.player)<48)hurt(BALANCE.monster.contactDamage*1.2);events.push('matk:slime-land' as BattleEvent);}}}
  else if((e.cd??0)<=0&&t===b.player&&p.run?.phase==='active'){
   const trig=(cd:number,wind:number)=>{e.cd=cd;e.windup=wind;e.tx=b.player.x;e.ty=b.player.y;busy=true;if(e.boss)events.push('bossWarn');};
   if(e.boss){ // 各關大王不同技能組合輪替（範圍/投射/召喚/衝鋒/地面持續），前搖預警可躲；三階段：一階基礎技能、二階全組合、三階冷卻縮短
    const sets:Record<string,string[]>={forest:['shock','fan','zone','summon'],mist:['zone','fan','summon','homing'],ruins:['charge','shock','rain','fan'],ember:['fan','zone','charge','rain'],abyss:['homing','summon','shock','zone','fan']};
    const set=sets[b.dungeonId??'forest']??sets.forest;const list=(e.bigBoss||e.kingdomBoss)&&((e.phase??0)>=1)?set:set.slice(0,2);
    e.bossSkill=list[(e.skillIdx??0)%list.length];e.skillIdx=(e.skillIdx??0)+1;
    trig((e.bigBoss?[5.5,4.2,3.2]:[6,5,4])[Math.min(2,e.phase??0)],e.bossSkill==='charge'?.9:.8);}
   else if(e.kingdomMini&&distT<270)trig(KINGDOM_MINI_ATTACKS[(e.kingdomAtk??0)%20].cd,.6); // 20隻小王攻擊各不相同
   else if(skilled&&type===0&&distT>55&&distT<165)trig(3.6,.5);
   else if(skilled&&type===1&&distT>70&&distT<215)trig(4,.45);
   else if(skilled&&type===2&&distT<56)trig(2.8,.55);
   else if(skilled&&type===3&&distT<205)trig(BALANCE.monster.rangedCooldown,.6);
   else if(skilled&&type===4&&distT>80&&distT<245){trig(5,.75);const d=Math.max(1,distT);e.tx=e.x+(b.player.x-e.x)/d*320;e.ty=e.y+(b.player.y-e.y)/d*320;}
   else if(skilled&&type===5&&distT<235)trig(7,.8);
   else if(skilled&&type===6&&distT<58)trig(3.4,.5);
   else if(e.elite&&(type===2||type===6)&&distT>90&&distT<245)trig(4.5,.65); // 精英魔法範圍彈前搖
  }
  let speed=45*(1+BALANCE.monster.speedPerMin*b.time/60)*monsterTypes[type].speed*(stageMonsterOf(b.dungeonId,e.variant)?.speedMul??1)*((e.slow??0)>0?.5:1)*(affix==='swift'?BALANCE.affix.swiftSpeedMul:1)*(e.boss?[1,1.4,1.6][Math.min(2,e.phase??0)]:1);
  if(!busy){if(skilled&&behavior==='ranged'&&distT<130){/* 遠程怪保持射程，不貼身 */}
   else{const q=toward(e,t,speed*dt);e.x+=q.x;e.y+=q.y;clampToArena(e,16);}}pushOutOfProps(e,e.boss?14:7); // 怪物不站上物件
  if('hp' in t&&distance(e,t)<20&&Math.floor(b.time*5)>Math.floor(old.time*5)){const a=allyPassive(t);t.hp=Math.max(0,t.hp-3*(1-Math.min(.9,(a.guard??0)/100)));deal(b,e,(a.thorn??0)*.2,'ally');};}
 if(b.attack<=0){const bloodrage=cores.has('bloodrage')&&p.run!.hp<p.run!.maxHp*.4;const ws=equippedWeaponStyle(p);b.attack=Math.max(.3,(attackCooldown(p,b)-lootHasteCut(b.loot.owned.haste??0))*(bloodrage?.7:1)*ws.cdMul);
  // 武器區別：近戰弧/盾擊/匕首連擊打範圍內全部；法杖投射/弓箭矢/魔導書召喚彈打射程內最近單體。
  const ranged=ws.mode==='projectile'||ws.mode==='arrow'||ws.mode==='bolt';
  const inRange=b.enemies.map(e=>({e,d2:(e.x-b.player.x)**2+(e.y-b.player.y)**2})).filter(o=>o.e.hp>0&&o.d2<(ws.range+enemyRadius(o.e)-16)**2).sort((x,y)=>x.d2-y.d2).map(o=>o.e);
  const targets=ranged?inRange.slice(0,1):inRange;
  for(const e of targets){const stat=(k:string)=>forgeStat(p,k)+awakeningStat(p,k)+supportStat(p,k),crit=Math.random()<(dv.critRate+ws.critBonus+(cores.has('execute')&&e.maxHp&&e.hp<e.maxHp*.35?.35:0)),d=(attackPower(p,b)*1.4+lootDamageBonus(b.loot.owned.damage??0))*ws.dmgMul*(crit?dv.critDamage:1)*(bloodrage?1.35:1);if(!events.includes('attack')){events.push('attack');events.push(('attack:'+ws.mode) as BattleEvent);}const hpBefore=e.hp;for(let h=0;h<ws.hits&&e.hp>0;h++)hit(b,e,d,'physical','player',dv.reactionBonus);if(hits.length<32)hits.push({x:e.x,y:e.y,n:Math.max(0,hpBefore-e.hp),crit});
 // 打擊感：擊退（BOSS／小精靈抗性高，只微退；小精靈逃跑邏輯不被擊退干擾）。
 if(!e.elf&&e.hp>0){const kb=(e.boss?2:crit?12:7)*7*ws.knockMul,dd=Math.max(1,distance(e,b.player));e.kbx=(e.kbx??0)+(e.x-b.player.x)/dd*kb;e.kby=(e.kby??0)+(e.y-b.player.y)/dd*kb;}const eh=e.hp,ph=p.run!.hp;p=enchantHit(p,e);const ed=eh-e.hp;e.hp=eh;deal(b,e,ed,'player');b.healing=(b.healing??0)+Math.max(0,p.run!.hp-ph);if(stat('burn')>0){e.burn=3;e.burnPower=stat('burn');}const chain=Math.floor(stat('chain'))+ws.chain;for(const q of b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<100).slice(0,chain))hit(b,q,d*.5,'lightning','player',dv.reactionBonus);
 const others=b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<160).sort((x,y)=>distance(x,e)-distance(y,e));
 if(cores.has('split'))for(const q of others.slice(0,2))hit(b,q,d*.5,'physical','player',dv.reactionBonus);
 if(cores.has('arrowrain'))for(const q of others.slice(0,2+(tfx.proj??0)))hit(b,q,d*.4,'physical','player',dv.reactionBonus);
 if(cores.has('shadowclone'))hit(b,e,d*.5,'physical','player',dv.reactionBonus);
 if(cores.has('critburst')&&crit)for(const q of others.slice(0,5))if(distance(q,e)<90)hit(b,q,d*.6,'physical','player',dv.reactionBonus);
 if(cores.has('chainlightning'))for(const q of others.slice(0,3))hit(b,q,d*.5,'lightning','player',dv.reactionBonus);
 const fxChain=Math.floor(tfx.chain??0);for(const q of others.slice(0,fxChain))hit(b,q,d*.5,'lightning','player',dv.reactionBonus);
 if(cores.has('huntmark'))e.mark=Math.max(e.mark??0,4);
 if((tfx.mark??0)&&e.mark)hit(b,e,d*(tfx.mark??0)/100,'physical','player',dv.reactionBonus);
 if(tfx.poison)e.poison=Math.max(e.poison??0,3);
 if(tfx.burn){e.burn=3;e.burnPower=Math.max(e.burnPower??0,tfx.burn);}
 if(cores.has('gale')){b.talent??={stacks:0,rage:0,sac:0,guardCd:0};b.talent.stacks++;if(b.talent.stacks>=5){b.talent.stacks=0;for(const q of others.slice(0,3))hit(b,q,d*.8,'physical','player',dv.reactionBonus);}}
if(p.run&&stat('heal')>0)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+Math.floor(stat('heal')))}};}}
 b.cooldowns??={};for(const s of skills){const rank=effectiveRank(p,s.id);if(s.kind!=='active'||!rank)continue;b.cooldowns[s.id]=(b.cooldowns[s.id]??0)-dt;if(b.cooldowns[s.id]>0)continue; // 冷卻中不掃全場怪（怪群效能）
  const range=(s.range??100)+15*branchStack(p,s.id,'range');
  const inRange=b.enemies.filter(e=>e.hp>0&&(e.x-b.player.x)**2+(e.y-b.player.y)**2<range*range);
  const wantCast=s.target==='heal'?(!!p.run&&p.run.hp<p.run.maxHp*.85):inRange.length>0;
  if(b.cooldowns[s.id]<=0&&wantCast){events.push(('cast:'+s.id) as BattleEvent);events.push('cast');b.cooldowns[s.id]=(cores.has('timewarp')&&Math.random()<.2)?0:s.cd*(1-dv.cooldownReduction)*(1-Math.min(.6,.08*branchStack(p,s.id,'cd')));
   if(s.target==='heal'&&p.run){const heal=Math.round((8+5*rank)*dv.skillDamage*(1+.15*branchStack(p,s.id,'heal')+.12*branchStack(p,s.id,'damage')));p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+heal)}};b.healing=(b.healing??0)+heal;}
   else{const targets=(s.target==='single'||s.target==='ranged')?inRange.sort((x,y)=>((x.x-b.player.x)**2+(x.y-b.player.y)**2)-((y.x-b.player.x)**2+(y.y-b.player.y)**2)).slice(0,1+Math.floor(branchStack(p,s.id,'targets'))):inRange;
    for(const e of targets){const d=Math.round(attackPower(p,b)*s.power*rank*dv.skillDamage*(1+.12*branchStack(p,s.id,'damage')));const hb=e.hp;deal(b,e,d,'player');if(hits.length<32)hits.push({x:e.x,y:e.y,n:Math.max(0,hb-e.hp),crit:false});if(s.effect){if(s.effect.burn){e.burn=3;e.burnPower=s.effect.burn;}if(s.effect.wet)e.wet=s.effect.wet;if(s.effect.slow)e.slow=s.effect.slow;if(s.effect.mark)e.mark=s.effect.mark;if(s.effect.poison)e.poison=s.effect.poison;}if(s.chain)for(const q of b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<100).slice(0,s.chain))hit(b,q,Math.round(d*.5),'lightning','player',dv.reactionBonus);}}}}
 const beforeHeal=p.run!.hp;p=petCombat(p,b,dt);p=resonance(p,b,dt);const awakeBefore=b.cooldowns?.awake??0;p=awakeTick(p,b,dt,auto);b.healing=(b.healing??0)+Math.max(0,p.run!.hp-beforeHeal);if((b.cooldowns?.awake??0)>awakeBefore)events.push('cast');
 const regenRank=buffRank(p,b,'regen');if(p.run)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+(2*regenRank+(tfx.regen??0))*dt)}};
 b.talent??={stacks:0,rage:0,sac:0,guardCd:0};
 if(cores.has('shieldguard')){b.talent.guardCd-=dt;if(b.talent.guardCd<=0){b.talent.guardCd=4;for(const e of b.enemies)if(e.hp>0&&distance(e,b.player)<110){e.mark=Math.max(e.mark??0,2);deal(b,e,(8+p.run!.progress.level*1.5)*(1+(tfx.summon??0)/100),'player');}events.push('cast');}}
 // BOSS 多階段：血量 66%／33% 轉階段（加速＋第二階段衝擊波），定時小 BOSS 與精靈國度大 BOSS 同樣適用。
 for(const e of b.enemies)if(e.boss&&e.hp>0&&e.maxHp){const frac=e.hp/e.maxHp;if((e.phase??0)===0&&frac<=2/3){e.phase=1;events.push('bossPhase');}else if((e.phase??0)===1&&frac<=1/3){e.phase=2;e.cd=0;events.push('bossPhase');}}
 const spawned:Enemy[]=[];let kingdomCleared=false;
 b.enemies=b.enemies.filter(e=>{if(e.hp>0)return true;b.kills++;if(!e.elf){b.combo=(b.combo??0)+1;b.comboT=3;b.bestCombo=Math.max(b.bestCombo??0,b.combo);if(b.combo%50===0)events.push(('combo:'+b.combo) as BattleEvent);}
  // 小精靈擊殺：不計圖鑑／素材／一般掉落，改開傳送門。
  if(e.elf){if(b.elf)b.elf={...b.elf,state:'killed'};b.portal=clampToArena({x:e.x,y:e.y});events.push('elfKilled');return false;}
  if(e.kingdomMini&&b.kingdom)b.kingdom.minisKilled++;
  p=advance(p,'hunt');if(e.boss)p=advance(p,'boss');p=trackKill(p,e.type??0,!!e.elite,!!e.boss);
  if(e.type===6&&(e.elite||e.boss)&&b.enemies.length+spawned.length<400)for(let i=0;i<2;i++){const hp=Math.round(MINION_HP.splitter*diff.hpMul*monsterHpMul(b.time,region)*monsterLevelHpMul(e.level??monsterLevelAt(b.dungeonId,b.time),b.dungeonId));spawned.push(clampToArena({x:e.x+(i?8:-8),y:e.y,hp,maxHp:hp,type:0,level:e.level,cd:0},16));}
  if(e.boss){b.bossKills=(b.bossKills??0)+1;if(p.run)p={...p,run:{...p.run,bossKills:(p.run.bossKills??0)+1,forestKingKill:p.run.forestKingKill||(!!e.bigBoss&&(b.dungeonId??p.run.dungeon)==='forest')}};}
  if(e.elite){b.eliteKills=(b.eliteKills??0)+1;if(p.run)p={...p,run:{...p.run,eliteKills:(p.run.eliteKills??0)+1}};}
  // 大 BOSS 擊殺：進入 5 秒結算窗口，時間到即通關回主城。
  if(e.boss&&e.bigBoss&&!b.kingdom){b.settleAt=b.time;events.push('bossDown');}
  // 精靈國度大 BOSS 擊殺：發獎勵、回原副本（時間回到進入前）。
  if(e.boss&&e.kingdomBoss)kingdomCleared=true;
  const leech=buffRank(p,b,'leech');if(leech&&p.run)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+2*leech)}};
  const tleech=(tfx.leech??0)*(cores.has('bloodrage')?2:1);if(tleech&&p.run)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+tleech)}};
  if(cores.has('timewarp')&&b.cooldowns)for(const k of Object.keys(b.cooldowns))b.cooldowns[k]=Math.max(0,b.cooldowns[k]-.3);
  if(cores.has('execute')&&b.cooldowns)b.cooldowns.backstab=0;
  if(cores.has('meteor')&&Math.random()<.35)for(const q of b.enemies)if(q!==e&&q.hp>0&&distance(q,e)<90)deal(b,q,(10+p.run!.progress.level*2)*(1+(tfx.explode??0)/100),'player');
  if(cores.has('element')&&(e.burn||e.wet||e.slow))for(const q of b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<120).slice(0,3)){q.burn=3;q.burnPower=Math.max(q.burnPower??0,3);deal(b,q,8*dv.reactionBonus,'player');}
  if(cores.has('poisoncloud')&&e.poison)for(const q of b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<100).slice(0,4)){q.poison=Math.max(q.poison??0,4);deal(b,q,(tfx.poison??2)*2,'player');}
  if(cores.has('huntmark')&&e.mark){const nx=b.enemies.filter(q=>q!==e&&q.hp>0).sort((x,y)=>distance(x,e)-distance(y,e))[0];if(nx){nx.mark=4;deal(b,nx,12+p.run!.progress.level,'player');}}
  if(cores.has('legion')&&Math.random()<.15&&(b.allies?.length??0)<4){const allyMax=100+5*p.run!.progress.level;(b.allies??=[]).push({job:4,pet:2,x:b.player.x+24,y:b.player.y+24,hp:allyMax,maxHp:allyMax,cd:0,pc:0,rescue:0});}
  if(cores.has('sacrifice')){b.talent??={stacks:0,rage:0,sac:0,guardCd:0};b.talent.sac++;if(b.talent.sac>=10){b.talent.sac=0;for(const q of b.enemies)if(q.hp>0&&distance(q,b.player)<150)deal(b,q,(16+p.run!.progress.level*2.5)*(1+(tfx.explode??0)/100),'player');events.push('cast');}}

  if(!e.riot||Math.random()<0.1)p=harvest(trialKill(petXP(p)),region,stageMonsterOf(b.dungeonId,e.variant)?.matIndex??Math.min(e.type??0,2),!!e.boss);else p=trialKill(petXP(p));
  // 精靈國度掉落（2026-12-13 使用者規則）：小王每隻 50% 掉史詩以上裝備一件（或不掉）；
  // 精靈王加起來只掉一件：傳說隨機部位 或 專屬掉落 二選一隨機。
  if((e.kingdomMini||e.kingdomBoss)&&p.run){const tier=DUNGEON_EQUIP_TIER[b.dungeonId??'forest']??1;const slots=['weapon','offhand','helmet','armor','gloves','boots','cape','belt','necklace','ring'] as const;
   const give=(item:ReturnType<typeof makeItem>,name:string)=>{const id=item.id;if(p.inventory?.items.some(i=>i.id===id))return;try{p=grant(p,item);b.bossDrops=[...(b.bossDrops??[]),{name,quality:item.quality,x:e.x,y:e.y,slot:item.slot}].slice(-12);}catch{}};
   if(e.kingdomMini&&Math.random()<0.5){const slot=slots[Math.floor(Math.random()*slots.length)];const legendary=Math.random()<0.25;const item=makeItem(p.run.id+'-kingdom-mini-'+b.kills,slot,legendary?0.99:0.96,p.job??'novice',tier);give(item,(legendary?'傳說':'史詩')+'裝備');}
   if(e.kingdomBoss){if(Math.random()<0.5){const slot=slots[Math.floor(Math.random()*slots.length)];const item=makeItem(p.run.id+'-elf-king-legendary',slot,0.99,p.job??'novice',tier);give(item,elfKingNameFor(b.dungeonId)+'傳說裝備');}
    else{const mul=ELF_KING_HEART_TIER_MUL[tier-1];const item=makeItem(p.run.id+'-elf-king-heart','necklace',0.99,p.job??'novice',tier);
     item.legacyData={name:ELF_KING_HEART.name,unique:ELF_KING_HEART.name,tier:4,affixes:[{key:'power',val:Math.round(ELF_KING_HEART.power*mul)},{key:'hp',val:Math.round(ELF_KING_HEART.hp*mul)},{key:'crit',val:Math.round(ELF_KING_HEART.crit*mul*10)/10}]};
     const pool=SKILL_AFFIX_POOL[p.job??'novice']??SKILL_AFFIX_POOL.novice;const sk=pool[Math.floor(Math.random()*pool.length)];
     item.skillAffix={skill:sk.id,skillName:sk.name,job:SKILL_AFFIX_POOL[p.job??'novice']?p.job!:'novice',kind:(['damage','cd','targets'] as const)[Math.floor(Math.random()*3)],value:mul};
     give(item,ELF_KING_HEART.name);}}
  }
  const dropChance=(e.kingdomMini||e.kingdomBoss)?0:(e.boss?1:e.elite?BALANCE.boss.eliteDropRate:BALANCE.boss.dropRate)*(e.riot?0.1:1); // 裝備掉落機率固定，掉寶率只提高品質機率（rollQualityTreasure），不影響掉率
  if(Math.random()<dropChance&&p.run){const id=p.run.id+'-drop-'+b.kills;if(!p.inventory?.items.some(i=>i.id===id))try{const minTier=e.bigBoss?3:e.boss?2:e.elite?1:0;const item=regionalReward(id,region,e.boss?3:stageMonsterOf(b.dungeonId,e.variant)?.equipIndex??Math.min(e.type??0,3),qualityTier(rollQualityTreasure(treasureRate(p),Math.random,minTier)),p.job??'novice',Math.random,DUNGEON_EQUIP_TIER[b.dungeonId??'forest']??1);p=grant(p,item);b.bossDrops=[...(b.bossDrops??[]),{name:String(item.legacyData?.name??item.slot),quality:item.quality,x:e.x,y:e.y,slot:item.slot}].slice(-12);}catch{/* 背包滿時掉落略過，不中斷戰鬥 */}}
  // 寶箱掉落：每隻怪 20% 掉在原地（小精靈除外，見上方分支）。
  if(Math.random()<BALANCE.chest.dropChance*(e.riot?0.1:1)&&b.chests.length<BALANCE.chest.maxOnGround)b.chests.push(clampToArena({x:e.x,y:e.y}));
  // 怪物卡片掉落：小怪1%/小王0.5%/王卡0.1%，掉寶加成相對上限+10%（cards.cardDropChance）。
  if(Math.random()<cardDropChance(e,treasureRate(p))*(e.riot?0.1:1)){(b.cardDrops??=[]).push(clampToArena({id:cardIdFor(e,b.dungeonId??p.run?.dungeon),x:e.x+10,y:e.y-6}));events.push('cardDrop');}
  // 補血道具（2026-12-13 使用者規則）：小怪（普通怪，非精英/小王/大王/精靈國度小王）
  // 20% 掉落，拾取回復 20% 最大血量；其餘回復來源為回復技能/吸血/再生與天賦節點。
  if(!e.boss&&!e.elite&&!e.kingdomMini&&Math.random()<BALANCE.healDrop.chance*(e.riot?0.1:1)&&(b.healDrops?.length??0)<BALANCE.healDrop.maxOnGround)(b.healDrops??=[]).push(clampToArena({x:e.x-12,y:e.y-4}));
  // 磁鐵（2026-12-13 使用者功能）：副本擊殺 10% 掉落（地上最多 1 個），拾取吸附全場物品。
  if(Math.random()<BALANCE.magnetDrop.chance*(e.riot?0.1:1)&&(b.magnetDrops?.length??0)<BALANCE.magnetDrop.maxOnGround)(b.magnetDrops??=[]).push(clampToArena({x:e.x+12,y:e.y-4}));
  const monsterLevel=e.level??monsterLevelAt(b.dungeonId??p.run?.dungeon,b.time,e.bigBoss?'big':e.boss?'mini':e.elite?'elite':'normal');b.drops.push(clampToArena({x:e.x,y:e.y,xp:Math.max(1,Math.round(monsterLevelXp(monsterLevel)*diff.xpMul*expDecayFactor(p.character.level,monsterLevel)/(1+Math.max(0,(p.run?.progress.level??1)-12)/18)*(e.riot?0.1:1))),gold:Math.round((BALANCE.kill.gold+dv.dropGold)*diff.dropMul*(affix==='rich'?BALANCE.affix.richGoldMul:1)*(e.elite?BALANCE.elite.goldMul:1)*(e.riot?0.1:1))}));return false;});
 b.enemies.push(...spawned);
 // 磁鐵拾取：全場物品（經驗/金幣/卡片/補血/寶箱/裝備標示）吸附到玩家腳下，隨即由下方拾取邏輯收取。
 if(b.magnetDrops?.length&&p.run?.phase==='active'){
  b.magnetDrops=b.magnetDrops.filter(d=>{if(distance(d,b.player)>ARENA.pickupRadius+14)return true;
   for(const x of [...b.drops,...(b.cardDrops??[]),...(b.healDrops??[]),...b.chests]){x.x=b.player.x;x.y=b.player.y;}
   for(const x of b.bossDrops??[]){if(x.x!==undefined){x.x=b.player.x;x.y=b.player.y;}}
   events.push('magnetPickup');return false;});
 }
 // 磁吸拾取：120px 內掉落飛向玩家（越近越快），邊界附近也不會撿不到。
 const magnetR=ARENA.magnetRadius+Math.min(160,(b.combo??0)*1.2);for(const d of b.drops){const dx=b.player.x-d.x,dy=b.player.y-d.y,d2=dx*dx+dy*dy;if(d2<magnetR*magnetR&&d2>1&&p.run?.phase==='active'){const dist=Math.sqrt(d2);const pull=Math.min(dist,(300+(magnetR-dist)*4)*dt);d.x+=dx/dist*pull;d.y+=dy/dist*pull;}}
 b.drops=b.drops.filter(d=>{const dx=d.x-b.player.x,dy=d.y-b.player.y;if(dx*dx+dy*dy>ARENA.pickupRadius*ARENA.pickupRadius)return true;if(p.run?.phase!=='active')return true;p=reward(p,d.xp,d.gold+lootFortuneBonus(b.loot?.owned.fortune??0),BALANCE.kill.skillXp);return false;});
 // 補血道具磁吸拾取：滿血時不磁吸不拾取、留在地上不浪費；拾取靜音，回復 20% 最大血量。
 if(b.healDrops?.length&&p.run&&p.run.hp<p.run.maxHp){for(const d of b.healDrops){const dist=distance(d,b.player);if(dist<ARENA.magnetRadius&&dist>1&&p.run?.phase==='active'){const pull=Math.min(dist,(300+(ARENA.magnetRadius-dist)*4)*dt);d.x+=(b.player.x-d.x)/dist*pull;d.y+=(b.player.y-d.y)/dist*pull;}}
  b.healDrops=b.healDrops.filter(d=>{if(distance(d,b.player)>ARENA.pickupRadius||p.run?.phase!=='active'||p.run.hp>=p.run.maxHp)return true;const run=p.run!;const amount=Math.round(run.maxHp*BALANCE.healDrop.healFrac);const before=run.hp;p={...p,run:{...run,hp:Math.min(run.maxHp,run.hp+amount)}};b.healing=(b.healing??0)+(p.run!.hp-before);events.push('healPickup');return false;});}
 // 卡片磁吸拾取：進本局 carryCards，結算帶出存入收藏。
 if(b.cardDrops?.length){for(const d of b.cardDrops){const dist=distance(d,b.player);if(dist<ARENA.magnetRadius&&dist>1&&p.run?.phase==='active'){const pull=Math.min(dist,(260+(ARENA.magnetRadius-dist)*4)*dt);d.x+=(b.player.x-d.x)/dist*pull;d.y+=(b.player.y-d.y)/dist*pull;}}
  b.cardDrops=b.cardDrops.filter(d=>{if(distance(d,b.player)>ARENA.pickupRadius||p.run?.phase!=='active')return true;const run=p.run!;p={...p,run:{...run,carryCards:{...(run.carryCards??{}),[d.id]:((run.carryCards??{})[d.id]??0)+1}}};events.push('cardPickup');return false;});}
 // 精靈國度通關：合併本局戰績（擊殺／傷害／掉落／寶箱）回原副本，發獎勵，時間回到進入前。
 if(kingdomCleared&&b.kingdomReturn){
  const ret=b.kingdomReturn;const restored=structuredClone(ret.battle);
  restored.kills+=b.kills;restored.bossKills=(restored.bossKills??0)+(b.bossKills??0);restored.eliteKills=(restored.eliteKills??0)+(b.eliteKills??0);
  restored.healing=(restored.healing??0)+(b.healing??0);restored.received=(restored.received??0)+(b.received??0);
  const mergedReport:Report={...(restored.report??{})};
  for(const [k,v] of Object.entries(b.report??{}))mergedReport[k as Source]=(mergedReport[k as Source]??0)+v;
  restored.report=mergedReport;
  restored.drops=[...(restored.drops??[]),...b.drops];
  restored.chests=[...(restored.chests??[]),...b.chests].slice(0,BALANCE.chest.maxOnGround);
  restored.cardDrops=[...(restored.cardDrops??[]),...(b.cardDrops??[])];
  restored.healDrops=[...(restored.healDrops??[]),...(b.healDrops??[])].slice(0,BALANCE.healDrop.maxOnGround);
  p=grantElfKingdomRewards(p,region,Math.random,DUNGEON_EQUIP_TIER[b.dungeonId??'forest']??1);
  for(const k of Object.keys(b) as (keyof Battle)[])delete b[k];
  Object.assign(b,restored);
  events.push('kingdomReturn');
 }
 // 寶箱開啟：開箱費階梯成長（第 1 個 5G，之後每開一個＋5G）；錢不夠寶箱留在原地、不扣錢。
 if(p.run?.phase==='active'&&!pending(p)&&b.chests.length>0){
  const cost=chestCostFor(b.loot?.opened??0);
  const i=b.chests.findIndex(c=>distance(c,b.player)<44);
  if(i>=0&&p.run.gold>=cost&&assistOf(p).openChests){const n=open(p,b.loot,cost);p=trackChest(n.profile);b.loot=n.loot;b.chests=b.chests.filter((_,j)=>j!==i);}
 }
 // 傳送門：走進去即進精靈國度，原副本計時凍結（回來時時間回到進入前）。
 if(b.portal&&distance(b.portal,b.player)<44&&p.run?.phase==='active'){while(pending(p)){const offers=choices(p);if(!offers.length)break;p=choose(p,offers[0].id,offers[0].branch,offers[0].quality);}if(b.loot?.offers.length){const n=pick(p,b.loot,b.loot.offers[0]);p=n.profile;b.loot=n.loot;}
  const saved=structuredClone(b);delete saved.portal;delete saved.kingdom;delete saved.kingdomReturn;
  if(saved.elf)saved.elf={...saved.elf,state:'done'};
  const returnTime=b.time;
  b.kingdomReturn={time:returnTime,battle:saved};
  b.kingdom={minisSpawned:0,minisKilled:0,bigSpawned:false};
  b.enemies=[];b.drops=[];b.chests=[];b.healDrops=[];b.zones=[];b.spawn=0.5;b.time=0;b.attack=0;
  delete b.portal;delete b.settleAt;
  events.push('kingdomEnter');
 }
 // 地面持續傷害區（大王技能）：0.8 秒預警後生效，站裡面每 0.5 秒扣一次，離開即安全。
 if(b.zones?.length){for(const z of b.zones){if(z.delay>0)z.delay-=dt;else{z.ttl-=dt;z.tick+=dt;if(z.tick>=.5){z.tick=0;if(distance(z,b.player)<z.r&&p.run?.phase==='active'){const bd=p.run.hp;p=damage(p,z.dmg);b.received=(b.received??0)+Math.max(0,bd-(p.run?.hp??0));events.push('hit');}}}}b.zones=b.zones.filter(z=>z.delay>0||z.ttl>0);}
 // 投射物飛行：箭矢直線、魔法彈微追蹤、範圍彈命中爆炸；移動閃開即不扣血。
 if(b.arrows?.length){const kept:Projectile[]=[];for(const a of b.arrows){a.ttl-=dt;if(a.homing){const d=Math.max(1,distance(a,b.player));const sp=Math.hypot(a.vx,a.vy);a.vx+=((b.player.x-a.x)/d*sp-a.vx)*Math.min(1,a.homing*dt);a.vy+=((b.player.y-10-a.y)/d*sp-a.vy)*Math.min(1,a.homing*dt);const ns=Math.max(1,Math.hypot(a.vx,a.vy));a.vx*=sp/ns;a.vy*=sp/ns;}a.x+=a.vx*dt;a.y+=a.vy*dt;
  if(distance(a,{x:b.player.x,y:b.player.y-10})<15&&p.run?.phase==='active'){const bd=p.run.hp;p=damage(p,a.dmg);b.received=(b.received??0)+Math.max(0,bd-(p.run?.hp??0));events.push('hit');events.push(('matk:proj-'+a.kind) as BattleEvent);continue;}
  if(a.kind==='aoe'&&a.ttl<=0){if(distance(a,b.player)<52&&p.run?.phase==='active'){const bd=p.run.hp;p=damage(p,a.dmg);b.received=(b.received??0)+Math.max(0,bd-(p.run?.hp??0));events.push('hit');}events.push('matk:proj-aoe' as BattleEvent);continue;}
  if(a.ttl>0)kept.push(a);}b.arrows=kept;}
 if(p.run?.phase==='active'&&Math.floor(b.time*5)>Math.floor(old.time*5)){const touching=b.enemies.filter(e=>!e.elf&&target(b,e)===b.player&&distance(e,b.player)<20+enemyRadius(e)-16);if(touching.length){for(const e of touching)deal(b,e,(forgeStat(p,'thorn')+awakeningStat(p,'thorn'))*.2,'player');const weight=touching.reduce((a,e)=>a+(e.boss?BALANCE.monster.bossDamageMul:e.elite?BALANCE.monster.eliteDamageMul:1)*(stageMonsterOf(b.dungeonId,e.variant)?.dmgMul??1)*monsterLevelDmgMul(e.level??monsterLevelAt(b.dungeonId,b.time,e.bigBoss?'big':e.boss?'mini':e.elite?'elite':'normal'),b.dungeonId),0);const crowd=1+Math.min(2,(weight-1)*.35);const beforeDamage=p.run!.hp;p=damage(p,hitDamage(BALANCE.monster.contactDamage*diff.dmgMul*monsterDmgMul(b.time,region)*crowd));b.received=(b.received??0)+Math.max(0,beforeDamage-p.run!.hp);}}
 if(p.run&&p.run.hp<initialHp&&(tfx.thorn||cores.has('thornburst'))){for(const e of b.enemies)if(e.hp>0&&distance(e,b.player)<70)deal(b,e,tfx.thorn??0,'player');if(cores.has('thornburst')){b.talent??={stacks:0,rage:0,sac:0,guardCd:0};b.talent.rage+=(initialHp-p.run.hp);if(b.talent.rage>=30){b.talent.rage=0;for(const e of b.enemies)if(e.hp>0&&distance(e,b.player)<140)deal(b,e,(14+p.run.progress.level*2)*(1+(tfx.thorn??0)/20),'player');events.push('cast');}}}
 if(p.run&&p.run.hp===0&&cores.has('undying')){b.talent??={stacks:0,rage:0,sac:0,guardCd:0};if(!b.talent.undying){b.talent.undying=true;p={...p,run:{...p.run,hp:1,phase:'active',outcome:undefined}};events.push('cast');}}
 if(p.run&&p.run.hp<initialHp)events.push(p.run.hp===0?'death':'hit');
 if(p.run?.phase==='finished')p=collectGroundDrops(p,b); // 死亡結算同理自動回收
 return {profile:p,battle:b,events,hits};
}

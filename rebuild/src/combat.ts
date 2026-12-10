import {deal,type Report} from './report';
import {advance} from './guild';
import {harvest,enchantHit} from './supplies';
import {supportStat} from './support';
import {regionalReward} from './forge';import {grant} from './equipment';
import {forgeStat} from './forge';import {awakeningStat} from './awakening';
import {awakeTick,trialKill} from './awakening';
import {resonance,hit} from './reactions';
import {partyTick,target,allyPassive,type Ally} from './party';
import {petCombat} from './pet-combat';
import {petXP} from './growth';
import {preferred,jobPriority,autoLoot,smartMove,unstuck} from './strategy';
import {type Profile,damage,reward,finish} from './domain';
import {derivedStats} from './stats';
import {pending,attackPower,attackCooldown,skills} from './skills';
import {freshLoot,open,pick,type ChestState} from './loot';
import {choose,choices} from './skills';
import {difficulties,monsterTypes,spawnType,MINION_HP,type AffixId,type Difficulty} from './content';
import {BALANCE} from './balance';
import {trackKill,trackChest} from './achievements';
export type Point={x:number;y:number};
export type Enemy=Point&{type?:number;boss?:boolean;mark?:number;slow?:number;partyScaled?:boolean;hp:number;poison?:number;wet?:number;burn?:number;burnPower?:number;elite?:boolean;cd?:number;charge?:number;maxHp?:number;phase?:number};
export type Drop=Point&{xp:number;gold:number};
export type BossDrop={name:string;quality:string};
export type Battle={report?:Report;healing?:number;received?:number;bossWave?:number;motion?:{x:number;y:number;time:number;escape:number};allies?:Ally[];goal?:number;loot?:ChestState;chest?:Point;autoChoose?:boolean;cooldowns?:Record<string,number>;player:Point;enemies:Enemy[];drops:Drop[];time:number;spawn:number;attack:number;kills:number;region?:number;difficulty?:Difficulty;affix?:AffixId|null;timeLimit?:number;eliteKills?:number;bossKills?:number;bossDrops?:BossDrop[]};
export const freshBattle=():Battle=>({player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:0,attack:0,kills:0});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
function toward(a:Point,b:Point,s:number){const d=distance(a,b);return d?{x:(b.x-a.x)/d*s,y:(b.y-a.y)/d*s}:{x:0,y:0};}
export function step(p:Profile,old:Battle,dt:number,input:Point,auto:boolean):{profile:Profile;battle:Battle;events?:('attack'|'cast'|'hit'|'death'|'bossPhase'|'bossWarn'|'timeout')[]}{
 if(p.run?.phase!=='active')return {profile:p,battle:old};
 if(pending(p)){if(auto&&old.autoChoose!==false)return {profile:choose(p,preferred(choices(p).map(s=>s.id),jobPriority(p))),battle:old};return {profile:p,battle:old};}
 if(old.loot?.offers.length){if(auto&&old.autoChoose!==false){const n=pick(p,old.loot,autoLoot(p,old.loot.offers));return {profile:n.profile,battle:{...old,loot:n.loot}};}return {profile:p,battle:old};}
 dt=Math.max(0,Math.min(.05,dt));const events:('attack'|'cast'|'hit'|'death'|'bossPhase'|'bossWarn'|'timeout')[]=[];const initialHp=p.run.hp;const dv=derivedStats(p);const diff=difficulties[p.run.difficulty??'normal'];const affix=p.run.affix??null;const region=old.region??(old.goal===60?2:old.goal===45?1:0);
 // 玩家承傷（階段 B：霸體＋聖盾減免，低血量時不滅誓約再減傷）。
 const hitDamage=(base:number)=>{const low=!!p.run&&p.run.hp<p.run.maxHp*.3;return Math.max(1,Math.round((base-(p.run?.skills?.guard??0)-(p.run?.skills?.ward??0))*(1-Math.min(.9,(forgeStat(p,'guard')+awakeningStat(p,'guard'))/100))*(1-(low?dv.guardBonus:0))));};
 const b=structuredClone(old);b.time+=dt;b.spawn-=dt;b.attack-=dt;b.loot??=freshLoot();
 if(b.timeLimit&&b.time>b.timeLimit&&p.run?.phase==='active'&&b.kills<(b.goal??30)){p=finish(p,'dead');events.push('timeout');}
 if(!b.chest&&b.kills>=(b.loot.opened+1)*BALANCE.chest.intervalKills)b.chest={x:400+100*Math.sin(b.kills),y:300};
 if(b.spawn<=0&&b.enemies.length<80){b.spawn=1;const a=b.time*2.399;const type=spawnType(Math.random,region);const elite=Math.random()<BALANCE.elite.chance;const base=monsterTypes[type];const hp=Math.round(base.hp*(elite?BALANCE.elite.hpMul:1)*diff.hpMul);b.enemies.push({x:400+390*Math.cos(a),y:300+290*Math.sin(a),hp,maxHp:hp,type,elite:elite||undefined,cd:0});}
 const wave=Math.floor(b.time/BALANCE.boss.waveIntervalSec);if(wave>(b.bossWave??0)&&b.enemies.length<80){b.bossWave=wave;const hp=Math.round((BALANCE.boss.baseHp+wave*BALANCE.boss.hpPerWave)*(BALANCE.boss.regionHpMul[region]??1)*diff.hpMul);b.enemies.push({x:400,y:12,hp,maxHp:hp,boss:true,phase:0,cd:0});}
 let v=input;if(auto&&!v.x&&!v.y)v=unstuck(b,smartMove(p,b),dt);
 const n=Math.max(1,Math.hypot(v.x,v.y));b.player.x=Math.max(12,Math.min(788,b.player.x+v.x/n*dv.moveSpeed*dt));b.player.y=Math.max(12,Math.min(588,b.player.y+v.y/n*dv.moveSpeed*dt));
 p=partyTick(p,b,dt);
 for(const e of b.enemies){e.mark=Math.max(0,(e.mark??0)-dt);e.slow=Math.max(0,(e.slow??0)-dt);const type=e.type??0,behavior=e.boss?'chase':monsterTypes[type]?.behavior??'chase';
  if((e.cd??0)>0)e.cd=Math.max(0,(e.cd??0)-dt);const wasCharging=(e.charge??0)>0;if(wasCharging)e.charge=Math.max(0,(e.charge??0)-dt);
  if(behavior==='charger'&&(e.cd??0)<=0){e.cd=4;e.charge=.6;}
  const t=target(b,e),distT=distance(e,t);
  let speed=45*monsterTypes[type].speed*((e.slow??0)>0?.5:1)*(affix==='swift'?BALANCE.affix.swiftSpeedMul:1)*(e.boss&&(e.phase??0)>=1?1.4:1);
  if(behavior==='charger'&&(e.charge??0)>0)speed*=3;
  if(behavior==='ranged'&&distT<130){/* 遠程怪保持射程，不貼身 */}
  else{const q=toward(e,t,speed*dt);e.x+=q.x;e.y+=q.y;}
  if(behavior==='ranged'&&t===b.player&&(e.cd??0)<=0&&distT<170){e.cd=2;if(p.run?.phase==='active')p=damage(p,hitDamage(2));}
  if(behavior==='summoner'&&(e.cd??0)<=0&&b.enemies.length<80){e.cd=6;const hp=Math.round(MINION_HP.summoner*diff.hpMul);b.enemies.push({x:e.x+12,y:e.y,hp,maxHp:hp,type:0,cd:0});}
  if(e.boss&&(e.phase??0)===2){if((e.cd??0)<=0){e.cd=4;e.charge=.6;events.push('bossWarn');}else if(wasCharging&&(e.charge??0)<=0){if(distance(e,b.player)<170&&p.run?.phase==='active')p=damage(p,hitDamage(6));events.push('cast');}}
  if('hp' in t&&distance(e,t)<20&&Math.floor(b.time*5)>Math.floor(old.time*5)){const a=allyPassive(t);t.hp=Math.max(0,t.hp-3*(1-Math.min(.9,(a.guard??0)/100)));deal(b,e,(a.thorn??0)*.2,'ally');};}
 if(b.attack<=0){b.attack=Math.max(.15,attackCooldown(p)-.04*(b.loot.owned.haste??0));for(const e of b.enemies)if(e.hp>0&&distance(e,b.player)<85){const stat=(k:string)=>forgeStat(p,k)+awakeningStat(p,k)+supportStat(p,k),d=(attackPower(p)+2*(b.loot.owned.damage??0))*(Math.random()<dv.critRate?dv.critDamage:1);events.push('attack');hit(b,e,d,'physical','player',dv.reactionBonus);const eh=e.hp,ph=p.run!.hp;p=enchantHit(p,e);const ed=eh-e.hp;e.hp=eh;deal(b,e,ed,'player');b.healing=(b.healing??0)+Math.max(0,p.run!.hp-ph);if(stat('burn')>0){e.burn=3;e.burnPower=stat('burn');}const chain=Math.floor(stat('chain'));for(const q of b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<100).slice(0,chain))hit(b,q,d*.5,'lightning','player',dv.reactionBonus);if(p.run&&stat('heal')>0)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+Math.floor(stat('heal')))}};}}
 b.cooldowns??={};for(const s of skills){const rank=p.run?.skills?.[s.id]??0;if(s.kind!=='active'||!rank)continue;b.cooldowns[s.id]=(b.cooldowns[s.id]??0)-dt;const range=s.range??100;if(b.cooldowns[s.id]<=0&&b.enemies.some(e=>distance(e,b.player)<range)){events.push('cast');b.cooldowns[s.id]=s.cd*(1-dv.cooldownReduction);for(const e of b.enemies)if(distance(e,b.player)<range){const d=Math.round(attackPower(p)*s.power*rank*dv.skillDamage);deal(b,e,d,'player');if(s.effect){if(s.effect.burn){e.burn=3;e.burnPower=s.effect.burn;}if(s.effect.wet)e.wet=s.effect.wet;if(s.effect.slow)e.slow=s.effect.slow;if(s.effect.mark)e.mark=s.effect.mark;if(s.effect.poison)e.poison=s.effect.poison;}if(s.chain)for(const q of b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<100).slice(0,s.chain))hit(b,q,Math.round(d*.5),'lightning','player',dv.reactionBonus);}}}
 const beforeHeal=p.run!.hp;p=petCombat(p,b,dt);p=resonance(p,b,dt);const awakeBefore=b.cooldowns?.awake??0;p=awakeTick(p,b,dt,auto);b.healing=(b.healing??0)+Math.max(0,p.run!.hp-beforeHeal);if((b.cooldowns?.awake??0)>awakeBefore)events.push('cast');
 const regenRank=p.run?.skills?.regen??0;if(regenRank&&p.run)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+2*regenRank*dt)}};
 // BOSS 多階段：血量 66%／33% 轉階段（加速＋第二階段衝擊波）。
 for(const e of b.enemies)if(e.boss&&e.hp>0&&e.maxHp){const frac=e.hp/e.maxHp;if((e.phase??0)===0&&frac<=2/3){e.phase=1;events.push('bossPhase');}else if((e.phase??0)===1&&frac<=1/3){e.phase=2;e.cd=0;events.push('bossPhase');}}
 const spawned:Enemy[]=[];
 b.enemies=b.enemies.filter(e=>{if(e.hp>0)return true;b.kills++;p=advance(p,'hunt');if(e.boss)p=advance(p,'boss');p=trackKill(p,e.type??0,!!e.elite,!!e.boss);
  if(e.type===6&&b.enemies.length+spawned.length<80)for(let i=0;i<2;i++){const hp=Math.round(MINION_HP.splitter*diff.hpMul);spawned.push({x:e.x+(i?8:-8),y:e.y,hp,maxHp:hp,type:0,cd:0});}
  if(e.boss){b.bossKills=(b.bossKills??0)+1;if(p.run)p={...p,run:{...p.run,bossKills:(p.run.bossKills??0)+1}};}
  if(e.elite){b.eliteKills=(b.eliteKills??0)+1;if(p.run)p={...p,run:{...p.run,eliteKills:(p.run.eliteKills??0)+1}};}
  const leech=p.run?.skills?.leech??0;if(leech&&p.run)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+2*leech)}};
  p=harvest(trialKill(petXP(p)),region,Math.min(e.type??0,2),!!e.boss);
  const dropChance=e.boss?1:e.elite?BALANCE.boss.eliteDropRate:BALANCE.boss.dropRate+dv.legendBonus;
  if(Math.random()<dropChance&&p.run){const id=p.run.id+'-drop-'+b.kills;if(!p.inventory?.items.some(i=>i.id===id))try{const item=regionalReward(id,region,e.boss?3:e.type??0,e.boss||e.elite?3:1);p=grant(p,item);if(e.boss)b.bossDrops=[...(b.bossDrops??[]),{name:String(item.legacyData?.name??item.slot),quality:item.quality}];}catch{/* 背包滿時掉落略過，不中斷戰鬥 */}}
  b.drops.push({x:e.x,y:e.y,xp:Math.round(BALANCE.kill.xp*diff.xpMul),gold:Math.round((BALANCE.kill.gold+dv.dropGold)*diff.dropMul*(affix==='rich'?BALANCE.affix.richGoldMul:1)*(e.elite?BALANCE.elite.goldMul:1))});return false;});
 b.enemies.push(...spawned);
 b.drops=b.drops.filter(d=>{if(distance(d,b.player)>28)return true;if(p.run?.phase!=='active')return true;p=reward(p,d.xp,d.gold+(b.loot?.owned.fortune??0),BALANCE.kill.skillXp);return false;});
 if(b.chest&&distance(b.chest,b.player)<28&&p.run?.phase==='active'&&p.run!.gold>=BALANCE.chest.cost&&!pending(p)){const n=open(p,b.loot);p=trackChest(n.profile);b.loot=n.loot;delete b.chest;}
 if(p.run?.phase==='active'&&b.enemies.some(e=>target(b,e)===b.player&&distance(e,b.player)<20)&&Math.floor(b.time*5)>Math.floor(old.time*5)){for(const e of b.enemies)if(target(b,e)===b.player&&distance(e,b.player)<20)deal(b,e,(forgeStat(p,'thorn')+awakeningStat(p,'thorn'))*.2,'player');const beforeDamage=p.run!.hp;p=damage(p,hitDamage(3));b.received=(b.received??0)+Math.max(0,beforeDamage-p.run!.hp);}
 if(p.run?.phase==='active'&&b.kills>=(b.goal??30)&&!pending(p)&&!b.loot.offers.length)p=finish(p,'clear');
 if(p.run&&p.run.hp<initialHp)events.push(p.run.hp===0?'death':'hit');return {profile:p,battle:b,events};
}

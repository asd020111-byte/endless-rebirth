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
import {pending,attackPower,attackCooldown,skills} from './skills';
import {freshLoot,open,pick,type ChestState} from './loot';
import {choose,choices} from './skills';
export type Point={x:number;y:number};
export type Enemy=Point&{type?:number;boss?:boolean;mark?:number;slow?:number;partyScaled?:boolean;hp:number;poison?:number;wet?:number;burn?:number;burnPower?:number};
export type Drop=Point&{xp:number;gold:number};
export type Battle={report?:Report;healing?:number;received?:number;bossWave?:number;motion?:{x:number;y:number;time:number;escape:number};allies?:Ally[];goal?:number;loot?:ChestState;chest?:Point;autoChoose?:boolean;cooldowns?:Record<string,number>;player:Point;enemies:Enemy[];drops:Drop[];time:number;spawn:number;attack:number;kills:number};
export const freshBattle=():Battle=>({player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:0,attack:0,kills:0});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
function toward(a:Point,b:Point,s:number){const d=distance(a,b);return d?{x:(b.x-a.x)/d*s,y:(b.y-a.y)/d*s}:{x:0,y:0};}
export function step(p:Profile,old:Battle,dt:number,input:Point,auto:boolean):{profile:Profile;battle:Battle;events?:('attack'|'cast'|'hit'|'death')[]}{
 if(p.run?.phase!=='active')return {profile:p,battle:old};
 if(pending(p)){if(auto&&old.autoChoose!==false)return {profile:choose(p,preferred(choices(p).map(s=>s.id),jobPriority(p))),battle:old};return {profile:p,battle:old};}
 if(old.loot?.offers.length){if(auto&&old.autoChoose!==false){const n=pick(p,old.loot,autoLoot(p,old.loot.offers));return {profile:n.profile,battle:{...old,loot:n.loot}};}return {profile:p,battle:old};}
 dt=Math.max(0,Math.min(.05,dt));const events:('attack'|'cast'|'hit'|'death')[]=[];const initialHp=p.run.hp;const b=structuredClone(old);b.time+=dt;b.spawn-=dt;b.attack-=dt;b.loot??=freshLoot();if(!b.chest&&b.kills>=(b.loot.opened+1)*5)b.chest={x:400+100*Math.sin(b.kills),y:300};
 if(b.spawn<=0&&b.enemies.length<80){b.spawn=1;const a=b.time*2.399;b.enemies.push({x:400+390*Math.cos(a),y:300+290*Math.sin(a),hp:20,type:Math.floor(Math.random()*3)});}
 const wave=Math.floor(b.time/90);if(wave>(b.bossWave??0)&&b.enemies.length<80){b.bossWave=wave;b.enemies.push({x:400,y:12,hp:(350+wave*180)*(b.goal===60?2:b.goal===45?1.5:1),boss:true});}
 let v=input;if(auto&&!v.x&&!v.y)v=unstuck(b,smartMove(p,b),dt);
 const n=Math.max(1,Math.hypot(v.x,v.y));b.player.x=Math.max(12,Math.min(788,b.player.x+v.x/n*(150+forgeStat(p,'move')+awakeningStat(p,'move'))*dt));b.player.y=Math.max(12,Math.min(588,b.player.y+v.y/n*(150+forgeStat(p,'move')+awakeningStat(p,'move'))*dt));
 p=partyTick(p,b,dt);
 for(const e of b.enemies){e.mark=Math.max(0,(e.mark??0)-dt);e.slow=Math.max(0,(e.slow??0)-dt);const t=target(b,e);const q=toward(e,t,45*dt*((e.slow??0)>0?.5:1));if('hp' in t&&distance(e,t)<20&&Math.floor(b.time*5)>Math.floor(old.time*5)){const a=allyPassive(t);t.hp=Math.max(0,t.hp-3*(1-Math.min(.9,(a.guard??0)/100)));deal(b,e,(a.thorn??0)*.2,'ally');};e.x+=q.x;e.y+=q.y;}
 if(b.attack<=0){b.attack=Math.max(.15,attackCooldown(p)-.04*(b.loot.owned.haste??0));for(const e of b.enemies)if(e.hp>0&&distance(e,b.player)<85){const stat=(k:string)=>forgeStat(p,k)+awakeningStat(p,k)+supportStat(p,k),d=(attackPower(p)+2*(b.loot.owned.damage??0))*(Math.random()<Math.min(1,stat('crit')/100)?2:1);events.push('attack');hit(b,e,d,'physical');const eh=e.hp,ph=p.run!.hp;p=enchantHit(p,e);const ed=eh-e.hp;e.hp=eh;deal(b,e,ed,'player');b.healing=(b.healing??0)+Math.max(0,p.run!.hp-ph);if(stat('burn')>0){e.burn=3;e.burnPower=stat('burn');}const chain=Math.floor(stat('chain'));for(const q of b.enemies.filter(q=>q!==e&&q.hp>0&&distance(q,e)<100).slice(0,chain))hit(b,q,d*.5,'lightning');if(p.run&&stat('heal')>0)p={...p,run:{...p.run,hp:Math.min(p.run.maxHp,p.run.hp+Math.floor(stat('heal')))}};}}
 b.cooldowns??={};for(const s of skills){const rank=p.run?.skills?.[s.id]??0;if(s.kind!=='active'||!rank)continue;b.cooldowns[s.id]=(b.cooldowns[s.id]??0)-dt;if(b.cooldowns[s.id]<=0&&b.enemies.some(e=>distance(e,b.player)<100)){events.push('cast');b.cooldowns[s.id]=s.cd;for(const e of b.enemies)if(distance(e,b.player)<100)deal(b,e,Math.round(attackPower(p)*s.power*rank),'player');}}
 const beforeHeal=p.run!.hp;p=petCombat(p,b,dt);p=resonance(p,b,dt);const awakeBefore=b.cooldowns?.awake??0;p=awakeTick(p,b,dt,auto);b.healing=(b.healing??0)+Math.max(0,p.run!.hp-beforeHeal);if((b.cooldowns?.awake??0)>awakeBefore)events.push('cast');
 b.enemies=b.enemies.filter(e=>{if(e.hp>0)return true;b.kills++;p=advance(p,'hunt');if(e.boss)p=advance(p,'boss');p=harvest(trialKill(petXP(p)),b.goal===60?2:b.goal===45?1:0,e.type??0,!!e.boss);if((e.boss||Math.random()<.025)&&p.run){const id=p.run.id+'-drop-'+b.kills;if(!p.inventory?.items.some(i=>i.id===id))p=grant(p,regionalReward(id,b.goal===60?2:b.goal===45?1:0,e.boss?3:e.type??0,e.boss?3:1));}b.drops.push({x:e.x,y:e.y,xp:5,gold:2});return false;});
 b.drops=b.drops.filter(d=>{if(distance(d,b.player)>28)return true;p=reward(p,d.xp,d.gold+(b.loot?.owned.fortune??0),2);return false;});
 if(b.chest&&distance(b.chest,b.player)<28&&p.run!.gold>=5&&!pending(p)){const n=open(p,b.loot);p=n.profile;b.loot=n.loot;delete b.chest;}
 if(b.enemies.some(e=>target(b,e)===b.player&&distance(e,b.player)<20)&&Math.floor(b.time*5)>Math.floor(old.time*5)){for(const e of b.enemies)if(target(b,e)===b.player&&distance(e,b.player)<20)deal(b,e,(forgeStat(p,'thorn')+awakeningStat(p,'thorn'))*.2,'player');const beforeDamage=p.run!.hp;p=damage(p,Math.max(1,Math.round((3-(p.run?.skills?.guard??0)-(b.loot.owned.guard??0))*(1-Math.min(.9,(forgeStat(p,'guard')+awakeningStat(p,'guard'))/100)))));b.received=(b.received??0)+Math.max(0,beforeDamage-p.run!.hp);}
 if(p.run?.phase==='active'&&b.kills>=(b.goal??30)&&!pending(p)&&!b.loot.offers.length)p=finish(p,'clear');
 if(p.run&&p.run.hp<initialHp)events.push(p.run.hp===0?'death':'hit');return {profile:p,battle:b,events};
}

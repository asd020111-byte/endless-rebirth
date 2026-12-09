import {type Profile,damage,reward,finish} from './domain';
import {pending,attackPower,attackCooldown,skills} from './skills';
export type Point={x:number;y:number};
export type Enemy=Point&{hp:number};
export type Drop=Point&{xp:number;gold:number};
export type Battle={cooldowns?:Record<string,number>;player:Point;enemies:Enemy[];drops:Drop[];time:number;spawn:number;attack:number;kills:number};
export const freshBattle=():Battle=>({player:{x:400,y:300},enemies:[],drops:[],time:0,spawn:0,attack:0,kills:0});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
function toward(a:Point,b:Point,s:number){const d=distance(a,b);return d?{x:(b.x-a.x)/d*s,y:(b.y-a.y)/d*s}:{x:0,y:0};}
export function step(p:Profile,old:Battle,dt:number,input:Point,auto:boolean):{profile:Profile;battle:Battle}{
 if(p.run?.phase!=='active'||pending(p))return {profile:p,battle:old};
 dt=Math.max(0,Math.min(.05,dt));const b=structuredClone(old);b.time+=dt;b.spawn-=dt;b.attack-=dt;
 if(b.spawn<=0&&b.enemies.length<80){b.spawn=1;const a=b.time*2.399;b.enemies.push({x:400+390*Math.cos(a),y:300+290*Math.sin(a),hp:20});}
 let v=input;if(auto&&!v.x&&!v.y){const target=b.drops.slice().sort((a,c)=>distance(a,b.player)-distance(c,b.player))[0];v=target?toward(b.player,target,1):{x:Math.cos(b.time),y:Math.sin(b.time)};for(const e of b.enemies)if(distance(e,b.player)<65){const q=toward(e,b.player,2);v={x:v.x+q.x,y:v.y+q.y};}}
 const n=Math.max(1,Math.hypot(v.x,v.y));b.player.x=Math.max(12,Math.min(788,b.player.x+v.x/n*150*dt));b.player.y=Math.max(12,Math.min(588,b.player.y+v.y/n*150*dt));
 for(const e of b.enemies){const q=toward(e,b.player,45*dt);e.x+=q.x;e.y+=q.y;}
 if(b.attack<=0){b.attack=attackCooldown(p);for(const e of b.enemies)if(distance(e,b.player)<85)e.hp-=attackPower(p);}
 b.cooldowns??={};for(const s of skills){const rank=p.run?.skills?.[s.id]??0;if(s.kind!=='active'||!rank)continue;b.cooldowns[s.id]=(b.cooldowns[s.id]??0)-dt;if(b.cooldowns[s.id]<=0&&b.enemies.some(e=>distance(e,b.player)<100)){b.cooldowns[s.id]=s.cd;for(const e of b.enemies)if(distance(e,b.player)<100)e.hp-=Math.round(attackPower(p)*s.power*rank);}}
 b.enemies=b.enemies.filter(e=>{if(e.hp>0)return true;b.kills++;b.drops.push({x:e.x,y:e.y,xp:5,gold:2});return false;});
 b.drops=b.drops.filter(d=>{if(distance(d,b.player)>28)return true;p=reward(p,d.xp,d.gold,2);return false;});
 if(b.enemies.some(e=>distance(e,b.player)<20)&&Math.floor(b.time*5)>Math.floor(old.time*5))p=damage(p,Math.max(1,3-(p.run?.skills?.guard??0)));
 if(p.run?.phase==='active'&&b.kills>=30&&!pending(p))p=finish(p,'clear');
 return {profile:p,battle:b};
}

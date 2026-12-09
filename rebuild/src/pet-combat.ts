import {deal} from './report';
import {hit} from './reactions';
import type {Battle} from './combat';
import type {Profile} from './domain';
import {growth} from './growth';
export function petCombat(p:Profile,b:Battle,dt:number):Profile{
 if(!p.run||p.run.phase!=='active')return p;
 const g=growth(p),a=g.book[g.pet],id=g.pet,c=b.cooldowns??={};
 const power=(6+Math.min(1+Math.floor(a.xp/20),30)*2)*(a.path===1?1.5:1)*(1+.1*(a.talents[0]??0)+(a.gear===1?.2:0));
 const dist=(e:{x:number;y:number},q:{x:number;y:number})=>Math.hypot(e.x-q.x,e.y-q.y);
 const heal=(n:number)=>{p={...p,run:{...p.run!,hp:Math.min(p.run!.maxHp,p.run!.hp+Math.round(n))}};};
 for(const e of b.enemies){if((e.poison??0)>0){e.poison=Math.max(0,e.poison!-dt);deal(b,e,power*.3*dt,'status');}if((e.wet??0)>0)e.wet=Math.max(0,e.wet!-dt);if((e.burn??0)>0){deal(b,e,(e.burnPower??3)*Math.min(dt,e.burn!),'status');e.burn=Math.max(0,e.burn!-dt);}}
 c.petHeal=(c.petHeal??0)-dt;if(a.gear===3&&c.petHeal<=0){heal(3);c.petHeal=3;}
 c.pet=(c.pet??0)-dt;if(c.pet>0)return p;c.pet=(a.path===2?1.8:2.6)*Math.max(.65,1-.05*(a.talents[1]??0));
 const near=b.enemies.filter(e=>e.hp>0&&dist(e,b.player)<180).sort((e,q)=>dist(e,b.player)-dist(q,b.player)),e=near[0];
 if(id===2||a.path===3)heal(power*.4+(a.talents[2]??0));if(id===5)heal(3);if(id===6)b.attack=Math.max(0,b.attack-.35);if(!e)return p;
 if(id===0)for(const q of near.filter(q=>dist(q,e)<55)){hit(b,q,power*((q.burn??0)>0?1.4:1),'fire','pet');q.burn=3;}
 if(id===1)for(const q of near.slice(0,3))hit(b,q,power,'lightning','pet');
 if(id===3)deal(b,e,power*(p.job==='shadow'?2:1.3),'pet');
 if(id===4)for(const q of near.slice(0,5))q.wet=5;
 if(id===5)deal(b,e,power,'pet');
 if(id===7)for(const q of near.slice(0,3))q.poison=5;
 return p;
}

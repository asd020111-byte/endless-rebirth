import type {Profile} from './domain';
import type {Loot} from './loot';
import type {SkillId} from './skills';
export const lootPriority:Loot[]=['fortune','damage','haste','guard','vitality','heal'];
export const skillPriority:SkillId[]=['strike','power','haste','guard','burst'];
export function preferred<T extends string>(options:readonly T[],priority:readonly T[]):T{if(!options.length)throw Error('No options');return priority.find(x=>options.includes(x))??options[0];}
export function autoLoot(p:Profile,options:Loot[]){return p.run&&p.run.hp<p.run.maxHp*.4&&options.includes('heal')?'heal':preferred(options,lootPriority);}

import type {Battle,Point} from './combat';
export function smartMove(p:Profile,b:Battle):Point{const d=(a:Point,c:Point)=>Math.hypot(a.x-c.x,a.y-c.y),unit=(a:Point,c:Point)=>{const n=d(a,c)||1;return {x:(c.x-a.x)/n,y:(c.y-a.y)/n};};const low=!!p.run&&p.run.hp<p.run.maxHp*.35;const targets=[...b.drops,...(b.chest&&(p.run?.gold??0)>=5?[b.chest]:[])];const risk=(a:Point)=>b.enemies.reduce((s,e)=>s+Math.max(0,100-d(a,e))/100,0);targets.sort((a,c)=>d(a,b.player)+risk(a)*(low?250:100)-d(c,b.player)-risk(c)*(low?250:100));const t=targets[0],v=t?unit(b.player,t):{x:Math.cos(b.time),y:Math.sin(b.time)};for(const e of b.enemies){const n=d(e,b.player),radius=low?110:65;if(n<radius){const q=unit(e,b.player),w=(1-n/radius)*(low?5:3);v.x+=q.x*w;v.y+=q.y*w;}}if(b.player.x<45)v.x+=1;if(b.player.x>755)v.x-=1;if(b.player.y<45)v.y+=1;if(b.player.y>555)v.y-=1;return v;}

export function jobPriority(p:Profile):SkillId[]{if(p.run&&p.run.hp<p.run.maxHp*.35)return ['guard','haste','power','strike','burst'];switch(p.job){case 'sword':return ['strike','power','haste','guard','burst'];case 'guardian':return ['guard','power','haste','burst'];case 'mage':case 'summoner':return ['burst','power','haste','guard'];default:return ['haste','power','burst','guard'];}}
export function smartSpeed(p:Profile,b:Battle):number{return p.run?.phase==='active'&&p.run.hp>=p.run.maxHp*.65&&!b.loot?.offers.length&&!b.enemies.some(e=>Math.hypot(e.x-b.player.x,e.y-b.player.y)<110)?2:1;}
export function unstuck(b:Battle,v:Point,dt:number):Point{const s=b.motion??={x:b.player.x,y:b.player.y,time:0,escape:0};s.time+=dt;if(s.time>=2){if(Math.hypot(s.x-b.player.x,s.y-b.player.y)<20)s.escape=1.5;s.x=b.player.x;s.y=b.player.y;s.time=0;}if(s.escape>0){s.escape=Math.max(0,s.escape-dt);return {x:(400-b.player.x)/400+Math.cos(b.time*3),y:(300-b.player.y)/300+Math.sin(b.time*3)};}return v;}

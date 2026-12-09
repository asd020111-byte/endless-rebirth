import {hit} from './reactions';
import type {Profile} from './domain';
import type {Battle,Point,Enemy} from './combat';
export type PartyConfig={on:boolean;tactic:number;slots:{job:number;pet:number}[]};
export type Ally=Point&{job:number;pet:number;hp:number;cd:number;pc:number;rescue:number};
export const config=(p:Profile):PartyConfig=>p.party??{on:false,tactic:0,slots:[{job:3,pet:2},{job:1,pet:1}]};
export function configure(p:Profile,q:PartyConfig):Profile{if(p.run||q.slots.length!==2||!Number.isInteger(q.tactic)||q.tactic<0||q.tactic>2||q.slots.some(a=>!Number.isInteger(a.job)||a.job<0||a.job>5||!Number.isInteger(a.pet)||a.pet<0||a.pet>7))throw Error('Invalid party');return {...p,party:q};}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export function target(b:Battle,e:Enemy):Point|Ally{return (b.allies??[]).filter(a=>a.hp>0).reduce<Point|Ally>((best,a)=>dist(a,e)*(a.job===3?.65:1)<dist(best,e)?a:best,b.player);}
export function partyTick(p:Profile,b:Battle,dt:number):Profile{const q=config(p);if(!q.on||!p.run)return p;b.allies??=q.slots.map((a,i)=>({...a,x:b.player.x+(i?30:-30),y:b.player.y+35,hp:100,cd:0,pc:0,rescue:0}));
for(const e of b.enemies)if(!e.partyScaled){e.hp*=1.45;e.partyScaled=true;}
for(const a of b.allies){if(a.hp<=0){a.rescue=dist(a,b.player)<35?a.rescue+dt:0;if(a.rescue>=2){a.hp=45;a.rescue=0;}continue;}const near=b.enemies.filter(e=>e.hp>0).sort((x,y)=>dist(a,x)-dist(a,y)),e=near[0],range=[45,105,135,40,90,35][a.job],t=e&&dist(b.player,e)<[210,85,300][q.tactic]?e:b.player,d=Math.max(1,dist(a,t));if(d>(t===b.player?45:range*.7)){a.x=Math.max(12,Math.min(788,a.x+(t.x-a.x)/d*110*dt));a.y=Math.max(12,Math.min(588,a.y+(t.y-a.y)/d*110*dt));}a.pc-=dt;if(a.pc<=0){a.pc=3;if(a.pet===2||a.pet===5)a.hp=Math.min(100,a.hp+5);if(a.pet===6)a.cd=Math.max(0,a.cd-.5);if(e&&dist(a,e)<150){const power=6+p.run.progress.level;if(a.pet===4)e.wet=5;if(a.pet===7)e.poison=5;if(a.pet===0){hit(b,e,power,'fire');e.burn=3;}if(a.pet===1)for(const x of near.slice(0,3))if(dist(a,x)<150)hit(b,x,power,'lightning');if(a.pet===3||a.pet===5)hit(b,e,power,'physical');}}a.cd-=dt;if(a.cd<=0){a.cd=[.9,1.4,.8,1.3,1.2,.65][a.job];if(e&&dist(a,e)<range){const power=9+p.run.progress.level*1.3;if(a.job===1)for(const x of near.filter(x=>dist(x,e)<55)){x.burn=3;x.hp-=power;}else e.hp-=power*(a.job===5?1.4:1);}}}
return p;}

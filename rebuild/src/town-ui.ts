import type {Profile,Stats} from './domain';
import {equip,unequip,remove,improve,allocate,slots} from './equipment';
import {buy,claimQuest,dungeons} from './town';
export function townUI(root:HTMLElement,p:Profile,apply:(p:Profile)=>void,start:(id:string)=>void){
 root.replaceChildren();if(p.run)return;
 const button=(parent:HTMLElement,label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{try{fn();}catch(e){status.textContent=String(e);}};parent.append(b);};
 const status=document.createElement('p');status.textContent='主城｜永久金幣 '+p.gold;root.append(status);
 const nav=document.createElement('div');root.append(nav);const panel=document.createElement('section');root.append(panel);
 const show=(name:string)=>{panel.replaceChildren();const h=document.createElement('h3');h.textContent=name;panel.append(h);};
 button(nav,'副本',()=>{show('副本選擇');for(const d of dungeons)button(panel,d.name+' Lv.'+d.level,()=>start(d.id));});
 button(nav,'背包',()=>{show('背包');for(const item of p.inventory?.items??[]){const row=document.createElement('div');row.textContent=item.slot+' '+item.quality+' +'+item.upgrade;panel.append(row);button(row,'穿戴',()=>apply(equip(p,item.id)));button(row,'出售',()=>apply(remove(p,item.id,'sell')));button(row,'分解',()=>apply(remove(p,item.id,'salvage')));}for(const s of slots)if(p.inventory?.equipped[s])button(panel,'卸下 '+s,()=>apply(unequip(p,s)));});
 button(nav,'鐵匠鋪',()=>{show('鐵匠鋪');for(const item of p.inventory?.items??[]){const row=document.createElement('div');row.textContent=item.slot+' '+item.quality;panel.append(row);for(const mode of ['upgrade','refine','enchant'] as const)button(row,{upgrade:'強化',refine:'精煉',enchant:'附魔'}[mode],()=>apply(improve(p,item.id,mode)));}});
 button(nav,'商店',()=>{show('商店');button(panel,'普通武器 10G',()=>apply(buy(p,crypto.randomUUID())));});
 button(nav,'公會／任務',()=>{show('公會任務：完成一次副本結算');button(panel,'領取 10G',()=>apply(claimQuest(p)));});
 button(nav,'機體',()=>{show('角色機體');button(panel,'男性',()=>apply({...p,body:'male'}));button(panel,'女性',()=>apply({...p,body:'female'}));});
 button(nav,'素質',()=>{show('角色素質');for(const k of Object.keys(p.stats) as (keyof Stats)[])button(panel,k.toUpperCase()+' '+p.stats[k]+' +',()=>apply(allocate(p,k)));});
}

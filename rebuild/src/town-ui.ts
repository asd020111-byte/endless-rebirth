import {preview as drawPreview} from './preview';
import {appearance} from './equipment';
import {refineLegacy,legacyAffixes,rerollAffix} from './forge';
import {data,options,startTrial,chooseAwakening} from './awakening';
import {config,configure} from './party';
import {partyJobs,awakenings} from './legacy-data';
import {growth,buyTalent,resetTalents,selectPet,evolvePet,trainPet,resetPet,equipPet} from './growth';
import {branches,pets,petPaths,petTalents} from './legacy-data';
import type {Profile,Stats} from './domain';
import {equip,unequip,remove,improve,allocate,slots} from './equipment';
import {buy,claimQuest,dungeons} from './town';
export function townUI(root:HTMLElement,p:Profile,apply:(p:Profile)=>void,start:(id:string)=>void){
 root.replaceChildren();if(p.run)return;
 const button=(parent:HTMLElement,label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{try{fn();}catch(e){status.textContent=String(e);}};parent.append(b);};
 const status=document.createElement('p');status.textContent='主城｜永久金幣 '+p.gold;root.append(status);const preview=document.createElement('div');preview.textContent='目前外觀：'+(p.body==='female'?'女性':'男性')+'｜'+appearance(p).map(a=>a.slot+': '+a.asset).join(' / ');root.append(preview);drawPreview(preview,p);
 const nav=document.createElement('div');root.append(nav);const panel=document.createElement('section');root.append(panel);
 const show=(name:string)=>{panel.replaceChildren();const h=document.createElement('h3');h.textContent=name;panel.append(h);};
 button(nav,'副本',()=>{show('副本選擇');for(const d of dungeons)button(panel,d.name+' Lv.'+d.level,()=>start(d.id));});
 button(nav,'背包',()=>{show('背包');for(const item of p.inventory?.items??[]){const row=document.createElement('div');row.textContent=item.slot+' '+item.quality+' +'+item.upgrade;panel.append(row);button(row,'穿戴',()=>apply(equip(p,item.id)));button(row,'出售',()=>apply(remove(p,item.id,'sell')));button(row,'分解',()=>apply(remove(p,item.id,'salvage')));}for(const s of slots)if(p.inventory?.equipped[s])button(panel,'卸下 '+s,()=>apply(unequip(p,s)));});
 button(nav,'鐵匠鋪',()=>{show('鐵匠鋪｜精煉粉末 '+(p.inventory?.powder??0));for(const item of p.inventory?.items??[]){const row=document.createElement('div');row.textContent=item.slot+' '+item.quality;panel.append(row);if(item.legacyData){row.append(document.createTextNode(' '+legacyAffixes(item).map(a=>a.key+' +'+a.val).join(' / ')));for(const [j,a] of legacyAffixes(item).entries())if(j>0)button(row,'洗鍊 '+a.key+' 15G+3粉末',()=>apply(rerollAffix(p,item.id,j,Math.random())));button(row,'原版精煉 +'+(item.refine+1),()=>apply(refineLegacy(p,item.id)));}for(const mode of ['upgrade','refine','enchant'] as const)button(row,{upgrade:'強化',refine:'精煉',enchant:'附魔'}[mode],()=>apply(mode==='refine'&&item.legacyData?refineLegacy(p,item.id):improve(p,item.id,mode)));}});
 button(nav,'商店',()=>{show('商店');button(panel,'普通武器 10G',()=>apply(buy(p,crypto.randomUUID())));});
 button(nav,'公會／任務',()=>{show('公會任務：完成一次副本結算');button(panel,'領取 10G',()=>apply(claimQuest(p)));});
 button(nav,'機體',()=>{show('角色機體');button(panel,'男性',()=>apply({...p,body:'male'}));button(panel,'女性',()=>apply({...p,body:'female'}));});
 button(nav,'天賦',()=>{const g=growth(p);show('天賦點 '+g.points);for(const [b,branch] of branches.entries()){const section=document.createElement('details');const h=document.createElement('summary');h.textContent=branch[0];section.append(h);panel.append(section);for(const [i,node] of branch[2].entries())button(section,node[1]+' '+(g.ranks[branch[0]+i]??0)+'/3',()=>apply(buyTalent(p,b,i)));}button(panel,'免費重置',()=>apply(resetTalents(p)));});
 button(nav,'寵物',()=>{const g=growth(p),a=g.book[g.pet];show(pets[g.pet][0]+' Lv.'+(1+Math.floor(a.xp/20)));for(const [i,pet] of pets.entries())button(panel,pet[0]+(g.book[i]?'':' 80G'),()=>apply(selectPet(p,i)));for(const [i,name] of ['原始',...petPaths[g.pet]].entries())button(panel,name,()=>apply(evolvePet(p,i)));for(const [i,name] of petTalents.entries())button(panel,name+' '+(a.talents[i]??0)+'/5',()=>apply(trainPet(p,i)));button(panel,'免費重置寵物天賦',()=>apply(resetPet(p)));for(const [i,name] of ['無','獵魂護符','共鳴晶石','生命鈴鐺'].entries())button(panel,name+(a.gear===i?' ✓':i&&!a.gearBook?.[i]?' 30G+3材料':''),()=>apply(equipPet(p,i)));});
 button(nav,'隊伍',()=>{const q=config(p);show('三人AI隊伍');button(panel,q.on?'停用隊伍':'啟用隊伍',()=>apply(configure(p,{...q,on:!q.on})));button(panel,'戰術 '+['平衡','跟隨','進攻'][q.tactic],()=>apply(configure(p,{...q,tactic:(q.tactic+1)%3})));for(const [i,a] of q.slots.entries()){button(panel,'隊友 '+(i+1)+' '+partyJobs[a.job],()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,job:(x.job+1)%6}:x)})));button(panel,'進階 '+(a.adv?awakenings[partyJobs[a.job] as keyof typeof awakenings][a.adv-1][0]:'無'),()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,adv:((x.adv??0)+1)%3}:x)})));button(panel,'寵物 '+pets[a.pet][0],()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,pet:(x.pet+1)%8}:x)})));}});
 button(nav,'職業覺醒',()=>{const a=data(p);show('公會經驗 '+(p.guildXP??0)+'/20｜試煉 '+(a.quest===p.job?a.kills:0)+'/50');button(panel,'接取試煉',()=>apply(startTrial(p)));for(const [i,v] of options(p).entries())button(panel,String(v[0])+'｜'+String(v[2]),()=>apply(chooseAwakening(p,i)));});
 button(nav,'素質',()=>{show('角色素質');for(const k of Object.keys(p.stats) as (keyof Stats)[])button(panel,k.toUpperCase()+' '+p.stats[k]+' +',()=>apply(allocate(p,k)));});
}

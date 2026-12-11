import type {Profile} from './domain';
// POE 式天賦大網（2026-12-11）：六職業起始點圍繞中央初心者之心，
// 每職 3 條流派路線向外擴散；同職路線橫向相連、相鄰職業有跨職橋、
// 外圈環路互通，盤根錯節可抄近路。路徑節點強化該流派相關技能能力，
// 核心節點是攻擊裂變質變。天賦點由里程碑另外給（與素質點分開計算）。
export type TalentWeb={nodes:string[];bonus?:number};
export type TalentNode={id:string;name:string;desc:string;x:number;y:number;cost:number;tier:'center'|'start'|'small'|'mid'|'core'|'bridge';job?:string;route?:string;fx:Record<string,number>;core?:string};
type RouteDef={route:string;core:string;coreName:string;coreDesc:string;path:[string,string,number,string][]};
// path: [節點名, 效果key, 數值, 說明] ×5（小,小,中,小,小）皆強化相關技能
const JOBS:{job:string;name:string;routes:RouteDef[]}[]=[
{job:'sword',name:'劍士',routes:[
 {route:'裂空流',core:'split',coreName:'裂空斬·劍氣分裂',coreDesc:'普攻命中分裂 2 道小劍氣追擊附近敵人（50% 傷害）',path:[['劍氣鋒芒','power',2,'攻擊 +2，劍氣傷害提升'],['疾風劍步','haste',4,'攻速 +4%'],['劍氣穿透','proj',1,'專精：劍氣可穿透 +1 目標'],['劍氣疾行','haste',4,'攻速 +4%，劍氣更快'],['裂空蓄勢','power',3,'攻擊 +3']]},
 {route:'血怒流',core:'bloodrage',coreName:'血怒·吸血狂暴',coreDesc:'吸血翻倍；HP<40% 攻速與傷害大幅提升',path:[['嗜血','leech',1,'每次擊殺回復 +1 HP'],['血氣','power',2,'攻擊 +2'],['狂怒之心','leech',2,'專精：吸血 +2'],['不屈','guard',4,'減傷 +4%'],['血怒蓄勢','haste',5,'攻速 +5%']]},
 {route:'暴擊流',core:'critburst',coreName:'戰神之心·暴擊裂變',coreDesc:'暴擊爆發衝擊波傷及周圍，暴擊傷害 +50%',path:[['銳眼','crit',3,'暴擊率 +3%'],['重擊','critDmg',10,'暴擊傷害 +10%'],['戰意','crit',4,'專精：暴擊率 +4%'],['破甲','power',2,'攻擊 +2'],['致命','critDmg',15,'暴擊傷害 +15%']]}]},
{job:'mage',name:'法師',routes:[
 {route:'元素流',core:'element',coreName:'元素共鳴·反應連鎖',coreDesc:'元素反應連鎖跳到附近敵人，反應傷害 +25%',path:[['元素親和','skillDmg',5,'技能傷害 +5%'],['燃燒掌握','burn',2,'燃燒傷害 +2'],['共鳴','element',15,'專精：元素反應 +15%'],['潮濕掌握','skillDmg',5,'技能傷害 +5%'],['元素蓄勢','cd',4,'技能冷卻 -4%']]},
 {route:'隕星流',core:'meteor',coreName:'隕星墜落·範圍爆炸',coreDesc:'火球擊殺有機率再落小隕星爆炸',path:[['火球精通','skillDmg',5,'火球等技能傷害 +5%'],['爆裂','explode',10,'爆炸傷害 +10%'],['隕星引導','explode',15,'專精：爆炸範圍傷害 +15%'],['熾熱','burn',2,'燃燒 +2'],['天火蓄勢','skillDmg',6,'技能傷害 +6%']]},
 {route:'時空流',core:'timewarp',coreName:'時空裂隙·冷卻重置',coreDesc:'主動技能有機率不進冷卻，擊殺縮短冷卻',path:[['時感','cd',4,'冷卻 -4%'],['加速','haste',4,'攻速 +4%'],['時空編織','cd',6,'專精：冷卻 -6%'],['回溯','skillDmg',5,'技能傷害 +5%'],['裂隙蓄勢','cd',5,'冷卻 -5%']]}]},
{job:'ranger',name:'遊俠',routes:[
 {route:'箭雨流',core:'arrowrain',coreName:'箭雨·分裂散射',coreDesc:'普攻額外散射 2 箭（遞減傷害）',path:[['箭術','power',2,'攻擊 +2'],['疾射','haste',4,'攻速 +4%'],['散射','proj',1,'專精：投射 +1'],['鷹眼','crit',3,'暴擊率 +3%'],['箭雨蓄勢','power',3,'攻擊 +3']]},
 {route:'狩獵流',core:'huntmark',coreName:'狩獵標記·連鎖獵殺',coreDesc:'命中標記，擊殺標記者標記跳下一隻並爆發',path:[['追蹤','mark',10,'對標記傷害 +10%'],['弱點','crit',3,'暴擊率 +3%'],['獵手本能','mark',15,'專精：標記傷害 +15%'],['處決箭','power',2,'攻擊 +2'],['獵殺蓄勢','critDmg',12,'暴擊傷害 +12%']]},
 {route:'疾風流',core:'gale',coreName:'疾風連射·攻速裂變',coreDesc:'連續攻擊疊攻速，滿層射穿透箭',path:[['疾風步法','move',4,'移速 +4%'],['連射','haste',5,'攻速 +5%'],['風行','haste',5,'專精：攻速 +5%'],['輕盈','move',4,'移速 +4%'],['疾風蓄勢','haste',6,'攻速 +6%']]}]},
{job:'guardian',name:'守護者',routes:[
 {route:'不滅流',core:'undying',coreName:'不滅誓約·低血不死',coreDesc:'HP<30% 減傷；每局一次致命傷保留 1 HP',path:[['堅韌','guard',4,'減傷 +4%'],['生命','vit',2,'VIT +2（HP）'],['誓約','guard',5,'專精：減傷 +5%'],['再生','regen',1,'每秒回復 +1'],['不滅蓄勢','vit',3,'VIT +3']]},
 {route:'荊棘流',core:'thornburst',coreName:'荊棘反傷·反擊爆炸',coreDesc:'受擊反傷累積怒氣，滿了震地爆炸',path:[['荊棘','thorn',3,'反傷 +3'],['厚甲','guard',4,'減傷 +4%'],['怒氣','thorn',4,'專精：反傷 +4'],['震地','power',2,'攻擊 +2'],['荊棘蓄勢','thorn',5,'反傷 +5']]},
 {route:'聖盾流',core:'shieldguard',coreName:'聖盾守衛·召喚守衛',coreDesc:'聖盾守衛跟隨，定期嘲諷並盾擊周圍敵人',path:[['聖光','guard',4,'減傷 +4%'],['守護','vit',2,'VIT +2'],['聖盾','summon',10,'專精：守衛傷害 +10%'],['庇護','regen',1,'回復 +1'],['聖盾蓄勢','summon',15,'守衛傷害 +15%']]}]},
{job:'summoner',name:'召喚師',routes:[
 {route:'軍團流',core:'legion',coreName:'精靈軍團·召喚裂變',coreDesc:'召喚物擊殺有機率再召小精靈助戰',path:[['契約','summon',10,'召喚傷害 +10%'],['精靈親和','regen',1,'回復 +1'],['軍團','summon',15,'專精：召喚傷害 +15%'],['增援','haste',4,'攻速 +4%'],['軍團蓄勢','summon',15,'召喚傷害 +15%']]},
 {route:'雷電流',core:'chainlightning',coreName:'雷電契約·連鎖閃電',coreDesc:'攻擊附帶閃電連鎖 +3 目標',path:[['雷感','chain',1,'連鎖 +1'],['電荷','skillDmg',5,'技能傷害 +5%'],['雷電契約','chain',1,'專精：連鎖 +1'],['導電','power',2,'攻擊 +2'],['雷電蓄勢','chain',1,'連鎖 +1']]},
 {route:'犧牲流',core:'sacrifice',coreName:'犧牲獻祭·召喚爆炸',coreDesc:'擊殺敵人累積獻祭，定期大範圍爆炸',path:[['獻祭','explode',10,'爆炸 +10%'],['靈魂','skillDmg',5,'技能傷害 +5%'],['犧牲儀式','explode',15,'專精：爆炸 +15%'],['血祭','leech',1,'吸血 +1'],['犧牲蓄勢','explode',15,'爆炸 +15%']]}]},
{job:'shadow',name:'暗影者',routes:[
 {route:'影分身流',core:'shadowclone',coreName:'影分身·雙重攻擊',coreDesc:'影分身複製普攻（50% 傷害）',path:[['影步','move',4,'移速 +4%'],['暗襲','power',2,'攻擊 +2'],['分身術','haste',5,'專精：攻速 +5%'],['影襲','crit',3,'暴擊率 +3%'],['影分身蓄勢','power',3,'攻擊 +3']]},
 {route:'劇毒流',core:'poisoncloud',coreName:'劇毒擴散·毒霧連鎖',coreDesc:'中毒敵人死亡毒霧擴散，毒傷疊層',path:[['毒刃精通','poison',2,'毒傷 +2'],['淬毒','power',2,'攻擊 +2'],['劇毒','poison',3,'專精：毒傷 +3'],['毒霧','poison',2,'毒傷 +2'],['劇毒蓄勢','poison',3,'毒傷 +3']]},
 {route:'處決流',core:'execute',coreName:'背刺處決·暴擊斬殺',coreDesc:'對低血敵人暴擊大增，擊殺重置背刺冷卻',path:[['背刺精通','crit',3,'暴擊率 +3%'],['斬殺','critDmg',12,'暴擊傷害 +12%'],['處決者','crit',4,'專精：暴擊率 +4%'],['弱點洞悉','power',2,'攻擊 +2'],['處決蓄勢','critDmg',15,'暴擊傷害 +15%']]}]},
];
const nodes:TalentNode[]=[];const edges:[string,string][]=[];
const add=(n:TalentNode)=>{nodes.push(n);return n.id;};
const link=(a:string,b:string)=>{if(a!==b&&!edges.some(e=>(e[0]===a&&e[1]===b)||(e[0]===b&&e[1]===a)))edges.push([a,b]);};
add({id:'center',name:'初心者之心',desc:'所有流派的起點',x:0,y:0,cost:0,tier:'center',fx:{}});
const centerFx:[string,string,number][]=[['力量萌芽','power',1],['敏捷萌芽','haste',2],['體魄萌芽','vit',1],['智慧萌芽','skillDmg',3],['精準萌芽','crit',2],['幸運萌芽','critDmg',5]];
centerFx.forEach(([name,k,v],i)=>{const a=i*Math.PI/3-Math.PI/2;add({id:'c'+i,name,desc:name,x:Math.cos(a)*70,y:Math.sin(a)*70,cost:1,tier:'small',fx:{[k]:v}});link('center','c'+i);link('c'+i,'c'+((i+1)%6));});
const routeNodeIds:string[][][]=[];
JOBS.forEach((J,ji)=>{
 const base=ji*Math.PI/3-Math.PI/2;
 const startId='start-'+J.job;
 add({id:startId,name:J.name+'起始',desc:J.name+'流派起點（本職免費）',x:Math.cos(base)*125,y:Math.sin(base)*125,cost:0,tier:'start',job:J.job,fx:{}});
 link('c'+ji,startId);
 routeNodeIds[ji]=J.routes.map((R,ri)=>{
  const a=base+(ri-1)*0.34;const ids:string[]=[];let prev=startId;
  const radii=[195,265,345,425,495];
  R.path.forEach(([name,k,v,desc],i)=>{
   const id=`${J.job}-${ri}-${i}`;const mid=i===2;
   add({id,name,desc:`${R.route}：${desc}`,x:Math.cos(a)*radii[i],y:Math.sin(a)*radii[i],cost:mid?2:1,tier:mid?'mid':'small',job:J.job,route:R.route,fx:{[k]:v}});
   link(prev,id);prev=id;ids.push(id);
  });
  const coreId=`${J.job}-${ri}-core`;
  add({id:coreId,name:R.coreName,desc:`${R.route}核心：${R.coreDesc}`,x:Math.cos(a)*585,y:Math.sin(a)*585,cost:3,tier:'core',job:J.job,route:R.route,fx:{},core:R.core});
  link(prev,coreId);ids.push(coreId);return ids;
 });
 // 同職三路線橫向相連（每層）— 中途換流派
 for(let layer=0;layer<6;layer++){link(routeNodeIds[ji][0][layer],routeNodeIds[ji][1][layer]);link(routeNodeIds[ji][1][layer],routeNodeIds[ji][2][layer]);}
});
// 跨職橋（中點層＋核心層各一，較貴）＋外圈環路（相鄰職邊緣路線層層相連，抄近路）
for(let ji=0;ji<6;ji++){
 const nj=(ji+1)%6;const a=(ji+0.5)*Math.PI/3-Math.PI/2;
 const b1=`bridge-${ji}-mid`;add({id:b1,name:'跨職橋',desc:'跨到相鄰職業流派（全能力小加成）',x:Math.cos(a)*345,y:Math.sin(a)*345,cost:3,tier:'bridge',fx:{power:1,haste:2}});
 link(routeNodeIds[ji][2][2],b1);link(b1,routeNodeIds[nj][0][2]);
 const b2=`bridge-${ji}-core`;add({id:b2,name:'跨職天橋',desc:'核心層跨職（全能力加成）',x:Math.cos(a)*585,y:Math.sin(a)*585,cost:3,tier:'bridge',fx:{power:2,crit:2}});
 link(routeNodeIds[ji][2][5],b2);link(b2,routeNodeIds[nj][0][5]);
 for(const layer of[1,3,4])link(routeNodeIds[ji][2][layer],routeNodeIds[nj][0][layer]);
 link('start-'+JOBS[ji].job,'start-'+JOBS[nj].job);
}
export const TALENT_NODES:readonly TalentNode[]=nodes;
export const TALENT_EDGES:readonly [string,string][]=edges;
export const nodeById=(id:string)=>nodes.find(n=>n.id===id);
export const neighbors=(id:string)=>edges.flatMap(([a,b])=>a===id?[b]:b===id?[a]:[]);
export function talentWeb(p:Profile):TalentWeb{return p.talentWeb??{nodes:[]};}
export function spentPoints(p:Profile){return talentWeb(p).nodes.reduce((s,id)=>s+(nodeById(id)?.cost??0),0);}
// 天賦點另外給：里程碑累積，與素質點完全分開、計算方式不同。
export function talentPointSources(p:Profile){
 const clears=Object.keys(p.records?.clears??{}).filter(k=>(p.records!.clears![k]??0)>0).length;
 return [
  {name:'轉職',points:(p.job&&p.job!=='novice')?4:0},
  {name:'職業里程碑（Lv.10 起每 5 級 +2）',points:Math.floor(Math.max(0,p.character.level-9)/5)*2},
  {name:'技能等級每 5 級 +1',points:Math.floor(p.skill.level/5)},
  {name:'副本首通每種 +2',points:clears*2},
  {name:'大王擊殺每 5 次 +1（上限 10）',points:Math.min(10,Math.floor((p.records?.bossKills??0)/5))},
  {name:'成就每解鎖 3 個 +1',points:Math.floor(Object.keys(p.achievements?.unlocked??{}).length/3)},
  {name:'舊天賦退點',points:talentWeb(p).bonus??0},
 ];
}
export function totalTalentPoints(p:Profile){return talentPointSources(p).reduce((s,x)=>s+x.points,0);}
export function availableTalentPoints(p:Profile){return totalTalentPoints(p)-spentPoints(p);}
export function canAllocate(p:Profile,id:string):boolean{
 if(p.run)return false;const n=nodeById(id);if(!n)return false;
 const owned=new Set(talentWeb(p).nodes);if(owned.has(id))return false;
 if(availableTalentPoints(p)<n.cost)return false;
 if(id==='center')return true;
 if(n.tier==='start')return p.job===n.job||neighbors(id).some(x=>owned.has(x));
 return neighbors(id).some(x=>owned.has(x));
}
export function allocateTalent(p:Profile,id:string):Profile{
 if(!canAllocate(p,id))throw Error('無法點此天賦（需相鄰已點節點與足夠天賦點）');
 return {...p,talentWeb:{...talentWeb(p),nodes:[...talentWeb(p).nodes,id]}};
}
export function resetTalentWeb(p:Profile):Profile{
 if(p.run)throw Error('Town only');
 return {...p,talentWeb:{...talentWeb(p),nodes:[]}};
}
export function talentFx(p:Profile):Record<string,number>{
 const out:Record<string,number>={};
 for(const id of talentWeb(p).nodes){const n=nodeById(id);if(!n)continue;for(const[k,v]of Object.entries(n.fx))out[k]=(out[k]??0)+v;}
 return out;
}
export function talentCores(p:Profile):Set<string>{
 return new Set(talentWeb(p).nodes.map(id=>nodeById(id)?.core).filter((c):c is string=>!!c));
}
export function validateTalentWeb(p:Profile){
 const w=p.talentWeb;if(w===undefined)return;
 if(!w||!Array.isArray(w.nodes)||w.nodes.some(id=>typeof id!=='string'||!nodeById(id))||new Set(w.nodes).size!==w.nodes.length||(w.bonus!==undefined&&(!Number.isSafeInteger(w.bonus)||w.bonus<0)))throw Error('Invalid talent web');
}
// 舊四分支遷移：投入全額退成 bonus 點，ranks 清空（寵物等 growth 其餘保留）。
export function migrateTalentWeb(p:Profile):Profile{
 const ranks=p.growth?.ranks??{};const invested=Object.values(ranks).reduce((a,b)=>a+b,0);
 if(p.talentWeb||!invested)return p;
 return {...p,talentWeb:{nodes:[],bonus:invested},growth:p.growth?{...p.growth,ranks:{},points:0}:p.growth};
}

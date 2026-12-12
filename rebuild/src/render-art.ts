import {mounted,AnimationState,poseRig} from './rig';
import type {Layer} from './art';
import Phaser from 'phaser';
import {validate,ordered,frameAt,direction,selectClip,type Manifest,type Direction,type Action} from './art';
import hairAnchor from './hair-anchor.json';
export class ArtRenderer{
 private manifest:Manifest|null=null;private sprites:Phaser.GameObjects.Image[]=[];private facing:Direction='s';private last={x:400,y:300};private animation=new AnimationState();
 private shadow?:Phaser.GameObjects.Ellipse;private upright=0;setUpright(a:number){this.upright=a;}private walkDist=0;private faceVec={x:0,y:1};private hairOff={x:0,y:0};
 constructor(private scene:Phaser.Scene){}
 private loadedBodies=new Set<string>();private loadingBodies=new Set<string>();
 private queued=new Set<string>();private essentialTotal=0;private essentialDone=0;private manifestReady=false;private essentialPending=new Set<string>();
 /** 載入進度（0..1）：只計必要素材（當前地面＋南向 idle/walk），背景素材不擋玩家。 */
 progress=0;essentialReady=false;
 private queue(paths:string[],essential=false):Promise<void>{
  const todo=[...new Set(paths)].filter(p=>!this.scene.textures.exists(p)&&!this.queued.has(p));
  if(essential){this.essentialTotal+=todo.length;for(const p of todo)this.essentialPending.add(p);this.progress=this.essentialTotal?this.essentialDone/this.essentialTotal:1;
   const onFile=(key:string)=>{if(this.essentialPending.delete(key)){this.essentialDone++;this.progress=Math.min(1,this.essentialDone/Math.max(1,this.essentialTotal));}};
   this.scene.load.on('filecomplete',onFile);this.scene.load.once('complete',()=>this.scene.load.off('filecomplete',onFile));}
  if(!todo.length){if(essential)this.checkEssential();return Promise.resolve();}
  for(const p of todo)this.queued.add(p);
  return new Promise<void>(resolve=>{
   const done=()=>{for(const p of todo)this.queued.delete(p);if(essential){for(const p of todo)if(this.essentialPending.delete(p))this.essentialDone++;this.progress=this.essentialTotal?Math.min(1,this.essentialDone/this.essentialTotal):1;this.checkEssential();}resolve();};
   // Phaser loader 在載入中加入的檔案會併入同一批，complete 時整批都完成；
   // 因此重疊批次（init／副本圖／切換性別）不會提早誤報完成。
   this.scene.load.once('complete',done);
   this.scene.load.once('loaderror',()=>{/* 單檔失敗仍等 complete，fallback 畫面接手 */});
   for(const path of todo)this.scene.load.image(path,import.meta.env.BASE_URL+path);
   this.scene.load.start();
  });
 }
 private checkEssential(){if(this.manifestReady&&this.essentialDone>=this.essentialTotal){this.essentialReady=true;this.progress=1;}}
 private clipPaths(body:'male'|'female',dirs?:Direction[]):string[]{
  const paths=new Set<string>();
  for(const c of this.manifest?.clips??[])if(c.body===body&&(!dirs||dirs.includes(c.direction)))for(const f of c.frames)for(const v of ordered(f))paths.add(v.path);
  return [...paths];
 }
 /**
  * 分段載入：先載「看得見的必要素材」（恢復副本局＝該副本手繪地面＋南向
  * idle/walk＋怪物南向；主城＝主城地面＋南向），完成即標記 essentialReady，
  * 其餘方向／怪物／另一張地面背景續載，draw() 逐幀檢查貼圖、載好自動切換
  * 正式圖，不需要重繪觸發。舊版一次載 23MB 且無進度提示，玩家以為卡住。
  */
 async init(body:'male'|'female'='male',dungeonId:string|null=null){
  // 副本圖不等 manifest，先排入佇列（路徑固定），與 manifest 抓取平行。
  const earlyDungeon=dungeonId?this.dungeonGround(dungeonId,()=>{},true):null;
  try{const res=await fetch(import.meta.env.BASE_URL+'assets/manifest.json');if(!res.ok)throw Error('manifest unavailable');const m=await res.json() as Manifest;validate(m);this.manifest=m;this.manifestReady=true;
   const essential:string[]=[...this.clipPaths(body,['s'])];
   if(dungeonId){
    if(!earlyDungeon)essential.push(this.dungeonPath(dungeonId));
    for(const [k,p] of Object.entries(m.monsters??{}))if(k.endsWith('/s'))essential.push(p);
   }else if(m.effects?.['town-ground'])essential.push(m.effects['town-ground']);
   this.loadedBodies.add(body);
   await this.queue(essential,true);
   this.checkEssential();
   // 背景續載：其餘方向、怪物、主城圖（副本圖維持 lazy，進副本才載）。
   const background=[...this.clipPaths(body),...Object.values(m.hair??{}),
    ...Object.values(m.monsters??{}),
    ...Object.entries(m.effects??{}).filter(([k])=>!k.startsWith('dungeon-')&&k!=='town-map').map(([,p])=>p)]
    .filter(p=>/^assets\/[a-zA-Z0-9_/-]+\.(png|jpg)$/.test(p));
   void this.queue(background);
  }catch(e){console.warn('Art unavailable',e);this.essentialReady=true;this.progress=1;}
 }
 private ensureBody(body:'male'|'female'){
  if(!this.manifest||this.loadedBodies.has(body)||this.loadingBodies.has(body))return;
  this.loadingBodies.add(body);
  void this.queue(this.clipPaths(body,['s'])).then(()=>this.queue(this.clipPaths(body))).then(()=>{this.loadingBodies.delete(body);this.loadedBodies.add(body);});
 }
 hide(){for(const s of this.sprites)s.setVisible(false);this.shadow?.setVisible(false);}
 monsterPath(key:string):string|null{const p=this.manifest?.monsters?.[key];return p&&this.scene.textures.exists(p)?p:null;}
 townPath(key:string):string|null{const p=this.manifest?.effects?.[key];return p&&this.scene.textures.exists(p)?p:null;}
 private dungeonPath(id:string){return this.manifest?.effects?.['dungeon-'+id]??('assets/dungeons/'+id+'.jpg');}
 private dungeonLoading=new Set<string>();
 dungeonGround(id:string,onReady:()=>void,essential=false):string|null{
  const path=this.dungeonPath(id);
  if(this.scene.textures.exists(path))return path;
  if(!this.dungeonLoading.has(path)){this.dungeonLoading.add(path);
   void this.queue([path],essential).then(()=>{this.dungeonLoading.delete(path);onReady();});}
  return null;
 }
 /** 當前性別南向 idle 正式圖是否已可顯示（載入提示判定用）。 */
 characterReady(body:'male'|'female'):boolean{
  const clip=selectClip(this.manifest,body,'s','idle',false);if(!clip)return false;
  return Object.values(frameAt(clip,0)).every(f=>this.scene.textures.exists(f.path));
 }
 draw(x:number,y:number,body:'male'|'female',dt:number,override?:Action,gear:{slot:string;asset:string;layer?:string}[]=[],fixedFacing?:Direction,hairIndex=0,hairTint=0xffffff){this.ensureBody(body);let dx=x-this.last.x,dy=y-this.last.y;
  // 傳送（主城↔副本/復活）不是走路：位移過大直接重置，避免朝向亂跳與走路幀暴衝。
  if(Math.hypot(dx,dy)>60){dx=0;dy=0;}
  this.last={x,y};
  // 朝向平滑：移動向量指數平滑後才判定八方向，避免斜向邊界逐幀抖動換圖層。
  const rawDist=Math.hypot(dx,dy);
  if(rawDist>.4){const k=Math.min(1,rawDist/3);this.faceVec.x+=(dx/rawDist-this.faceVec.x)*k;this.faceVec.y+=(dy/rawDist-this.faceVec.y)*k;}
  this.facing=fixedFacing??direction(this.faceVec.x,this.faceVec.y,this.facing);
  const moving=rawDist>.1;const want=override??(moving?'walk':'idle');
  // 穩定顯示（畸形閃爍修復）：選到的 clip 貼圖還沒載好時，改用同性別已載好的
  // 正式 clip（同動作其他方向→南向 idle/walk→任一已載 clip），不要逐幀在正式圖
  // 與程式 chibi 之間交替。只有完全沒有任何正式貼圖時才回傳 false 用 chibi。
  const loaded=(c:typeof clip)=>!!c&&c.frames.every(f=>Object.values(f).every(v=>!v||this.scene.textures.exists(v.path)));
  let clip=selectClip(this.manifest,body,this.facing,want,moving);
  if(clip&&!loaded(clip)){
   const cands=(this.manifest?.clips??[]).filter(c=>c.body===body);
   clip=cands.find(c=>c.action===want&&loaded(c))
     ??cands.find(c=>c.direction==='s'&&c.action==='idle'&&loaded(c))
     ??cands.find(c=>c.direction==='s'&&loaded(c))
     ??cands.find(c=>loaded(c))??null;
  }
  this.hide();if(!clip)return false;const action=clip.action;const time=this.animation.update(action,dt);const fps=action==='attack'?9:action==='idle'?6:8;
  // 走路幀依實際移動距離推進（每 15px 一幀），與速度同步不滑步/不飄移
  const distNow=Math.hypot(dx,dy);if(action==='walk'||action==='run')this.walkDist+=distNow;
  // 步距 24px/幀：主城 210px/s 約 8.8fps、副本約 7.3fps，與腳步距離同步不滑步
  // （舊 15px/幀達 14fps，腿速過快像飄移）。裝備層/骨架姿勢共用同一幀序號，
  // 不再各自用 time*8 造成身體與衣服/武器錯幀重疊。
  const frameIdx=(action==='walk'||action==='run')
   ?Math.floor(this.walkDist/24)%clip.frames.length
   :Math.floor(Math.max(0,time)*fps)%clip.frames.length;
  const parts={...clip.frames[frameIdx]};
  for(const item of gear){const g=this.manifest?.gear?.find(g=>g.asset===item.asset&&g.body===body&&g.direction===clip.direction&&g.action===action&&g.layer===(item.layer??item.slot));if(g){const gf=g.frames[frameIdx%g.frames.length];if(this.scene.textures.exists(gf.path))parts[g.layer]=gf;}}
  const base=this.manifest?.rigs?.[body];const rig=base&&clip.poses?poseRig(base,clip.poses[frameIdx%clip.poses.length]):base;const frames=Object.entries(parts).map(([layer,f])=>rig?mounted(f,layer as Layer,rig):{...f,angle:f.angle??0}).sort((a,b)=>a.depth-b.depth);if(!frames.length||frames.some(f=>!this.scene.textures.exists(f.path)))return false;
 if(!this.shadow)this.shadow=this.scene.add.ellipse(0,0,32,10,0x1a2416,0.42);
 this.shadow.setPosition(x,y+1).setRotation(this.upright).setDepth(y*0.01-0.0015).setVisible(true); // 影子保持螢幕水平，旋轉相機不拉長變形
 // 不加程式起伏/傾斜/擠壓/殘影：走路幀本身已有重心變化，疊加會造成腳底浮動、
 // 雙重人影與圖層重疊感。只保留攻擊前衝位移。
 // 攻擊揮砍呈現（光頭攻擊圖未到）：朝面向方向前衝＋傾身，弧光特效在 main 同步；
 // 不得用舊有髮攻擊幀。前衝曲線先蓄後衝再收。
 let atkX=0,atkY=0,lean=0;
 if(action==='attack'){const t=Math.min(1,time/.75);const curve=Math.sin(t*Math.PI);
  const fv={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0],ne:[.7,-.7],nw:[-.7,-.7],se:[.7,.7],sw:[-.7,.7]}[this.facing]??[0,1];
  atkX=curve*9*fv[0];atkY=curve*9*fv[1];lean=curve*.14*(fv[0]!==0?Math.sign(fv[0]):.6);}
 // 正式髮型圖層（GPT）：與身體同畫布同錨點疊加，依方向取圖；未到貨款式不疊。
 const hairPath=this.manifest?.hair?.[body+'/'+hairIndex+'/'+clip.direction];
 if(hairPath&&!this.scene.textures.exists(hairPath))void this.queue([hairPath]);
 const anchorRaw=(hairAnchor as unknown as Record<string,[number,number][]>)[body+'/'+clip.direction+'/'+action]?.[frameIdx]??[0,0];
 const hk=1-Math.exp(-dt*24);this.hairOff.x+=(anchorRaw[0]-this.hairOff.x)*hk;this.hairOff.y+=(anchorRaw[1]-this.hairOff.y)*hk;const anchor=[this.hairOff.x,this.hairOff.y]; // 錨點平滑，幀間不跳
 const allFrames=hairPath&&this.scene.textures.exists(hairPath)
  ?[...frames,{path:hairPath,x:anchor[0],y:33+anchor[1],depth:9,angle:0,scale:.4,tint:hairTint}]:frames;
 allFrames.forEach((f,i)=>{const s=this.sprites[i]??(this.sprites[i]=this.scene.add.image(0,0,f.path));
  const sc=(f.scale??1)*0.66; // 比例標準：角色高=1單位=主城世界36px（內容136px*0.4*0.66），與門1.3/屋簷2.2單位一致
  // 腳底錨點：origin 對齊校正基線（192x288 畫布腳底 y=227），sprite 位置即
  // 世界腳底座標、與影子同點。舊版 origin=(.5,1)+位置 y+33，腳底偏離影子
  // 約15px，相機旋轉180度時偏移反向，角色與影子分離看起來浮空。
  const px=x+atkX+((f as {x?:number}).x??0)*sc,py=y+atkY+(((f as {y?:number}).y??33)-33)*sc;
  // 圖層深度只用微間距（0.0001）：身體/衣服/武器永遠同組排序，不會被 1px 外的
  // 物件/NPC/怪物深度插進圖層之間造成穿插重疊（舊 i*0.01 等於 1px/層）。
  s.setTexture(f.path).setOrigin(.5,227/288).setScale(sc,sc).setFlipX(false)
   .setPosition(px,py).setRotation(f.angle+this.upright+lean).setDepth(y*0.01+i*0.0001).setAlpha(1).setTint((f as {tint?:number}).tint??0xffffff).setVisible(true);});return true;}
}

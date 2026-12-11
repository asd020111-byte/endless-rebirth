import {mounted,AnimationState,poseRig} from './rig';
import {headAnchorFromBottom} from './appearance-overlay';import type {Layer} from './art';
import Phaser from 'phaser';
import {validate,ordered,frameAt,direction,selectClip,type Manifest,type Direction,type Action} from './art';
export class ArtRenderer{
 private manifest:Manifest|null=null;private sprites:Phaser.GameObjects.Image[]=[];private facing:Direction='s';private last={x:400,y:300};private animation=new AnimationState();
 private shadow?:Phaser.GameObjects.Ellipse;private smooth={tilt:0,phase:0,clock:0};private upright=0;setUpright(a:number){this.upright=a;}private walkDist=0;private ghosts:Phaser.GameObjects.Image[]=[];private lastFrameKey='';private ghostT=1;private prevDraw:{path:string;x:number;y:number;sc:number;sy:number;rot:number;depth:number}[]=[];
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
   const background=[...this.clipPaths(body),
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
 private head:{x:number;y:number;headW:number;direction:Direction}|null=null;
 /** 上一幀實際繪製的頭部錨點（外觀圖層對位用，含動作縮放/起伏/擠壓）。 */
 headAnchor(){return this.head;}
 hide(){this.head=null;for(const s of this.sprites)s.setVisible(false);for(const s of this.ghosts)s.setVisible(false);this.shadow?.setVisible(false);}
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
 draw(x:number,y:number,body:'male'|'female',dt:number,override?:Action,gear:{slot:string;asset:string;layer?:string}[]=[],fixedFacing?:Direction){this.ensureBody(body);const dx=x-this.last.x,dy=y-this.last.y;this.last={x,y};this.facing=fixedFacing??direction(dx,dy,this.facing);const moving=Math.hypot(dx,dy)>.1;const want=override??(moving?'walk':'idle');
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
  const parts=(action==='walk'||action==='run')
   ?{...clip.frames[Math.floor(this.walkDist/15)%clip.frames.length]}
   :{...frameAt(clip,time,fps)};for(const item of gear){const g=this.manifest?.gear?.find(g=>g.asset===item.asset&&g.body===body&&g.direction===clip.direction&&g.action===action&&g.layer===(item.layer??item.slot));if(g&&this.scene.textures.exists(g.frames[Math.floor(time*8)%g.frames.length].path))parts[g.layer]=g.frames[Math.floor(time*8)%g.frames.length];}const base=this.manifest?.rigs?.[body];const rig=base&&clip.poses?poseRig(base,clip.poses[Math.floor(time*8)%clip.poses.length]):base;const frames=Object.entries(parts).map(([layer,f])=>rig?mounted(f,layer as Layer,rig):{...f,angle:f.angle??0}).sort((a,b)=>a.depth-b.depth);if(!frames.length||frames.some(f=>!this.scene.textures.exists(f.path)))return false;
 if(!this.shadow)this.shadow=this.scene.add.ellipse(0,0,32,10,0x1a2416,0.42);
 this.shadow.setPosition(x,y+2).setDepth(y*0.01-0.02).setVisible(true);
 // 滑順動畫補間：走路相位依實際位移推進（不滑步）、身體起伏/擠壓、速度傾斜
 // 平滑趨近、待機呼吸、攻擊 anticipation/follow-through 曲線。幀圖之間靠
 // 連續微動銜接，像 GIF 連動而非靜態圖跳格。
 const dist=Math.hypot(dx,dy);this.smooth.clock+=dt;
 if(moving)this.smooth.phase+=dist/26*Math.PI;
 const targetTilt=0; // 不傾斜，避免人物建模崩壞感
 this.smooth.tilt+=(targetTilt-this.smooth.tilt)*Math.min(1,dt*10);
 const bobY=moving?-Math.abs(Math.sin(this.smooth.phase))*1.1:Math.sin(this.smooth.clock*2.2)*.35;
 const squash=1; // 不擠壓變形，角色比例保持完整
 let atkX=0,atkScale=1;
 if(action==='attack'){const t=Math.min(1,time/.75);
  atkX=Math.sin(t*Math.PI)*7*(this.facing.includes('w')?-1:this.facing.includes('e')?1:0);
  atkScale=1+(t<.25?-.04*t*4:t<.55?.05:0);}
 // 幀間交叉淡化：換幀時上一幀以殘影淡出 130ms，消除圖片切換跳格感。
 const frameKey=frames.map(f=>f.path).join('|');
 if(frameKey!==this.lastFrameKey&&this.prevDraw.length){this.ghostT=0;
  this.prevDraw.forEach((d,i)=>{const gh=this.ghosts[i]??(this.ghosts[i]=this.scene.add.image(0,0,d.path));
   gh.setTexture(d.path).setOrigin(.5,1).setScale(d.sc,d.sy).setPosition(d.x,d.y)
    .setRotation(d.rot).setDepth(d.depth-.001).setAlpha(.5).setVisible(true);});
  for(let i=this.prevDraw.length;i<this.ghosts.length;i++)this.ghosts[i].setVisible(false);
 }
 this.lastFrameKey=frameKey;this.ghostT=Math.min(1,this.ghostT+dt/.13);
 const ghostAlpha=0; // 不用殘影交叉淡化，避免雙重人影崩壞
 for(const gh of this.ghosts)if(gh.visible){gh.setAlpha(ghostAlpha);if(ghostAlpha<=.01)gh.setVisible(false);}
 this.prevDraw=[];
 frames.forEach((f,i)=>{const s=this.sprites[i]??(this.sprites[i]=this.scene.add.image(0,0,f.path));
  const sc=(f.scale??1)*atkScale*1.3; // 角色實際只佔畫布約半高，放大至與 NPC/怪物一致的可讀比例
  // 頭髮/衣物微動：上層圖層加相位差的輕微擺動，與身體起伏錯開。
  const sway=0;
  const px=x+f.x+atkX,py=y+f.y+bobY;
  s.setTexture(f.path).setOrigin(.5,1).setScale(sc,sc*squash)
   .setPosition(px,py).setRotation(f.angle+this.smooth.tilt+sway+this.upright).setDepth(y*0.01+ i*.01).setAlpha(1).setTint(0xffffff).setVisible(true);
  this.prevDraw.push({path:f.path,x:px,y:py,sc,sy:sc*squash,rot:f.angle+this.smooth.tilt+sway,depth:y*0.01+i*.01});
  if(i===0){const src=this.scene.textures.get(f.path).getSourceImage() as {height?:number};const ha=headAnchorFromBottom(py,sc,squash,src.height??288);this.head={x:px,y:py+ha.dy,headW:ha.headW,direction:clip.direction};}});return true;}
}

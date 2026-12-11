import {mounted,AnimationState,poseRig} from './rig';import type {Layer} from './art';
import Phaser from 'phaser';
import {validate,ordered,frameAt,direction,selectClip,type Manifest,type Direction,type Action} from './art';
export class ArtRenderer{
 private manifest:Manifest|null=null;private sprites:Phaser.GameObjects.Image[]=[];private facing:Direction='s';private last={x:400,y:300};private animation=new AnimationState();
 // R1：正式美術路徑的玩家腳影（半透明橢圓，沿用程式剪影 drawChibi 的做法）。
 private shadow?:Phaser.GameObjects.Ellipse;
 constructor(private scene:Phaser.Scene){}
 private loadedBodies=new Set<string>();private loadingBodies=new Set<string>();
 async init(body:'male'|'female'='male'){try{const res=await fetch(import.meta.env.BASE_URL+'assets/manifest.json');if(!res.ok)throw Error('manifest unavailable');const m=await res.json() as Manifest;validate(m);this.manifest=m;
  // R2 載入優化：只預載當前性別角色圖（原男+女 576 張全載，主城/戰鬥載入卡頓來源之一），
  // 另一性別切換角色時才 lazy load（ensureBody）。
  const paths=new Set<string>();
  for(const c of m.clips)if(c.body===body)for(const f of c.frames)for(const v of ordered(f))paths.add(v.path);
  for(const path of [...Object.values(m.monsters??{}),...Object.values(m.effects??{})])if(/^assets\/[a-zA-Z0-9_/-]+\.png$/.test(path)&&!ArtRenderer.isDungeonGround(path))paths.add(path);
  this.loadedBodies.add(body);
  if(paths.size){await new Promise<void>(resolve=>{this.scene.load.once('complete',()=>resolve());for(const path of paths)if(!this.scene.textures.exists(path))this.scene.load.image(path,import.meta.env.BASE_URL+path);this.scene.load.start();});}
 }catch(e){console.warn('Art unavailable',e);}}
 private ensureBody(body:'male'|'female'){
  if(!this.manifest||this.loadedBodies.has(body)||this.loadingBodies.has(body))return;
  this.loadingBodies.add(body);const paths=new Set<string>();
  for(const c of this.manifest.clips)if(c.body===body)for(const f of c.frames)for(const v of ordered(f))paths.add(v.path);
  this.scene.load.once('complete',()=>{this.loadingBodies.delete(body);this.loadedBodies.add(body);});
  for(const path of paths)if(!this.scene.textures.exists(path))this.scene.load.image(path,import.meta.env.BASE_URL+path);
  this.scene.load.start();
 }
 hide(){for(const s of this.sprites)s.setVisible(false);this.shadow?.setVisible(false);}
 // 怪物正式美術：manifest.monsters 的 key（如 slime/s），已載入貼圖時回傳路徑，否則 null。
 monsterPath(key:string):string|null{const p=this.manifest?.monsters?.[key];return p&&this.scene.textures.exists(p)?p:null;}
 // 主城手繪地圖：manifest.effects 的 town-ground／town-map，已載入貼圖時回傳路徑，否則 null（呼叫端 fallback 既有畫面）。
 townPath(key:string):string|null{const p=this.manifest?.effects?.[key];return p&&this.scene.textures.exists(p)?p:null;}
 // R2：副本手繪地面不預載（5 張大圖會拖慢主城），進副本才 lazy load 當前一張。
 private dungeonLoading=new Set<string>();
 dungeonGround(id:string,onReady:()=>void):string|null{
  const key='dungeon-'+id;const path=this.manifest?.effects?.[key]??('assets/dungeons/'+id+'.png');
  if(this.scene.textures.exists(path))return path;
  if(!this.dungeonLoading.has(path)){this.dungeonLoading.add(path);
   this.scene.load.once('complete',()=>{this.dungeonLoading.delete(path);onReady();});
   this.scene.load.image(path,import.meta.env.BASE_URL+path);this.scene.load.start();}
  return null;
 }
 // init 只預載主城地面，副本地面排除（lazy load，見 dungeonGround）。
 private static isDungeonGround(path:string){return path.startsWith('assets/dungeons/');}
 draw(x:number,y:number,body:'male'|'female',dt:number,override?:Action,gear:{slot:string;asset:string;layer?:string}[]=[],fixedFacing?:Direction){this.ensureBody(body);const dx=x-this.last.x,dy=y-this.last.y;this.last={x,y};this.facing=fixedFacing??direction(dx,dy,this.facing);const moving=Math.hypot(dx,dy)>.1;const want=override??(moving?'walk':'idle');const clip=selectClip(this.manifest,body,this.facing,want,moving);this.hide();if(!clip)return false;const action=clip.action;const time=this.animation.update(action,dt);const parts={...frameAt(clip,time)};for(const item of gear){const g=this.manifest?.gear?.find(g=>g.asset===item.asset&&g.body===body&&g.direction===this.facing&&g.action===action&&g.layer===(item.layer??item.slot));if(g)parts[g.layer]=g.frames[Math.floor(time*8)%g.frames.length];}const base=this.manifest?.rigs?.[body];const rig=base&&clip.poses?poseRig(base,clip.poses[Math.floor(time*8)%clip.poses.length]):base;const frames=Object.entries(parts).map(([layer,f])=>rig?mounted(f,layer as Layer,rig):{...f,angle:f.angle??0}).sort((a,b)=>a.depth-b.depth);if(!frames.length||frames.some(f=>!this.scene.textures.exists(f.path)))return false;
 // R1：腳影跟著角色走（腳底正下方，略低於腳底深度）；深度改為腳底 Y 排序，
 // 取代寫死的 setDepth(1)，走到房子／樹後方時前景層才能遮住角色。
 if(!this.shadow)this.shadow=this.scene.add.ellipse(0,0,22,7,0x000000,0.3);
 this.shadow.setPosition(x,y+2).setDepth(y*0.01-0.02).setVisible(true);
 frames.forEach((f,i)=>{const s=this.sprites[i]??(this.sprites[i]=this.scene.add.image(0,0,f.path));s.setTexture(f.path).setOrigin(.5,1).setScale(f.scale??1).setPosition(x+f.x,y+f.y).setRotation(f.angle).setDepth(y*0.01+ i*.01).setVisible(true);});return true;}
}

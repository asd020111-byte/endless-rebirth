import {mounted,AnimationState,poseRig} from './rig';import type {Layer} from './art';
import Phaser from 'phaser';
import {validate,ordered,frameAt,direction,selectClip,type Manifest,type Direction,type Action} from './art';
export class ArtRenderer{
 private manifest:Manifest|null=null;private sprites:Phaser.GameObjects.Image[]=[];private facing:Direction='s';private last={x:400,y:300};private animation=new AnimationState();
 // R1：正式美術路徑的玩家腳影（半透明橢圓，沿用程式剪影 drawChibi 的做法）。
 private shadow?:Phaser.GameObjects.Ellipse;
 constructor(private scene:Phaser.Scene){}
 async init(){try{const res=await fetch(import.meta.env.BASE_URL+'assets/manifest.json');if(!res.ok)throw Error('manifest unavailable');const m=await res.json() as Manifest;validate(m);const paths=new Set<string>();for(const c of m.clips)for(const f of c.frames)for(const v of ordered(f))paths.add(v.path);for(const g of m.gear??[])for(const f of g.frames)paths.add(f.path);for(const path of [...Object.values(m.monsters??{}),...Object.values(m.effects??{})])if(/^assets\/[a-zA-Z0-9_/-]+\.png$/.test(path))paths.add(path);if(paths.size){await new Promise<void>(resolve=>{this.scene.load.once('complete',()=>resolve());for(const path of paths)this.scene.load.image(path,import.meta.env.BASE_URL+path);this.scene.load.start();});}this.manifest=m;}catch(e){console.warn('Art unavailable',e);}}
 hide(){for(const s of this.sprites)s.setVisible(false);this.shadow?.setVisible(false);}
 // 怪物正式美術：manifest.monsters 的 key（如 slime/s），已載入貼圖時回傳路徑，否則 null。
 monsterPath(key:string):string|null{const p=this.manifest?.monsters?.[key];return p&&this.scene.textures.exists(p)?p:null;}
 // 主城手繪地圖：manifest.effects 的 town-ground／town-map，已載入貼圖時回傳路徑，否則 null（呼叫端 fallback 既有畫面）。
 townPath(key:string):string|null{const p=this.manifest?.effects?.[key];return p&&this.scene.textures.exists(p)?p:null;}
 draw(x:number,y:number,body:'male'|'female',dt:number,override?:Action,gear:{slot:string;asset:string;layer?:string}[]=[],fixedFacing?:Direction){const dx=x-this.last.x,dy=y-this.last.y;this.last={x,y};this.facing=fixedFacing??direction(dx,dy,this.facing);const moving=Math.hypot(dx,dy)>.1;const want=override??(moving?'walk':'idle');const clip=selectClip(this.manifest,body,this.facing,want,moving);this.hide();if(!clip)return false;const action=clip.action;const time=this.animation.update(action,dt);const parts={...frameAt(clip,time)};for(const item of gear){const g=this.manifest?.gear?.find(g=>g.asset===item.asset&&g.body===body&&g.direction===this.facing&&g.action===action&&g.layer===(item.layer??item.slot));if(g)parts[g.layer]=g.frames[Math.floor(time*8)%g.frames.length];}const base=this.manifest?.rigs?.[body];const rig=base&&clip.poses?poseRig(base,clip.poses[Math.floor(time*8)%clip.poses.length]):base;const frames=Object.entries(parts).map(([layer,f])=>rig?mounted(f,layer as Layer,rig):{...f,angle:f.angle??0}).sort((a,b)=>a.depth-b.depth);if(!frames.length||frames.some(f=>!this.scene.textures.exists(f.path)))return false;
 // R1：腳影跟著角色走（腳底正下方，略低於腳底深度）；深度改為腳底 Y 排序，
 // 取代寫死的 setDepth(1)，走到房子／樹後方時前景層才能遮住角色。
 if(!this.shadow)this.shadow=this.scene.add.ellipse(0,0,22,7,0x000000,0.3);
 this.shadow.setPosition(x,y+2).setDepth(y*0.01-0.02).setVisible(true);
 frames.forEach((f,i)=>{const s=this.sprites[i]??(this.sprites[i]=this.scene.add.image(0,0,f.path));s.setTexture(f.path).setOrigin(.5,1).setScale(f.scale??1).setPosition(x+f.x,y+f.y).setRotation(f.angle).setDepth(y*0.01+ i*.01).setVisible(true);});return true;}
}

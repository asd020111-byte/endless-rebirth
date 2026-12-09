import Phaser from 'phaser';
import {enter,pause,resume,finish} from './domain';
import {freshBattle,step} from './combat';
import {load,persist,settleSaved,type Snapshot} from './persistence';
class Arena extends Phaser.Scene {
 private state!:Snapshot;private art!:Phaser.GameObjects.Graphics;private hud!:Phaser.GameObjects.Text;private keys!:Record<string,Phaser.Input.Keyboard.Key>;private joy={x:0,y:0};private origin:{x:number;y:number}|null=null;private auto=true;private speed=1;private elapsed=0;private blocked=false;
 create(){
 this.art=this.add.graphics();this.hud=this.add.text(12,12,'',{fontSize:'15px',color:'#fff'}).setDepth(2);
 try{this.state=load(localStorage);}catch{this.blocked=true;this.hud.setText('存檔讀取失敗，原始資料保留');return;}
 this.keys=this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string,Phaser.Input.Keyboard.Key>;
 const button=(x:number,label:string,fn:()=>void)=>this.add.text(x,560,label,{fontSize:'17px',backgroundColor:'#344052',padding:{x:8,y:8}}).setDepth(3).setInteractive().on('pointerdown',()=>{if(!this.blocked)try{fn();this.save();}catch(e){this.hud.setText(String(e));}});
 button(8,'進入',()=>{this.state={...this.state,profile:enter(this.state.profile,crypto.randomUUID()),battle:freshBattle()};});
 button(90,'暫停/續玩',()=>{const p=this.state.profile;this.state.profile=p.run?.phase==='paused'?resume(p):pause(p);});
 button(230,'自動切換',()=>{this.auto=!this.auto;});
 button(355,'X1/X2',()=>{this.speed=3-this.speed;});
 button(455,'退出',()=>{this.state.profile=finish(this.state.profile,'exit');});
 button(540,'結算',()=>{this.save();if(!this.blocked)this.state=settleSaved(localStorage);});
 this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{if(p.y<540&&p.y>90)this.origin={x:p.x,y:p.y};});
 this.input.on('pointermove',(p:Phaser.Input.Pointer)=>{if(this.origin&&p.isDown)this.joy={x:(p.x-this.origin.x)/45,y:(p.y-this.origin.y)/45};});
 this.input.on('pointerup',()=>{this.origin=null;this.joy={x:0,y:0};});
 this.game.events.on(Phaser.Core.Events.BLUR,()=>{if(this.state.profile.run?.phase==='active'){this.state.profile=pause(this.state.profile);this.save();}});
 }
 private save(){try{persist(localStorage,this.state);}catch{this.blocked=true;this.hud.setText('存檔寫入失敗，已停止戰鬥');}}
 update(_t:number,delta:number){if(this.blocked||!this.state)return;const k=this.keys;const input={x:this.joy.x+Number(k.D.isDown||k.RIGHT.isDown)-Number(k.A.isDown||k.LEFT.isDown),y:this.joy.y+Number(k.S.isDown||k.DOWN.isDown)-Number(k.W.isDown||k.UP.isDown)};
 for(let i=0;i<this.speed;i++){const n=step(this.state.profile,this.state.battle,delta/1000,input,this.auto);this.state={...this.state,...n};}
 const b=this.state.battle,p=this.state.profile,r=p.run;this.art.clear();if(r){this.art.fillStyle(0x91c9ef).fillCircle(b.player.x,b.player.y,12);for(const e of b.enemies)this.art.fillStyle(0xd87c72).fillCircle(e.x,e.y,10);for(const d of b.drops)this.art.fillStyle(0xe8cb65).fillCircle(d.x,d.y,5);}
 if(this.origin){this.art.lineStyle(2,0xffffff,.5).strokeCircle(this.origin.x,this.origin.y,45);this.art.fillStyle(0xffffff,.5).fillCircle(this.origin.x+Math.max(-1,Math.min(1,this.joy.x))*30,this.origin.y+Math.max(-1,Math.min(1,this.joy.y))*30,12);}
 this.hud.setText(['星界冒險錄 Alpha 3｜測試圖形','角色 '+p.character.level+' 技能 '+p.skill.level+' 永久金幣 '+p.gold,r?'副本 '+r.progress.level+' HP '+r.hp+'/'+r.maxHp+' 金幣 '+r.gold+' 擊殺 '+b.kills+' '+r.phase:'主城｜點擊進入', '自動 '+(this.auto?'ON':'OFF')+' X'+this.speed]);
 this.elapsed+=delta;if(this.elapsed>=1000){this.elapsed=0;this.save();}
 }
}
new Phaser.Game({type:Phaser.AUTO,parent:'game',backgroundColor:'#182721',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH,width:800,height:600},scene:[Arena]});

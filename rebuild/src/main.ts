import Phaser from 'phaser';
import {previewMigration} from './save';
class Boot extends Phaser.Scene {
 create(){
 const title=this.add.text(16,20,'星界冒險錄 V1.0 Alpha',{fontSize:'22px',color:'#e8d7aa'});
 let status='未發現舊存檔';
 try {const s=previewMigration(localStorage);if(s)status='舊存檔預覽：Lv.'+s.character.level+' / 金幣 '+s.gold;}catch{status='舊存檔無法解析，原始資料未修改';}
 this.add.text(16,65,status,{fontSize:'14px',color:'#ffffff'});
 this.add.text(16,100,'核心引擎測試畫面｜尚未整合戰鬥與正式美術',{fontSize:'12px'});
 }
}
new Phaser.Game({type:Phaser.AUTO,parent:'game',backgroundColor:'#182721',scale:{mode:Phaser.Scale.RESIZE,width:window.innerWidth,height:window.innerHeight},scene:[Boot]});

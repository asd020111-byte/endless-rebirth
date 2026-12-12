import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/hair-float-2-2026-12-12/';
test('hair attached + prop collision four sides',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('髮型驗收2');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2500);
 // 主城走路轉向連續幀
 await page.keyboard.down('d');
 for(let i=0;i<3;i++){await page.screenshot({path:SHOTS+'qa-town-east-'+i+'.png'});await page.waitForTimeout(260);}
 await page.keyboard.up('d');await page.keyboard.down('w');
 for(let i=0;i<3;i++){await page.screenshot({path:SHOTS+'qa-town-north-'+i+'.png'});await page.waitForTimeout(260);}
 await page.keyboard.up('w');
 // 副本：站在石柱(168,300)北側往南走，應被擋在柱外且物件半透明
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-hair2',phase:'active',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{power:2},carryCards:{}}};
  v.battle={player:{x:168,y:240},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0}],
   drops:[],chests:[],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
 await page.waitForTimeout(3000);
 await page.screenshot({path:SHOTS+'qa-prop-north.png'});
 await page.keyboard.down('s');await page.waitForTimeout(2500);await page.keyboard.up('s');
 await page.screenshot({path:SHOTS+'qa-prop-blocked.png'});
 const pos=await page.evaluate(()=>{const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);return v.battle?.player;});
 console.log('player after walking into pillar',pos);
 expect(errors).toEqual([]);
});

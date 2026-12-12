import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/choice-pause-2026-12-12/';
test('skill choice pauses game, cards stable, queue sequential',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(8000);
 const name=page.getByPlaceholder('冒險者');
 if(await name.isVisible().catch(()=>false)){await name.fill('三選一驗收');await page.getByRole('button',{name:'建立角色'}).click();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2000);
 // 副本 Lv.4、chosen 0 => 連續 3 次三選一排隊；關閉自動選技能，等待玩家
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),assist:{...(v.profile.assist??{}),autoSkill:false,autoChest:false,autoMove:false,dodgeBoss:false,lowHpDodge:false,pickup:false,openChests:false,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:4,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},run:{id:'e2e-choice',phase:'active',progress:{level:4,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,skills:{},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[{x:520,y:300,hp:9999,maxHp:9999,type:0,cd:0},{x:280,y:430,hp:9999,maxHp:9999,type:2,cd:0}],drops:[],chests:[],time:65,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.choices-overlay')).toBeVisible({timeout:30000});
 await page.waitForTimeout(1500);
 const cards=page.locator('.choices button.choice-card');
 await expect(cards).toHaveCount(3);
 const snap=async()=>({timer:await page.locator('.battle-timer').textContent(),labels:await cards.allTextContents(),boxes:await cards.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)];}))});
 const a=await snap();
 await page.screenshot({path:SHOTS+'qa-choice-open.png'});
 await page.waitForTimeout(3000);
 const b=await snap();
 await page.screenshot({path:SHOTS+'qa-choice-paused-3s.png'});
 console.log('paused check',JSON.stringify({a,b}));
 expect(b.timer).toBe(a.timer); // 計時凍結
 expect(b.labels).toEqual(a.labels); // 卡片不重抽亂飄
 expect(b.boxes).toEqual(a.boxes); // 位置固定
 // 連續選 3 次排隊依序彈出
 for(let i=0;i<3;i++){await cards.first().click();await page.waitForTimeout(800);}
 await expect(page.locator('.choices-overlay')).toBeHidden({timeout:10000});
 const t1=await page.locator('.dps-toggle').textContent();
 await page.waitForTimeout(8000);
 const t2=await page.locator('.dps-toggle').textContent();
 await page.screenshot({path:SHOTS+'qa-choice-resumed.png'});
 console.log('resume timer',t1,t2);
 expect(t2).not.toBe(t1); // 選完恢復計時
 expect(errors).toEqual([]);
});

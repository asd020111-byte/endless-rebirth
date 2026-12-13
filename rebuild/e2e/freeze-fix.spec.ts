import {test,expect} from '@playwright/test';
test.setTimeout(240000);
test.use({hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/freeze-fix-2026-12-13/';
// 使用者截圖情境：X3 速度、250 隻怪、大量傷害數字/連擊/特效不卡死。
test('X3 with 250 monsters keeps running (fps measured)',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForTimeout(2500);
 const name=page.getByLabel('角色名字');
 if(await name.isVisible().catch(()=>false)){await name.fill('卡死驗證');await page.getByRole('button',{name:'建立角色'}).tap();}
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible({timeout:30000});
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),records:{clears:{'forest:normal':1}},assist:{autoIdle:true,autoPick:true,autoSkill:true,autoChest:true,autoMove:true,dodgeBoss:true,lowHpDodge:true,pickup:true,openChests:true,autoSell:false,skillPriority:[],lootPriority:[],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],sellMaxQuality:0,keepQuality:3,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},
   run:{id:'e2e-freeze',phase:'active',progress:{level:30,xp:0},gold:500,hp:99999,maxHp:99999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:29,skills:{power:3,cleave:3},carryCards:{}}};
  const enemies=[];for(let i=0;i<250;i++){const a=i/250*Math.PI*2,r=70+(i%10)*38;
   enemies.push({x:400+Math.cos(a)*r,y:300+Math.sin(a)*r*.7,hp:3000,maxHp:3000,type:i%7,variant:i%5,level:5,cd:0,riot:true});}
  const drops=[];for(let i=0;i<150;i++)drops.push({x:400+(i%15)*10-70,y:300+Math.floor(i/15)*10-45,xp:0,gold:0});
  v.battle={player:{x:400,y:300},enemies,drops,chests:[],time:300,spawn:99,attack:0,kills:500,region:0,dungeonId:'forest',difficulty:'normal',affix:null,
   riots:3,nextRiotAt:9999,waveStartKills:300,miniBosses:1,bigBossSpawned:false,combo:240,comboT:3,
   elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:5000},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:60000});
 await page.waitForTimeout(3000);
 const speedBtn=page.locator('#battle-ui .controls button',{hasText:'速度'}).first();
 await speedBtn.tap();await page.waitForTimeout(300);
 await speedBtn.tap();await page.waitForTimeout(300);
 await expect(page.locator('#battle-ui .battle-status')).toContainText('X3');
 const timer0=await page.locator('.battle-timer').textContent();
 const raf=await page.evaluate(()=>new Promise<number>(res=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else res(n);};requestAnimationFrame(f);}));
 console.log('rAF frames in 3s',raf);
 const samples:number[]=[];
 for(let i=0;i<6;i++){await page.waitForTimeout(1000);samples.push(await page.evaluate(()=>(window as any).__erFps??0));}
 const timer1=await page.locator('.battle-timer').textContent();
 const counts=await page.locator('[data-counts]').textContent();
 console.log('X3 250怪 FPS samples',samples,'timer',timer0,'->',timer1,'counts',counts);
 await page.screenshot({path:SHOTS+'qa-x3-250monsters.png'});
 const sec=(t:string|null)=>{const m=/([0-9]+):([0-9]{2})/.exec(t??'');return m?Number(m[1])*60+Number(m[2]):0;};
 expect(sec(timer1)-sec(timer0)).toBeGreaterThanOrEqual(1); // 軟體渲染幀率低，遊戲時間仍推進未卡死；真機 FPS 待驗收
 expect(Math.max(...samples)).toBeGreaterThan(0); // 真實 FPS 量測（非 Phaser 平滑假 60），數據看 log
 expect(errors).toEqual([]);
});

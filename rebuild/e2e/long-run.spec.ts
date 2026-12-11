import {test,expect,type Page} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/long-run-acceptance-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};
async function seed(page:Page,run:Record<string,unknown>,battle:Record<string,unknown>){
 await page.evaluate(({run,battle})=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,run,character:{level:30,xp:0},lastSeen:Date.now()};
  v.battle={player:{x:400,y:300},enemies:[],drops:[],chests:[],time:0,spawn:10,attack:0,kills:0,
   loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}},...battle};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 },{run,battle});
}
const RUN={id:'e2e-long',phase:'active',progress:{level:20,xp:0},gold:50,hp:500,maxHp:500,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:19,carryMaterials:{},carryGold:0,carryCards:{'m0-normal':2,'boss-big':1}};

test('long-run seeded: fps with full screen monsters, big boss, settlement with cards',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await page.getByPlaceholder('冒險者').fill('長跑員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 // 滿屏怪物（種子 60 隻）量測 FPS（headless 軟體渲染，非真手機）
 const enemies=Array.from({length:60},(_,i)=>({x:80+(i%10)*70,y:140+Math.floor(i/10)*60,hp:5000,maxHp:5000,type:i%5,cd:0}));
 await seed(page,{...RUN,id:'e2e-long-fps'},{region:0,dungeonId:'forest',time:400,miniBosses:2,enemies,
  elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await page.waitForTimeout(4000);
 const fps=await page.evaluate(()=>new Promise<number>(resolve=>{
  let frames=0;const t0=performance.now();
  const loop=()=>{frames++;if(performance.now()-t0<3000)requestAnimationFrame(loop);else resolve(frames/3);};
  requestAnimationFrame(loop);
 }));
 console.log('FPS_FULL_SCREEN_HEADLESS='+fps.toFixed(1));
 expect(fps).toBeGreaterThan(5);
 await page.screenshot({path:SHOTS+'full-screen-monsters.png'});
 // 大王出現（種子時間 899.9）
 await seed(page,{...RUN,id:'e2e-long-big'},{region:0,dungeonId:'forest',time:899.9,miniBosses:4,spawn:10,
  elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await expect.poll(async()=>{try{return await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).battle.enemies.some((e:any)=>e.bigBoss));}catch{return false;}},{timeout:90000}).toBe(true);
 await page.waitForTimeout(1500);
 await page.screenshot({path:SHOTS+'big-boss-15min.png'});
 // 結算畫面含卡片清單（種子 finished）
 await seed(page,{...RUN,id:'e2e-long-settle',phase:'finished',outcome:'clear'},
  {region:0,dungeonId:'forest',time:906,kills:901,miniBosses:4,bigBossSpawned:true,
   elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30}});
 await page.waitForTimeout(3500);
 await expect(page.locator('.settlement-report')).toContainText('怪物卡片');
 await expect(page.locator('.settlement-report')).toContainText('森王卡片');
 await page.screenshot({path:SHOTS+'settlement-with-cards.png'});
 await page.getByRole('button',{name:'結束回城'}).click();
 await expect.poll(async()=>{try{return await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.run);}catch{return 'x';}},{timeout:60000}).toBeNull();
 const cards=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile.cards);
 expect(cards['boss-big']).toBe(1);
 expect(cards['m0-normal']).toBe(2);
 await page.waitForTimeout(1500);
 await page.screenshot({path:SHOTS+'back-to-town.png'});
 expect(errors).toEqual([]);
});

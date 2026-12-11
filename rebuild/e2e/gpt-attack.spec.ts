import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/gpt-attack-integration-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};

test('GPT male attack s/e/w in manifest, portrait battle stable, reset view, no boundary frame',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('攻擊員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-toggle')).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-town-clean.png'});
 await page.locator('#town-toggle').click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-town-menu-open.png'});
 await page.locator('#town-toggle').click();
 const m=await page.evaluate(async()=>{
  const r=await (await fetch('/assets/manifest.json')).json();
  return {total:r.clips.length,attack:r.clips.filter((c:any)=>c.action==='attack').map((c:any)=>c.body+'/'+c.direction).sort()};
 });
 expect(m).toEqual({total:36,attack:['female/s','male/e','male/s','male/w']});
 // viewport 防誤觸放大 + 重置視角按鈕可見
 const meta=await page.evaluate(()=>document.querySelector('meta[name=viewport]')?.getAttribute('content'));
 expect(meta).toContain('user-scalable=no');
 await expect(page.locator('#reset-view')).toBeVisible();
 // 種入男角戰鬥：東側與南側敵人，自動攻擊觸發 attack 幀
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,body:'male',character:{level:45,xp:0},lastSeen:Date.now(),run:{id:'atk',phase:'active',progress:{level:10,xp:0},gold:50,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:9,skills:{strike:3}}};
  v.battle={player:{x:400,y:300},enemies:[{x:445,y:300,hp:9999,type:1},{x:400,y:355,hp:9999,type:0},{x:350,y:300,hp:9999,type:2}],drops:[],chests:[],time:60,spawn:10,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:0,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForLoadState('load');
 await expect.poll(async()=>{try{return await page.evaluate(()=>document.getElementById('asset-loading')?.dataset.ready);}catch{return 'nav';}},{timeout:90000}).toBe('true');
 // 連續數秒移動+攻擊截圖序列（證明不閃爍、不畸形、無矩形邊框）
 await page.keyboard.down('ArrowRight');
 for(let i=0;i<6;i++){await page.waitForTimeout(450);await page.screenshot({path:SHOTS+`portrait-attack-seq-${i}.png`});}
 await page.keyboard.up('ArrowRight');
 await page.keyboard.down('ArrowDown');
 for(let i=6;i<9;i++){await page.waitForTimeout(450);await page.screenshot({path:SHOTS+`portrait-attack-seq-${i}.png`});}
 await page.keyboard.up('ArrowDown');
 // 重置視角可點，畫面維持正常
 await page.locator('#reset-view').click();
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'portrait-after-reset-view.png'});
 const scale=await page.evaluate(()=>window.visualViewport?.scale??1);
 expect(scale).toBe(1);
 expect(errors).toEqual([]);
});

test('skill/item info panel, choice detail, tree occlusion front/back',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('說明員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-toggle')).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-town-clean.png'});
 await page.locator('#town-toggle').click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-town-menu-open.png'});
 await page.locator('#town-toggle').click();
 const seed=async(player:{x:number;y:number},extra:any={})=>{
  await page.evaluate(({player,extra})=>{
   const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
   v.profile={...v.profile,body:'male',job:'sword',character:{level:45,xp:0},lastSeen:Date.now(),run:{id:'info',phase:'active',progress:{level:10,xp:0},gold:50,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:9,skills:{strike:2,power:2,crit:1},...extra}};
   v.battle={player,enemies:[],drops:[],chests:[],time:60,spawn:10,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},autoChoose:false,loot:{opened:2,offers:[],banished:[],rerolls:0,owned:{damage:3,fortune:2}}};
   localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
  },{player,extra});
  await page.waitForLoadState('load');
  await expect.poll(async()=>{try{return await page.evaluate(()=>document.getElementById('asset-loading')?.dataset.ready);}catch{return 'nav';}},{timeout:90000}).toBe('true');
 };
 // 樹後遮擋：玩家腳底在樹腳底（92,196）北側
 await seed({x:92,y:178});
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'portrait-behind-tree.png'});
 // 技能說明面板
 await page.getByRole('button',{name:'力量強化 說明'}).click();
 await expect(page.locator('.skill-info-panel')).toBeVisible();
 await expect(page.locator('.skill-info-text')).toContainText('攻擊力 +6');
 await expect(page.locator('.skill-info-text')).toContainText('攻擊力 +9');
 await page.screenshot({path:SHOTS+'portrait-skill-info.png'});
 await page.getByRole('button',{name:'關閉'}).click();
 await expect(page.locator('.skill-info-panel')).toBeHidden();
 // 道具說明面板
 await page.getByRole('button',{name:'傷害靈藥 說明'}).click();
 await expect(page.locator('.skill-info-text')).toContainText('普通攻擊傷害 +6');
 await page.screenshot({path:SHOTS+'portrait-item-info.png'});
 await page.getByRole('button',{name:'關閉'}).click();
 // 樹前遮擋：玩家在樹南側
 await seed({x:92,y:232});
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'portrait-front-tree.png'});
 // 升級三選一顯示素質變化
 await seed({x:400,y:300},{chosen:0});
 await expect(page.locator('.choices button').first()).toBeVisible();
 await expect(page.locator('.choices')).toContainText('Lv.');
 await page.screenshot({path:SHOTS+'portrait-choice-detail.png'});
 expect(errors).toEqual([]);
});

test('town NPC blacksmith and merchant stand in world, interact opens shop',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('主城員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-toggle')).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-town-clean.png'});
 await page.locator('#town-toggle').click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-town-menu-open.png'});
 await page.locator('#town-toggle').click();
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'portrait-town-npcs.png'});
 await page.setViewportSize({width:1280,height:800});
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'desktop-town-npcs.png'});
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(800);
 // 往北走近商人（400,152），互動按鈕出現並開啟商店
 await page.keyboard.down('ArrowUp');
 await page.waitForTimeout(2600);
 await page.keyboard.up('ArrowUp');
 await page.screenshot({path:SHOTS+'portrait-town-merchant-near.png'});
 const btn=page.locator('#town-interact button');
 await expect(btn).toBeEnabled();
 await btn.click();
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'portrait-town-shop-open.png'});
 expect(errors).toEqual([]);
});

test('audio controls panel with separate sfx/music volume and mute',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('音效員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#audio-toggle')).toBeVisible();
 await page.locator('#audio-toggle').click();
 await expect(page.locator('#audio-panel')).toBeVisible();
 await expect(page.locator('#audio-sfx')).toBeVisible();
 await expect(page.locator('#audio-music')).toBeVisible();
 await page.locator('#audio-muted').check();
 await expect(page.locator('#audio-toggle')).toHaveText('🔇');
 const saved=await page.evaluate(()=>localStorage.getItem('er-audio'));
 expect(saved).toContain('"muted":true');
 await page.screenshot({path:SHOTS+'portrait-audio-panel.png'});
 expect(errors).toEqual([]);
});

test('ground rarity drops, backpack grid, paper doll',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('掉落員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-toggle')).toBeVisible();
 // 種入背包裝備（多稀有度）＋穿戴武器，回主城看背包與紙娃娃
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  const item=(id:string,slot:string,quality:string,upgrade:number)=>({id,slot,quality,affixes:{str:3},upgrade,refine:0,enchant:{},asset:'equipment/'+slot+'/'+quality});
  v.profile.inventory={items:[item('i1','weapon','legendary',3),item('i2','armor','rare',1),item('i3','helmet','fine',0),item('i4','boots','normal',0)],equipped:{weapon:'i1',armor:'i2'},materials:5};
  v.profile.gold=1234;
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForLoadState('load');
 await expect(page.locator('#town-toggle')).toBeVisible();
 await page.waitForTimeout(1500);
 await page.screenshot({path:SHOTS+'portrait-town-clean-v2.png'});
 await page.locator('#town-toggle').click();
 await page.getByRole('button',{name:'背包',exact:true}).click();
 await expect(page.locator('.backpack-cell')).toHaveCount(4);
 await page.locator('.backpack-cell').first().click();
 await page.screenshot({path:SHOTS+'portrait-backpack.png'});
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await expect(page.locator('.paper-doll')).toBeVisible();
 await expect(page.locator('.doll-slot')).toHaveCount(11);
 await page.screenshot({path:SHOTS+'portrait-paper-doll.png'});
 // 地上三種稀有度掉落同場
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,run:{id:'drop',phase:'active',progress:{level:10,xp:0},gold:50,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:9,skills:{strike:2}}};
  v.battle={player:{x:400,y:380},enemies:[],drops:[],chests:[],time:60,spawn:10,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,autoChoose:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:0,owned:{}},bossDrops:[{name:'翠木長劍',quality:'fine',x:300,y:300,slot:'weapon'},{name:'森王之心',quality:'rare',x:400,y:290,slot:'necklace'},{name:'星界神劍',quality:'legendary',x:500,y:300,slot:'weapon'}]};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForLoadState('load');
 await expect.poll(async()=>{try{return await page.evaluate(()=>document.getElementById('asset-loading')?.dataset.ready);}catch{return 'nav';}},{timeout:90000}).toBe('true');
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'portrait-ground-rarity-drops.png'});
 expect(errors).toEqual([]);
});

test('monster four tiers and skill fx and boss warning',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('階級員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-toggle')).toBeVisible();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,job:'mage',run:{id:'tier',phase:'active',progress:{level:10,xp:0},gold:50,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:9,skills:{fireball:2,frost:2,burst:2}}};
  v.battle={player:{x:400,y:430},enemies:[
   {x:240,y:330,hp:9999,maxHp:9999,type:0,cd:0},
   {x:330,y:320,hp:9999,maxHp:9999,type:1,elite:true,cd:0},
   {x:440,y:310,hp:9999,maxHp:9999,type:2,boss:true,phase:0,cd:0},
   {x:560,y:300,hp:3000,maxHp:9999,type:2,boss:true,bigBoss:true,phase:2,cd:0}],
   drops:[],chests:[],time:60,spawn:10,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:1,bigBossSpawned:true,autoChoose:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{player:100},loot:{opened:0,offers:[],banished:[],rerolls:0,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForLoadState('load');
 await expect.poll(async()=>{try{return await page.evaluate(()=>document.getElementById('asset-loading')?.dataset.ready);}catch{return 'nav';}},{timeout:90000}).toBe('true');
 for(let i=0;i<5;i++){await page.waitForTimeout(500);await page.screenshot({path:SHOTS+`portrait-tiers-fx-${i}.png`});}
 expect(errors).toEqual([]);
});

test('eight-direction walking diagonals in town',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('八方員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-toggle')).toBeVisible();
 await page.waitForTimeout(2000);
 const dirs:[string,string[]][]=[['ne',['ArrowUp','ArrowRight']],['se',['ArrowDown','ArrowRight']],['sw',['ArrowDown','ArrowLeft']],['nw',['ArrowUp','ArrowLeft']]];
 for(const [name,keys] of dirs){
  for(const k of keys)await page.keyboard.down(k);
  await page.waitForTimeout(900);
  await page.screenshot({path:SHOTS+`portrait-walk-${name}.png`});
  for(const k of keys)await page.keyboard.up(k);
  await page.waitForTimeout(400);
  await page.screenshot({path:SHOTS+`portrait-idle-${name}.png`});
 }
 expect(errors).toEqual([]);
});

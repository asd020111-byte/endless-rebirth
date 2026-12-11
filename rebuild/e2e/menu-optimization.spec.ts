import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/menu-optimization-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};

test('bottom bar, character tabs, expedition cards and difficulty slider',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('選單員');
 await page.getByRole('button',{name:'建立角色'}).click();
 // 底部精簡按鍵列在畫面下方
 const nav=await page.locator('#town .town-nav').boundingBox();
 expect(nav).not.toBeNull();expect(nav!.y).toBeGreaterThan(700);
 for(const name of ['角色','背包','副本','城鎮','設定'])
  await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'portrait-town-bottom-bar.png'});
 // 角色面板分頁
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await expect(page.locator('.char-head')).toContainText('選單員');
 await expect(page.locator('.char-head')).toContainText('初心者');
 await page.screenshot({path:SHOTS+'portrait-character-equipment.png'});
 await page.getByRole('button',{name:'素質分頁'}).click();
 await expect(page.locator('.stats-radar-wrap canvas')).toBeVisible();
 await expect(page.locator('.stat-bar-row')).toHaveCount(6);
 await page.screenshot({path:SHOTS+'portrait-character-stats.png'});
 await page.getByRole('button',{name:'背包分頁'}).click();
 await expect(page.locator('#town')).toContainText('背包 0/60');
 await page.evaluate(()=>{(document.querySelector('[aria-label="外觀分頁"]') as HTMLButtonElement).click();});
 await expect(page.locator('#town')).toContainText('髮型收藏');
 await page.getByRole('button',{name:'職業分頁'}).click();
 await expect(page.locator('#town')).toContainText('輔助技能');
 await page.screenshot({path:SHOTS+'portrait-character-job.png'});
 // 遠征卡片＋難度滑桿
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await expect(page.locator('.expedition-card')).toHaveCount(5);
 await expect(page.locator('.expedition-detail')).toContainText('小王 3／6／9／12 分鐘');
 await expect(page.locator('.expedition-detail')).toContainText('史萊姆');
 await page.screenshot({path:SHOTS+'portrait-expedition-cards.png'});
 const slider=page.locator('.difficulty-slider');
 await slider.evaluate((el:HTMLInputElement)=>{el.value='1';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await expect(page.locator('.expedition-detail')).toContainText('難度：困難');
 await expect(page.locator('.exp-lock-note')).toContainText('需先通關前一階');
 await expect(page.getByRole('button',{name:'翠語森林 困難 Lv.1'})).toBeDisabled();
 await page.screenshot({path:SHOTS+'portrait-difficulty-slider.png'});
 await slider.evaluate((el:HTMLInputElement)=>{el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}));});
 // 鎖定副本卡
 await page.getByRole('button',{name:'星界深淵 Lv.20'}).click();
 await expect(page.locator('.exp-lock-note')).toContainText('需 Lv.20');
 await page.getByRole('button',{name:'翠語森林 Lv.1'}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await expect(page.locator('#battle-ui')).toBeVisible();
 expect(errors).toEqual([]);
});

test('level-up choice cards centered with kind and effect',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('升級員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,character:{level:10,xp:0},lastSeen:Date.now(),assist:{autoSkill:false,autoChest:false,skillPriority:[],lootPriority:['fortune','damage','haste','guard','vitality','heal'],focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],autoMove:true,dodgeBoss:true,lowHpDodge:true,pickup:true,openChests:true,autoSell:false,sellMaxQuality:0,keepQuality:3,stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0}},
   run:{id:'menu-choice',phase:'active',progress:{level:3,xp:0},gold:0,hp:105,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,skills:{}}};
  v.battle={player:{x:400,y:300},enemies:[],drops:[],chests:[],time:30,spawn:10,attack:0,kills:5,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:0,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},report:{},loot:{opened:0,offers:[],banished:[],rerolls:0,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.choices-overlay')).toBeVisible({timeout:30000});
 await expect(page.locator('.choices-title')).toContainText('升級');
 await expect(page.locator('.choice-card')).toHaveCount(3);
 await expect(page.locator('.choice-kind').first()).toHaveText('技能');
 await expect(page.locator('.choice-desc').first()).not.toBeEmpty();
 await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'portrait-levelup-choice-cards.png'});
 await page.locator('.choice-card').first().click();
 await expect(page.locator('.choices-overlay')).toBeVisible();
 expect(errors).toEqual([]);
});

test('full backpack bulk sell, shop tabs, settings tabs, assist panel',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill('清理員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  const slots=['weapon','helmet','boots','armor','gloves'];
  const items=Array.from({length:100},(_,i)=>({id:'seed-'+i,slot:slots[i%5],
   quality:i<70?'normal':i<90?'fine':'rare',affixes:{str:1},upgrade:i===0?3:0,refine:0,enchant:{},
   asset:'equipment/'+slots[i%5]+'/normal',seq:i}));
  v.profile={...v.profile,gold:500,inventory:{items,equipped:{weapon:'seed-0'},materials:0,locked:['seed-1']}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.getByRole('button',{name:'背包',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'背包',exact:true}).click();
 await expect(page.locator('#town')).toContainText('背包 100/60');
 await expect(page.locator('.bulk-summary')).toContainText('符合條件 88 件');
 await page.screenshot({path:SHOTS+'portrait-backpack-full-bulk.png'});
 await page.getByRole('button',{name:/一鍵販賣 88 件/}).click();
 await page.getByRole('button',{name:/確認販賣 88 件/}).click();
 await expect(page.locator('#town')).toContainText('背包 12/60');
 const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile);
 expect(after.inventory.items).toHaveLength(12);
 expect(after.inventory.items.some((x:any)=>x.id==='seed-0')).toBe(true);
 expect(after.inventory.items.some((x:any)=>x.id==='seed-1')).toBe(true);
 expect(after.gold).toBe(500+88*5);
 await page.screenshot({path:SHOTS+'portrait-backpack-cleaned.png'});
 // 商店三頁
 await page.getByRole('button',{name:'城鎮',exact:true}).click();
 await page.getByRole('button',{name:'商店',exact:true}).click();
 await expect(page.locator('#town')).toContainText('永久金幣');
 await page.screenshot({path:SHOTS+'portrait-shop-buy.png'});
 await page.getByRole('button',{name:'商店販賣分頁'}).click();
 await expect(page.locator('.bulk-sell')).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-shop-sell.png'});
 await page.getByRole('button',{name:'商店裝備分頁'}).click();
 await expect(page.locator('#town')).toContainText('穿戴中裝備');
 await page.screenshot({path:SHOTS+'portrait-shop-equipment.png'});
 // 設定分頁
 await page.getByRole('button',{name:'設定',exact:true}).click();
 await expect(page.getByLabel('總音量')).toBeVisible();
 await page.screenshot({path:SHOTS+'portrait-settings-audio.png'});
 await page.getByRole('button',{name:'設定畫面分頁'}).click();
 await expect(page.locator('#town')).toContainText('特效不透明度');
 await page.screenshot({path:SHOTS+'portrait-settings-display.png'});
 await page.getByRole('button',{name:'設定遊戲分頁'}).click();
 await expect(page.getByLabel('傷害數字')).toBeVisible();
 // 輔助設定
 await page.getByRole('button',{name:/輔助設定/}).click();
 await expect(page.locator('#town')).toContainText('技能優先順序');
 await expect(page.locator('#town')).toContainText('統計資料');
 await page.screenshot({path:SHOTS+'portrait-assist-panel.png'});
 expect(errors).toEqual([]);
});

test('GPT forest ground and props in battle',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await page.getByPlaceholder('冒險者').fill('森林員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await page.waitForTimeout(2500);
 await page.screenshot({path:SHOTS+'portrait-town-gpt-props.png'});
 await page.getByRole('button',{name:'副本',exact:true}).click();
 await page.getByRole('button',{name:'翠語森林 普通 Lv.1'}).click();
 await page.waitForTimeout(3500);
 await page.screenshot({path:SHOTS+'portrait-battle-forest-gpt.png'});
 expect(errors).toEqual([]);
});

test('appearance layers visible in creation, wardrobe and town; monster card collection',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173');
 await expect(page.getByLabel('創角外觀預覽')).toBeVisible();
 await page.getByRole('button',{name:'女性'}).click();
 await page.getByRole('button',{name:'雙馬尾'}).click();
 await page.getByRole('button',{name:'金色'}).click();
 await page.getByRole('button',{name:'俏皮'}).click();
 await page.getByRole('button',{name:'笑眼'}).click();
 await expect(page.locator('#creation')).toContainText('雙馬尾');
 await expect(page.locator('#creation')).toContainText('🔒角色 Lv.5');
 await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'portrait-creation-appearance.png'});
 await page.getByPlaceholder('冒險者').fill('造型員');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'角色',exact:true})).toBeVisible();
 // 種子卡片收藏＋等級（解鎖髮型驗證）
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,cards:{'m0-normal':3,'m2-elite':1,'boss-big':1}};
  v.profile.character={level:6,xp:0};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.getByRole('button',{name:'角色',exact:true})).toBeVisible();
 await page.waitForTimeout(2000);
 await page.screenshot({path:SHOTS+'portrait-town-appearance.png'});
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await page.getByRole('button',{name:'卡片分頁'}).click();
 await expect(page.locator('#town')).toContainText('怪物卡片收藏共 5 張');
 await expect(page.locator('#town')).toContainText('森王卡片');
 await expect(page.locator('#town')).toContainText('收藏加成');
 await page.screenshot({path:SHOTS+'portrait-card-collection.png'});
 await page.evaluate(()=>{(document.querySelector('[aria-label="外觀分頁"]') as HTMLButtonElement).click();});
 await expect(page.locator('#town')).toContainText('更換外觀');
 await page.evaluate(()=>{const b=document.querySelector('[aria-label="更換髮型 長捲髮"]') as HTMLButtonElement;b.scrollIntoView();b.click();});
 await expect(page.locator('#town')).toContainText('✓ 長捲髮');
 await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent?.includes('收起'));b?.click();});
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'portrait-town-appearance-changed.png'});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!).profile);
 expect(saved.appearance.hair).toBe(4);
 expect(saved.cards['boss-big']).toBe(1);
 expect(errors).toEqual([]);
});

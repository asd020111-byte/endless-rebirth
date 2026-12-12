import {test,expect} from '@playwright/test';
test.setTimeout(240000);
test.use({storageState:{cookies:[],origins:[]}});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/ui-click-bgm-2026-12-12/';
test('ui sizes, click move, fountain, equipment swap, job change',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.getByLabel('帳號').fill('uiclick01');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 await page.getByLabel('角色名字').fill('介面驗收');
 await page.getByRole('button',{name:'建立角色'}).click();
 await page.waitForTimeout(6000);
 await expect(page.locator('#town-status')).toContainText('介面驗收');
 // 種子：Lv10 + 森王擊殺 + 兩把武器（切換測試）
 await page.evaluate(()=>{
  for(const k of Object.keys(localStorage)){
   try{const v=JSON.parse(localStorage.getItem(k)??'null');
    if(v?.profile?.character){v.profile.character.level=10;
     v.profile.records={...(v.profile.records??{}),clears:{'forest:normal':1},forestKingKills:1};
     v.profile.tutorial={step:7,done:true};
     v.profile.inventory={items:[
      {id:'w1',slot:'weapon',quality:'normal',affixes:{str:1},upgrade:0,refine:0,enchant:{},asset:'equipment/weapon/shortsword/normal',weaponKind:'shortsword',equipTier:1,seq:0},
      {id:'w2',slot:'weapon',quality:'rare',affixes:{str:3},upgrade:2,refine:0,enchant:{},asset:'equipment/weapon/shortsword/rare',weaponKind:'shortsword',equipTier:1,seq:1}],
      equipped:{weapon:'w1'},materials:0,nextSeq:2};
     localStorage.setItem(k,JSON.stringify(v));}
   }catch{}
  }});
 await page.reload();await page.waitForTimeout(6000);
 await expect(page.locator('#town-status')).toContainText('可轉職');
 const sizes=await page.evaluate(()=>{
  const r=(s:string)=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return{w:b.width,h:b.height};};
  return {status:r('#town-status'),mini:r('#town-minimap'),nav:r('#town .town-nav button')};});
 console.log('SIZES',JSON.stringify(sizes));
 expect(sizes.mini!.w).toBeGreaterThan(190);
 expect(sizes.nav!.h).toBeLessThan(70);
 await page.screenshot({path:SHOTS+'qa-town-portrait.png'});
 // 點擊移動：點畫面上方空地，相機位置應移動且停穩不亂飄
 const before=await page.evaluate(()=>(window as any).__erCamPos);
 await page.mouse.click(195,300);
 let mid=before;
 for(let i=0;i<40;i++){await page.waitForTimeout(1000);
  const cur=await page.evaluate(()=>(window as any).__erCamPos);
  if(Math.hypot(cur.x-mid.x,cur.y-mid.y)<1.5&&Math.hypot(cur.x-before.x,cur.y-before.y)>20){mid=cur;break;}
  mid=cur;}
 await page.waitForTimeout(2500);
 const after=await page.evaluate(()=>(window as any).__erCamPos);
 console.log('CLICKMOVE',JSON.stringify({before,mid,after}));
 expect(Math.hypot(mid.x-before.x,mid.y-before.y)).toBeGreaterThan(20);
 expect(Math.hypot(after.x-mid.x,after.y-mid.y)).toBeLessThan(8);
 await page.screenshot({path:SHOTS+'qa-town-clickmove.png'});
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'qa-town-landscape.png'});
 await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(600);
 await page.screenshot({path:SHOTS+'qa-town-pc.png'});
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(600);
 // 裝備頁：紙娃娃單一角色＋裝備格切換
 await page.getByRole('button',{name:'角色',exact:true}).click();
 await page.waitForTimeout(800);
 await expect(page.locator('.doll-center img.doll-body')).toHaveCount(1);
 await page.locator('.doll-slot').first().click();
 await expect(page.locator('.equip-swap')).toContainText('切換武器');
 await page.getByRole('button',{name:/裝備武器 稀有/}).click();
 await page.waitForTimeout(800);
 await page.locator('.doll-slot').first().click();
 await expect(page.locator('.equip-swap')).toContainText('穿戴中');
 await page.screenshot({path:SHOTS+'qa-equipment-swap.png'});
 // 公會轉職流程
 await page.getByRole('button',{name:'城鎮',exact:true}).click();
 await page.waitForTimeout(500);
 await page.getByRole('button',{name:'公會委託',exact:true}).click();
 await page.waitForTimeout(500);
 await expect(page.locator('#town')).toContainText('接待員');
 await expect(page.locator('.job-card')).toHaveCount(6);
 await page.screenshot({path:SHOTS+'qa-jobchange-cards.png'});
 await page.getByRole('button',{name:'轉職法師'}).click();
 await expect(page.getByRole('button',{name:'轉職法師'})).toContainText('確認轉職');
 await page.getByRole('button',{name:'轉職法師'}).click();
 await page.waitForTimeout(900);
 await expect(page.locator('#town')).toContainText('已轉職：法師');
 await page.screenshot({path:SHOTS+'qa-jobchange-done.png'});
 expect(errors).toEqual([]);
});

test('register, create Jin female short hair, roster switch',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByLabel('帳號').fill('jin'+Date.now());
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).click();
 // 首次創角 Jin 女性短髮
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:10000});
 await page.getByLabel('角色名字').fill('Jin');
 await page.getByRole('button',{name:'女性',exact:true}).click();
 await page.getByRole('button',{name:'短髮',exact:true}).click();
 await page.screenshot({path:SHOTS+'qa-creation-jin.png'});
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('Jin',{timeout:10000});
 await page.screenshot({path:SHOTS+'qa-creation-town.png'});
 // 名冊新增第二名並切換回 Jin
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await page.getByRole('button',{name:/新增角色/}).click();
 await page.getByLabel('角色名字').fill('阿光');
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('阿光',{timeout:10000});
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await page.getByRole('button',{name:/切換.*Jin|Jin.*切換/}).first().click();
 await expect(page.locator('#town-status')).toContainText('Jin',{timeout:10000});
 // 刪除目前角色 Jin（輸入名字確認）→ 阿光接替；再刪最後一個 → 回創角重來
 await page.getByRole('button',{name:/刪除目前角色/}).click();
 await page.getByLabel('輸入角色名字確認刪除').fill('Jin');
 await page.getByLabel('輸入帳號密碼確認刪除').fill('wrongpass');
 await page.getByRole('button',{name:/確認刪除/}).click();
 await expect(page.locator('#town')).toContainText('帳號密碼錯誤，未刪除');
 await page.getByLabel('輸入帳號密碼確認刪除').fill('secret1');
 await page.getByRole('button',{name:/確認刪除/}).click();
 await expect(page.locator('#town-status')).toContainText('阿光',{timeout:10000});
 await page.getByRole('button',{name:'角色',exact:true}).first().click();
 await page.getByRole('button',{name:/刪除目前角色/}).click();
 await page.getByLabel('輸入角色名字確認刪除').fill('阿光');
 await page.getByLabel('輸入帳號密碼確認刪除').fill('secret1');
 await page.getByRole('button',{name:/確認刪除/}).click();
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:15000});
 await page.getByLabel('角色名字').fill('Jin');
 await page.getByRole('button',{name:'女性',exact:true}).click();
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.locator('#town-status')).toContainText('Jin',{timeout:10000});
 await page.screenshot({path:SHOTS+'qa-delete-restart.png'});
 expect(errors).toEqual([]);
});

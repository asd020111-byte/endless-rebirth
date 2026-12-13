import {test,expect} from '@playwright/test';
test.setTimeout(240000);
test.use({storageState:{cookies:[],origins:[]},hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/continue-overnight-2026-12-13/';
// 刪除根治＋創角單屏（2026-12-13 緊急影片）：er01 舊存檔 Lv44 承接後刪除最後角色，
// 重整不得復活、回創角；創角一屏全見、真實 tap 建立、名冊增加切換；名冊角色刪除不復活。
test('delete last/roster character never resurrects, single-screen creation tap works',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{localStorage.setItem('er01',JSON.stringify({gold:999,gear:5,level:44,xp:0}));});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByLabel('帳號').fill('delhero');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).tap();
 // legacy 承接：Lv44 角色進主城（刪除前狀態，與影片一致）
 await expect(page.locator('#town-status')).toContainText('Lv.44',{timeout:30000});
 await page.screenshot({path:SHOTS+'qa-delete-before-lv44.png'});
 const openRoster=async()=>{
  await page.getByRole('button',{name:'角色',exact:true}).first().tap();
  await expect(page.locator('.roster-row')).toBeVisible({timeout:15000});
 };
 const confirmDelete=async()=>{
  await page.getByLabel('輸入帳號密碼確認刪除').fill('secret1');
  await page.getByRole('button',{name:'確認刪除，重新開始'}).tap();
 };
 // 刪除最後角色 -> 回創角
 await openRoster();
 await page.getByRole('button',{name:/刪除目前角色/}).tap();
 await confirmDelete();
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:30000});
 await expect(page.locator('#town-status')).toHaveCount(0);
 // 重整不復活
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:30000});
 await expect(page.locator('body')).not.toContainText('Lv.44');
 // 創角單屏：名字/性別/髮型/髮色/預覽/建立一屏全見，無製作中佔位
 const form=page.locator('.creation-form');
 await expect(form).toContainText('製作中'); // 全部髮型一頁預覽，未到貨標製作中不可選
 await expect(form).not.toContainText('臉型');
 await expect(form).not.toContainText('眼睛');
 await expect(form).not.toContainText('膚色');
 const box=await form.boundingBox();expect(box).toBeTruthy();
 expect(box!.y).toBeGreaterThanOrEqual(0);expect(box!.y+box!.height).toBeLessThanOrEqual(844);
 for(const label of ['角色名字'])await expect(page.getByLabel(label)).toBeVisible();
 for(const name of ['男性','女性','蓬鬆短髮','刺蝟頭','棕色','黑色','金色','紫色','建立角色'])
  await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 await expect(page.locator('canvas[aria-label="創角外觀預覽"]')).toBeVisible();
 await page.screenshot({path:SHOTS+'qa-creation-single-screen.png'});
 // 真實 tap 建立女角
 await page.getByLabel('角色名字').fill('新女角');
 await page.getByRole('button',{name:'女性',exact:true}).tap();
 await expect(page.getByRole('button',{name:'長髮 🔧',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'短髮',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'雙馬尾',exact:true}).tap();
 await page.getByRole('button',{name:'建立角色'}).tap();
 await expect(page.locator('#town-status')).toContainText('新女角',{timeout:30000});
 await expect(page.locator('#town-status')).toContainText('Lv.1');
 // 新增第二角色：名冊增加並切換為目前角色
 await openRoster();
 await expect(page.locator('.roster-row')).toContainText('1/3');
 await page.getByRole('button',{name:/新增角色/}).tap();
 await expect(page.locator('.creation-form')).toBeVisible();
 const box2=await page.locator('.creation-form').boundingBox();
 expect(box2!.y+box2!.height).toBeLessThanOrEqual(844);
 await page.screenshot({path:SHOTS+'qa-creation-add-roster.png'});
 await page.getByLabel('角色名字').fill('第二角');
 await page.getByRole('button',{name:'建立角色'}).tap();
 await expect(page.locator('#town-status')).toContainText('第二角',{timeout:30000});
 await openRoster();
 await expect(page.locator('.roster-row')).toContainText('2/3');
 await expect(page.locator('.roster-row')).toContainText('新女角');
 // 刪除名冊角色（新女角），目前角色不受影響、重整不復活
 await page.locator('.roster-row').getByRole('button',{name:'刪除',exact:true}).tap();
 await confirmDelete();
 await expect(page.locator('.roster-row')).toContainText('1/3',{timeout:15000});
 await expect(page.locator('.roster-row')).not.toContainText('新女角');
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#town-status')).toContainText('第二角',{timeout:30000});
 await openRoster();
 await expect(page.locator('.roster-row')).toContainText('1/3');
 await expect(page.locator('.roster-row')).not.toContainText('新女角');
 await page.screenshot({path:SHOTS+'qa-delete-roster-done.png'});
 expect(errors).toEqual([]);
});

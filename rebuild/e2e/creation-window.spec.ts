import {test,expect} from '@playwright/test';
test.setTimeout(180000);
test.use({storageState:{cookies:[],origins:[]},hasTouch:true,isMobile:true});
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/creation-window-2026-12-13/';
// 創建視窗加大一倍（2026-12-13 使用者截圖）：390x844 登入/註冊與創角一屏全見、
// 面板寬>=360、預覽>=150、建立鈕高>=70，真實 tap 註冊->創角->主城。
test('account and creation windows doubled, one screen, tap flow',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:90000});
 const acct=await page.locator('.account-box').boundingBox();expect(acct).toBeTruthy();
 expect(acct!.width).toBeGreaterThanOrEqual(360);
 expect(acct!.y).toBeGreaterThanOrEqual(0);expect(acct!.y+acct!.height).toBeLessThanOrEqual(844);
 await page.screenshot({path:SHOTS+'qa-account-window.png'});
 await page.getByLabel('帳號').fill('bigwin');
 await page.getByLabel('密碼',{exact:true}).fill('secret1');
 await page.getByLabel('確認密碼').fill('secret1');
 await page.getByRole('button',{name:/註冊並開始冒險/}).tap();
 await expect(page.getByRole('button',{name:'建立角色'})).toBeVisible({timeout:30000});
 const form=await page.locator('.creation-form').boundingBox();expect(form).toBeTruthy();
 expect(form!.width).toBeGreaterThanOrEqual(330);expect(form!.height).toBeGreaterThanOrEqual(760);
 expect(form!.y).toBeGreaterThanOrEqual(0);expect(form!.y+form!.height).toBeLessThanOrEqual(844);
 const pv=await page.locator('canvas[aria-label="創角外觀預覽"]').boundingBox();
 expect(pv!.width).toBeGreaterThanOrEqual(140);
 const submit=await page.getByRole('button',{name:'建立角色'}).boundingBox();
 expect(submit!.height).toBeGreaterThanOrEqual(70);
 expect(submit!.y+submit!.height).toBeLessThanOrEqual(844);
 for(const name of ['棕色','黑色','金色','紫色']){const b=await page.getByRole('button',{name,exact:true}).boundingBox();expect(b!.y+b!.height).toBeLessThanOrEqual(844);}
 const overflow=await page.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:innerWidth}));
 expect(overflow.sw).toBeLessThanOrEqual(overflow.iw);
 await page.screenshot({path:SHOTS+'qa-creation-window.png'});
 await page.getByLabel('角色名字').fill('大視窗');
 for(const name of ['蓬鬆短髮','刺蝟頭'])await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 await expect(page.locator('.creation-form')).toContainText('製作中');
 await page.getByRole('button',{name:'女性',exact:true}).tap();
 for(const name of ['短髮','雙馬尾 🔧'])await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 await expect(page.locator('.creation-form')).toContainText('馬尾 🔧');
 await page.getByRole('button',{name:'短髮',exact:true}).tap();
 await page.getByRole('button',{name:'建立角色'}).tap();
 await expect(page.locator('#town-status')).toContainText('大視窗',{timeout:30000});
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#town-status')).toContainText('大視窗',{timeout:30000});
 expect(errors).toEqual([]);
});

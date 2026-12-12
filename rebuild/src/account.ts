// 本機帳號系統（2026-12-12 使用者要求註冊/登入頁）：
// 目前無伺服器，帳號存本機；密碼以隨機鹽 + SHA-256 雜湊儲存，絕不明文。
// 每帳號獨立存檔鍵（REBUILD_KEY:accountId），角色名冊互不干擾。
// 舊存檔（無帳號）由第一個註冊帳號承接複製為預設帳號存檔，原檔保留不刪。
// 架構預留：AccountRecord.id 為未來伺服器同步/多人房間的身分鍵，
// 之後接伺服器時以 id 對應雲端帳號，本機雜湊改由伺服器驗證。
import {REBUILD_KEY} from './save';
export const ACCOUNTS_KEY='er-accounts-v1';
export const SESSION_KEY='er-session-v1';
export interface AccountRecord{id:string;name:string;salt:string;hash:string;createdAt:number}
interface AccountsFile{accounts:AccountRecord[]}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
// 第一個帳號（預設帳號）直接使用舊存檔鍵，舊角色進度原地承接、零搬移風險。
export const accountSaveKey=(id:string)=>id==='default'?REBUILD_KEY:REBUILD_KEY+':'+id;
export function listAccounts(s:Store):AccountRecord[]{
 try{const v=JSON.parse(s.getItem(ACCOUNTS_KEY)??'null') as AccountsFile|null;
  return Array.isArray(v?.accounts)?v.accounts.filter(a=>a&&typeof a.id==='string'&&typeof a.name==='string'&&typeof a.salt==='string'&&typeof a.hash==='string'):[];
 }catch{return[];}
}
function writeAccounts(s:Store,accounts:AccountRecord[]){s.setItem(ACCOUNTS_KEY,JSON.stringify({accounts} satisfies AccountsFile));}
const hex=(buf:ArrayBuffer)=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
export async function hashPassword(salt:string,password:string):Promise<string>{
 const data=new TextEncoder().encode(salt+':'+password);
 if(globalThis.crypto?.subtle)return hex(await crypto.subtle.digest('SHA-256',data));
 // 非安全環境（file://）無 subtle：FNV-1a 64 位加鹽雜湊，仍不明文儲存。
 let h1=0xcbf29ce484222325n;const prime=0x100000001b3n,mask=(1n<<64n)-1n;
 for(const b of data){h1^=BigInt(b);h1=(h1*prime)&mask;}
 return 'fnv'+h1.toString(16).padStart(16,'0');
}
const randomHex=(n:number)=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return hex(a.buffer);};
export function validateCredentials(name:string,password:string,confirm?:string):string|null{
 const n=name.trim();
 if(n.length<2||n.length>16)return '帳號需 2–16 個字';
 if(/\s/.test(n))return '帳號不能有空格';
 if(password.length<6||password.length>64)return '密碼需 6–64 個字';
 if(confirm!==undefined&&confirm!==password)return '兩次密碼不一致';
 return null;
}
export async function registerAccount(s:Store,name:string,password:string,confirm:string,now=Date.now()):Promise<AccountRecord>{
 const err=validateCredentials(name,password,confirm);if(err)throw Error(err);
 const accounts=listAccounts(s);const n=name.trim();
 if(accounts.some(a=>a.name.toLowerCase()===n.toLowerCase()))throw Error('此帳號已被註冊');
 const salt=randomHex(16);
 const rec:AccountRecord={id:accounts.length===0?'default':'acc-'+randomHex(8),name:n,salt,hash:await hashPassword(salt,password),createdAt:now};
 writeAccounts(s,[...accounts,rec]);
 return rec;
}
export async function loginAccount(s:Store,name:string,password:string):Promise<AccountRecord>{
 const n=name.trim();
 const rec=listAccounts(s).find(a=>a.name.toLowerCase()===n.toLowerCase());
 if(!rec)throw Error('找不到此帳號，請先註冊');
 if(await hashPassword(rec.salt,password)!==rec.hash)throw Error('密碼錯誤');
 return rec;
}
export function setSession(s:Store,accountId:string,remember:boolean){
 if(remember)s.setItem(SESSION_KEY,JSON.stringify({accountId,remember:true}));
 else s.removeItem(SESSION_KEY);
}
export function rememberedAccount(s:Store):AccountRecord|null{
 try{const v=JSON.parse(s.getItem(SESSION_KEY)??'null') as {accountId?:string}|null;
  if(!v?.accountId)return null;
  return listAccounts(s).find(a=>a.id===v.accountId)??null;
 }catch{return null;}
}
export function clearSession(s:Store){s.removeItem(SESSION_KEY);}
export const hasLegacySave=(s:Store)=>s.getItem(REBUILD_KEY)!==null;

// 刪除角色等敏感操作：輸入目前帳號密碼確認（防他人誤刪）。
export async function verifyAccountPassword(s:Store,name:string,password:string):Promise<boolean>{
 const rec=listAccounts(s).find(a=>a.name.toLowerCase()===name.trim().toLowerCase());
 if(!rec||!password)return false;
 return await hashPassword(rec.salt,password)===rec.hash;
}

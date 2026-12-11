// 顯示／遊戲設定（本機偏好，存 localStorage，不進存檔）。
export type DisplaySettings={
 fxLevel:'high'|'low'|'off';fxOpacity:number;resolution:number;windowScale:number;
 damageNumbers:boolean;shake:boolean;simpleDrops:boolean;hideWarn:boolean;
 lang:'zh'|'en';fontSize:'s'|'m'|'l';fpsCap:60|90|120;
};
const KEY='er-display';
const defaults:DisplaySettings={fxLevel:'high',fxOpacity:.9,resolution:1,windowScale:1,
 damageNumbers:true,shake:true,simpleDrops:false,hideWarn:false,lang:'zh',fontSize:'m',fpsCap:60};
export function displaySettings():DisplaySettings{
 try{const v=JSON.parse(localStorage.getItem(KEY)??'null');
  if(v)return {...defaults,...v};}catch{}
 return {...defaults};
}
export function saveDisplaySettings(patch:Partial<DisplaySettings>):DisplaySettings{
 const next={...displaySettings(),...patch};
 try{localStorage.setItem(KEY,JSON.stringify(next));}catch{}
 window.dispatchEvent(new Event('er-display-changed'));
 return next;
}

export function applyFontSize(){
 const scale={s:.85,m:1,l:1.2}[displaySettings().fontSize];
 document.documentElement.style.setProperty('--font-scale',String(scale));
}

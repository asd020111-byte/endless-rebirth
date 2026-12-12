export const WORLD={x0:-2300,y0:-1725,x1:3100,y1:2325}; // 副本面積5倍，與 ARENA 一致
export function cameraView(w:number,h:number,x:number,y:number){const zoom=Math.max(.5,Math.min(2,Math.max(w/800,h/600)));const vw=w/zoom,vh=h/zoom;return {zoom,x:Math.max(WORLD.x0+vw/2,Math.min(WORLD.x1-vw/2,x)),y:Math.max(WORLD.y0+vh/2,Math.min(WORLD.y1-vh/2,y))};}
// 相機旋轉 rot 後，螢幕方向（搖桿/鍵盤）轉成世界方向，人物往螢幕所指方向走。
export function screenToWorld(v:{x:number;y:number},rot:number){const c=Math.cos(rot),s=Math.sin(rot);return {x:v.x*c-v.y*s,y:v.x*s+v.y*c};}

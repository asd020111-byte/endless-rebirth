// 免費音效：WebAudio 程序合成，無外部素材、無授權問題。
export type SfxName='swing'|'hit'|'crit'|'die'|'coin'|'chest'|'levelup'|'choose'|'click'|'return'|'hurt'|'elf'|'boss'|'cast';
export const TOWN_MELODY=[523.25,587.33,659.25,783.99,659.25,587.33,523.25,440,523.25,587.33,659.25,587.33,523.25,0,440,0];
export const BATTLE_MELODY=[440,440,523.25,440,659.25,587.33,523.25,440,392,392,493.88,392,587.33,523.25,493.88,440];
export function clampVolume(v:number){return Math.max(0,Math.min(1,Number.isFinite(v)?v:0));}
interface AudioSettings{sfx:number;music:number;muted:boolean}
function loadSettings():AudioSettings{try{const v=JSON.parse(localStorage.getItem('er-audio')??'null');if(v)return{sfx:clampVolume(v.sfx??.8),music:clampVolume(v.music??.35),muted:!!v.muted};}catch{}return{sfx:.8,music:.35,muted:false};}
export class AudioEngine{
 settings=loadSettings();
 private ctx?:AudioContext;private sfxGain?:GainNode;private musicGain?:GainNode;
 private musicTimer?:ReturnType<typeof setInterval>;private step=0;private mode:'town'|'battle'|null=null;
 private lastPlay=new Map<string,number>();
 unlock(){ // 手機自動播放限制：第一次使用者互動後才建立/恢復 AudioContext
  try{
   this.ctx??=new AudioContext();
   if(!this.sfxGain){this.sfxGain=this.ctx.createGain();this.sfxGain.connect(this.ctx.destination);}
   if(!this.musicGain){this.musicGain=this.ctx.createGain();this.musicGain.connect(this.ctx.destination);}
   this.applyVolumes();
   if(this.ctx.state==='suspended')void this.ctx.resume();
  }catch{}
 }
 private applyVolumes(){if(this.sfxGain)this.sfxGain.gain.value=this.settings.muted?0:this.settings.sfx*.5;
  if(this.musicGain)this.musicGain.gain.value=this.settings.muted?0:this.settings.music*.22;}
 save(){try{localStorage.setItem('er-audio',JSON.stringify(this.settings));}catch{}this.applyVolumes();}
 setMuted(m:boolean){this.settings.muted=m;this.save();}
 private tone(freq:number,dur:number,type:OscillatorType,vol:number,when=0,slideTo?:number){
  if(!this.ctx||!this.sfxGain||this.settings.muted)return;
  const t=this.ctx.currentTime+when;const o=this.ctx.createOscillator();const g=this.ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(this.sfxGain);o.start(t);o.stop(t+dur+.02);
 }
 private noise(dur:number,vol:number,filterFreq:number,when=0){
  if(!this.ctx||!this.sfxGain||this.settings.muted)return;
  const t=this.ctx.currentTime+when;const len=Math.max(1,this.ctx.sampleRate*dur);
  const buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate);const d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const src=this.ctx.createBufferSource();src.buffer=buf;
  const f=this.ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=filterFreq;
  const g=this.ctx.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  src.connect(f);f.connect(g);g.connect(this.sfxGain);src.start(t);
 }
 play(name:SfxName){
  if(!this.ctx||this.settings.muted)return;
  const now=performance.now();if(now-(this.lastPlay.get(name)??0)<70)return;this.lastPlay.set(name,now);
  switch(name){
   case 'swing':this.noise(.12,.25,1800);break;
   case 'hit':this.noise(.08,.4,700);this.tone(160,.08,'square',.15,0,70);break;
   case 'crit':this.noise(.15,.5,1200);this.tone(880,.18,'sawtooth',.2,0,220);break;
   case 'die':this.tone(320,.3,'triangle',.3,0,60);break;
   case 'coin':this.tone(1318,.09,'square',.12);this.tone(1760,.16,'square',.12,.07);break;
   case 'chest':[523,659,784,1046].forEach((f,i)=>this.tone(f,.22,'triangle',.25,i*.09));break;
   case 'levelup':[523,659,784,1046,1318].forEach((f,i)=>this.tone(f,.3,'triangle',.28,i*.1));break;
   case 'choose':this.tone(784,.15,'sine',.3);this.tone(1046,.25,'sine',.3,.1);break;
   case 'click':this.tone(660,.06,'sine',.18);break;
   case 'return':[784,659,523,659,784].forEach((f,i)=>this.tone(f,.35,'triangle',.25,i*.14));break;
   case 'hurt':this.tone(220,.2,'sawtooth',.25,0,110);break;
   case 'elf':[1568,2093,1568,2637].forEach((f,i)=>this.tone(f,.25,'sine',.22,i*.12));break;
   case 'boss':this.tone(98,.7,'sawtooth',.4);this.tone(104,.7,'sawtooth',.35,.15);this.noise(.6,.2,200,.1);break;
   case 'cast':this.tone(440,.25,'sine',.2,0,1320);break;
  }
 }
 startMusic(mode:'town'|'battle'){
  if(this.mode===mode&&this.musicTimer)return;this.mode=mode;this.step=0;
  if(this.musicTimer)clearInterval(this.musicTimer);
  const tick=()=>{
   if(!this.ctx||!this.musicGain||this.settings.muted)return;
   const melody=mode==='town'?TOWN_MELODY:BATTLE_MELODY;
   const freq=melody[this.step%melody.length];
   if(freq){const t=this.ctx.currentTime;const o=this.ctx.createOscillator();const g=this.ctx.createGain();
    o.type=mode==='town'?'sine':'triangle';o.frequency.value=freq;
    g.gain.setValueAtTime(.5,t);g.gain.exponentialRampToValueAtTime(.001,t+.42);
    o.connect(g);g.connect(this.musicGain);o.start(t);o.stop(t+.45);}
   if(this.step%4===0){const t=this.ctx.currentTime;const o=this.ctx.createOscillator();const g=this.ctx.createGain();
    o.type='sine';o.frequency.value=mode==='town'?130.81:110;
    g.gain.setValueAtTime(.6,t);g.gain.exponentialRampToValueAtTime(.001,t+.8);
    o.connect(g);g.connect(this.musicGain);o.start(t);o.stop(t+.85);}
   this.step++;
  };
  this.musicTimer=setInterval(tick,mode==='town'?330:240);tick();
 }
}
export const audio=new AudioEngine();
// 可見音量控制：右側 🔊 按鈕開面板（音效/音樂分開、靜音開關）。
export function mountAudioControls(){
 if(document.getElementById('audio-toggle'))return;
 const btn=document.createElement('button');btn.id='audio-toggle';btn.type='button';
 btn.textContent=audio.settings.muted?'🔇':'🔊';btn.setAttribute('aria-label','音量設定');
 btn.style.cssText='position:fixed;right:10px;bottom:228px;z-index:9;width:44px;height:44px;border-radius:50%;background:#16211cd9;border:1px solid #4a5f52;font-size:19px';
 const panel=document.createElement('div');panel.id='audio-panel';panel.hidden=true;
 panel.style.cssText='position:fixed;right:10px;bottom:280px;z-index:9;background:#182721f5;border:1px solid #c9a24a;border-radius:12px;padding:12px 14px;color:#fff;font-size:14px;display:grid;gap:8px';
 panel.style.display='none';panel.innerHTML='<label>音效 <input id="audio-sfx" type="range" min="0" max="100"></label><label>音樂 <input id="audio-music" type="range" min="0" max="100"></label><label><input id="audio-muted" type="checkbox"> 靜音</label>';
 document.body.append(btn,panel);
 const sfx=panel.querySelector<HTMLInputElement>('#audio-sfx')!;
 const music=panel.querySelector<HTMLInputElement>('#audio-music')!;
 const muted=panel.querySelector<HTMLInputElement>('#audio-muted')!;
 const sync=()=>{sfx.value=String(Math.round(audio.settings.sfx*100));music.value=String(Math.round(audio.settings.music*100));muted.checked=audio.settings.muted;btn.textContent=audio.settings.muted?'🔇':'🔊';};
 sync();
 btn.onclick=()=>{audio.unlock();panel.hidden=!panel.hidden;panel.style.display=panel.hidden?'none':'grid';audio.play('click');};
 sfx.oninput=()=>{audio.settings.sfx=clampVolume(Number(sfx.value)/100);audio.save();};
 music.oninput=()=>{audio.settings.music=clampVolume(Number(music.value)/100);audio.save();};
 muted.onchange=()=>{audio.setMuted(muted.checked);sync();};
 // 第一次點擊/按鍵啟動音訊（自動播放限制）
 const unlock=()=>audio.unlock();
 window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
 document.addEventListener('click',e=>{if((e.target as HTMLElement).closest('button'))audio.play('click');});
}

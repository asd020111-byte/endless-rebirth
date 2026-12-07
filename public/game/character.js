function appearance(){if(!meta.look||typeof meta.look!=='object')meta.look={hair:0,armor:0,cape:0,skin:0};return meta.look}
const hairColors=['#513b39','#d8c29b','#a6b6dc','#b76a83'],armorColors=['#658aa9','#a65d69','#6b987d','#b49b62'],skinColors=['#f1c6a5','#d39b76','#98654e'];
function wardrobe(){let a=appearance();modal('紙娃娃 · 外觀工坊','<p>外觀獨立於裝備能力</p>'+(meta.job==='劍士'?'<canvas id="wardrobe-preview" width="80" height="80" role="img" aria-label="劍士目前外觀"></canvas><figure style="margin:8px 0"><img src="'+astralArt.url('swordsman-reference.png?v=016-approved-1')+'" width="120" height="160" alt="銀甲劍士"><figcaption>劍士護甲概念圖</figcaption></figure>':'')+[['hair','髮色',4],['armor','服裝染色',4],['cape','披風',3],['skin','膚色',3]].map(([k,n,m])=>'<button onclick="changeLook(\''+k+'\','+m+')">'+n+'：'+(a[k]+1)+' / '+m+'</button>').join('')+'<button onclick="closeM()">套用並返回戰鬥</button>');animateWardrobePreview()}
function changeLook(k,m){let a=appearance();a[k]=(a[k]+1)%m;save();wardrobe()}
function animateWardrobePreview() {
  const canvas = document.getElementById('wardrobe-preview');
  if (!canvas) return;
  const context = canvas.getContext('2d');
  const hero = { x: 40, y: 72, facing: 'south' };
  let previousFrame = -1;
  function render(time) {
    if (!canvas.isConnected || !paused) return;
    const frame = Math.floor(time / 180);
    if (frame !== previousFrame && astralArt.ready()) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      astralArt.hero(context, hero, 'idle', time / 1000, appearance());
      previousFrame = frame;
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}
function usesSwordsmanArt() {
  return meta.job === '劍士' && astralArt.ready();
}
function drawSwordsman() {
  if (!usesSwordsmanArt()) return false;
  if (p.deathAt !== undefined) return astralArt.hero(ctx, p, 'death', p.t - p.deathAt, appearance());
  if (p.t - p.hitAt < .195) return astralArt.hero(ctx, p, 'hit', p.t - p.hitAt, appearance());
  if (p.t - p.castAt < .32) return astralArt.hero(ctx, p, 'cast', p.t - p.castAt, appearance());
  if (p.t - p.swingAt < .23) return astralArt.hero(ctx, p, 'attack', p.t - p.swingAt, appearance());
  return astralArt.hero(ctx, p, p.moving ? 'walk' : 'idle', p.t, appearance());
}
function drawHero(){if(meta.job === '劍士'){drawSwordsman();return}drawCharacterFallback(p)}
function drawCharacterFallback(actor){let a=appearance(),x=actor.x,y=actor.y,bob=Math.sin(actor.t*10)*1.4;ctx.save();ctx.translate(x,y+bob);let rect=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(0,13,13,5,0,0,7);ctx.fill();if(a.cape){ctx.fillStyle=a.cape===1?'#794e91':'#b08b52';ctx.beginPath();ctx.moveTo(-7,-4);ctx.lineTo(7,-4);ctx.lineTo(13,15);ctx.lineTo(-13,15);ctx.fill()}rect(-7,6,5,9,'#344054');rect(2,6,5,9,'#344054');rect(-9,-5,18,14,armorColors[a.armor]);rect(-10,-5,4,8,'#d1c4a0');rect(6,-5,4,8,'#d1c4a0');rect(-7,-19,14,14,skinColors[a.skin]);rect(-8,-21,16,7,hairColors[a.hair]);rect(-8,-15,3,8,hairColors[a.hair]);rect(-4,-12,2,3,'#354359');rect(3,-12,2,3,'#354359');rect(-7,4,14,2,'#d7b879');drawWeapon(partyJobs.indexOf(meta.job));ctx.restore()}

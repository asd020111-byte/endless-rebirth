const astralArt = (() => {
  const script = new URL(document.currentScript.src);
  const root = new URL('.', script);
  const url = file => new URL(file, root).href;
  const load = file => Object.assign(new Image(), { src: url(file) });
  const ready = image => image.complete && image.naturalWidth > 0;
  let hero, atlas;
  const ground = load('forest.png');
  const monsters = load('monsters.png');
  const slash = load('slash.png');
  const magic = load('magic.png');
  const townsfolk = load('townsfolk.png');
  const spells = { flame: 0, lightning: 1, whirlwind: 2 };
  const dyes = {
    hair: [[36, 23, 8], [-14, 8, 39], [29, -10, 14]],
    skin: [[-25, -37, -42], [-58, -75, -76]],
    armor: [[48, -15, -4], [-14, 27, -7], [32, 17, -24]],
    cape: [[32, -7, 14], [45, 22, -24]],
  };
  const variants = new Map();
  const readyHero = () => Boolean(atlas && ready(hero));
  fetch(url('swordsman.json' + script.search), { cache: 'no-cache' }).then(response => {
    if (!response.ok) throw Error('HTTP ' + response.status);
    return response.json();
  }).then(data => {
    atlas = data.approved;
    if (!atlas?.revision) throw Error('Missing approved swordsman manifest');
    hero = load('swordsman-approved.png?v=' + atlas.revision);
    hero.addEventListener('error', () => console.error('Approved swordsman image failed to load'));
  }).catch(error => console.error('Approved swordsman manifest failed to load', error));

  function variant(frame, look) {
    const [x, y, width, height] = frame.rect;
    const key = [x, y, ...Object.keys(dyes).map(part => look[part] || 0)].join('/');
    if (variants.has(key)) return variants.get(key);
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(hero, x, y, width, height, 0, 0, width, height);
    const image = context.getImageData(0, 0, width, height);
    const { data } = image;
    let top = height;
    for (let row = 0; row < height; row++) {
      for (let col = Math.max(0, frame.pivot[0] - 11); col < Math.min(width, frame.pivot[0] + 12); col++) {
        const i = (row * width + col) * 4;
        if (data[i + 3] > 180 && data[i] > data[i + 2] + 15 && data[i] < 185) top = Math.min(top, row);
      }
    }
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const row = Math.floor(i / 4 / width), col = i / 4 % width;
      const nearHead = Math.abs(col - frame.pivot[0]) < 20 && row < top + 25;
      let part;
      if (nearHead && r > b + 22 && r < 205) part = 'hair';
      else if (nearHead && r > 166 && r > g + 12 && g > b + 8) part = 'skin';
      else if (row > top + 18 && b > r + 8 && b < 145) part = 'cape';
      else if (row > top + 23 && Math.abs(col - frame.pivot[0]) < 17 &&
        Math.max(r, g, b) - Math.min(r, g, b) < 28 && g > 68 && g < 199) part = 'armor';
      const tint = dyes[part]?.[look[part] - 1];
      if (tint) for (let channel = 0; channel < 3; channel++) data[i + channel] += tint[channel];
    }
    context.putImageData(image, 0, 0);
    if (variants.size >= 256) variants.delete(variants.keys().next().value);
    variants.set(key, canvas);
    return canvas;
  }

  return {
    url, ready: readyHero, metadata: () => atlas,
    terrain(ctx, x, y, width, height) {
      if (!ready(ground)) return false;
      ctx.fillStyle = ctx.createPattern(ground, 'repeat');
      ctx.fillRect(x, y, width, height);
      return true;
    },
    hero(ctx, actor, state, elapsed, look = {}, scale = atlas?.scale) {
      if (!readyHero()) return false;
      const substitute = atlas.missing[state];
      const animation = atlas.animations[substitute?.substitute || state] || atlas.animations.idle;
      const frames = animation.frames[actor.facing] || animation.frames.south;
      const index = Math.max(0, Math.floor(elapsed * 1000 / animation.ms));
      const frame = frames[substitute?.hold === 'last' ? frames.length - 1 :
        animation.loop ? index % frames.length : Math.min(index, frames.length - 1)];
      const [x, y, width, height] = frame.rect;
      const destination = [actor.x - frame.pivot[0] * scale, actor.y - frame.pivot[1] * scale,
        width * scale, height * scale];
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      if (Object.keys(dyes).some(part => look[part])) ctx.drawImage(variant(frame, look), ...destination);
      else ctx.drawImage(hero, x, y, width, height, ...destination);
      ctx.restore();
      return true;
    },
    monster(ctx, enemy) {
      if (!ready(monsters)) return false;
      const size = enemy.boss ? 74 : 40;
      ctx.drawImage(monsters, (enemy.boss ? 3 : enemy.type) * 48, 0, 48, 48,
        enemy.x - size / 2, enemy.y - size / 2, size, size);
      return true;
    },
    familiar(ctx, x, y, npc = false) {
      if (!ready(townsfolk)) return false;
      ctx.drawImage(townsfolk, npc ? 48 : 0, 0, 48, 48, x - 21, y - 25, 42, 42);
      return true;
    },
    spell(ctx, effect) {
      if (!ready(magic) || !Object.hasOwn(spells, effect.kind)) return false;
      const lifetime = Math.max(0, Math.min(1, effect.t / effect.duration));
      const size = effect.r * (2.4 - .6 * lifetime);
      ctx.save();
      ctx.globalAlpha = Math.min(1, lifetime * 2.5);
      ctx.drawImage(magic, spells[effect.kind] * 128, 0, 128, 128,
        effect.x - size / 2, effect.y - size * .68, size, size);
      ctx.restore();
      return true;
    },
    slash(ctx, effect) {
      if (!ready(slash)) return false;
      const progress = 1 - effect.t / .23;
      const size = effect.r * (1.6 + progress * .4);
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.rotate(effect.angle + progress * .7);
      ctx.globalAlpha = Math.max(0, Math.min(1, effect.t * 7));
      ctx.drawImage(slash, -size / 2, -size / 2, size, size);
      ctx.restore();
      return true;
    },
  };
})();

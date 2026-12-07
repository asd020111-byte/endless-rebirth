const attackAngles = { east: 0, south: Math.PI / 2, west: Math.PI, north: -Math.PI / 2 };
const enemySpeed = [42, 25, 75];

function tick(dt) {
  if (p.deathAt !== undefined) {
    p.t += dt;
    if (p.t - p.deathAt >= .5) returnTown(true);
    return;
  }
  if (meta.pendingSkills) {
    resolveSkill();
    if (paused) return;
  }
  if (auto && meta.autoChoices && p.hp < p.max * .4) drinkPotion();
  const initialHP = p.hp;
  p.hp = Math.min(p.max, p.hp + p.skills.回春 * .35 * dt);
  const before = new Map(en.map(enemy => [enemy, enemy.hp]));
  partyTick(dt);
  petTick(dt);
  petTeamTick(dt);
  awakeningTick(dt);

  advanceWaves(dt);
  moveHero(dt);
  advanceEnemies(dt);
  if (attack <= 0) strike();
  reportDamage(before);
  collectRewards();

  if (p.hp < initialHP && p.t - (p.hitAt ?? -1) > .28) p.hitAt = p.t;
  if (p.hp <= 0) {
    p.hp = 0;
    save();
    if (usesSwordsmanArt()) p.deathAt = p.t;
    else returnTown(true);
  } else if (p.xp >= p.lv * 5) {
    p.xp -= p.lv * 5;
    level();
  }
  fx = fx.filter(effect => (effect.t -= dt) > 0);
  p.numbers = (p.numbers || []).filter(number => (number.t -= dt) > 0);
}

function advanceWaves(dt) {
  p.t += dt;
  const wave = Math.floor(p.t / 90);
  if (wave > (p.bossWave || 0)) {
    p.bossWave = wave;
    en.push({ ...dungeonWorld.spawn(p, W, H), hp: (350 + wave * 180) * dungeons[stage].scale, type: 1, boss: true });
    say('星界守衛降臨！');
  }
  noticeTime -= dt;
  spawn -= dt;
  attack -= dt;
  if (spawn <= 0 && en.length < 100) {
    spawn = Math.max(.24, 1 - p.t / 400);
    const type = Math.floor(Math.random() * 3);
    en.push({ ...dungeonWorld.spawn(p, W, H), hp: ([18, 30, 12][type] + p.t / 30) * dungeons[stage].scale, type });
  }
}

function heroRange() {
  return 60 + p.skills.旋風 * 15 + (meta.job === '法師' ? 25 : 0);
}

function face(x, y) {
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'west' : 'east';
  return y < 0 ? 'north' : 'south';
}

function autoDirection() {
  let target = null, nearest = Infinity, avoidX = 0, avoidY = 0;
  for (const enemy of en) {
    if (enemy.hp <= 0) continue;
    const x = enemy.x - p.x, y = enemy.y - p.y, distance = Math.hypot(x, y);
    if (distance < nearest) {
      nearest = distance;
      target = enemy;
    }
    if (distance < 32) {
      const weight = (32 - distance) / Math.max(1, distance);
      avoidX -= x * weight;
      avoidY -= y * weight;
    }
  }
  let pickup = null, pickupDistance = Infinity;
  for (const item of loot) {
    const distance = dist(p, item);
    if (distance < pickupDistance) {
      pickupDistance = distance;
      pickup = item;
    }
  }
  if (nearest < 30 && (avoidX || avoidY)) return [avoidX, avoidY];
  if (pickup && pickupDistance < Math.min(225, nearest + 45)) return [pickup.x - p.x, pickup.y - p.y];
  if (!target) return [Math.cos(p.t * .8) * .5, Math.sin(p.t * .8) * .5];
  if (nearest > Math.max(36, heroRange() * .7)) return [target.x - p.x, target.y - p.y];
  return [0, 0];
}

function moveHero(dt) {
  let x = joy.x + Number(Boolean(keys.d || keys.arrowright)) - Number(Boolean(keys.a || keys.arrowleft));
  let y = joy.y + Number(Boolean(keys.s || keys.arrowdown)) - Number(Boolean(keys.w || keys.arrowup));
  if (auto && !x && !y) [x, y] = autoDirection();
  const move = (145 + stat('move') + p.skills.疾風 * 8) * dt / Math.max(1, Math.hypot(x, y));
  p.x += x * move;
  p.y += y * move;
  dungeonWorld.keepInside(p);
  p.moving = Boolean(x || y);
  if (p.moving) p.facing = face(x, y);
}

function advanceEnemies(dt) {
  const team = partyActors(), burn = stat('burn'), thorn = stat('thorn');
  const guard = Math.max(.2, 1 - (stat('guard') + p.skills.星盾 * 4) / 100);
  for (const enemy of en) {
    if (enemy.burn > 0) {
      enemy.burn -= dt;
      enemy.hp -= burn * dt;
    }
    const target = partyTarget(enemy, team);
    const distance = Math.max(1, dist(target, enemy));
    const move = enemySpeed[enemy.type] * (enemy.slow > 0 ? .55 : 1) * dt / distance;
    enemy.slow = Math.max(0, (enemy.slow || 0) - dt);
    enemy.x += (target.x - enemy.x) * move;
    enemy.y += (target.y - enemy.y) * move;
    if (distance < 21) {
      target.hp -= dt * (enemy.boss ? 20 : 8) * (target === p ? guard : target.job === 3 ? .5 : 1);
      if (target === p && thorn) enemy.hp -= dt * thorn;
    }
  }
}

function strike() {
  attack = (meta.job === '遊俠' ? .55 : .8) / (1 + stat('haste') / 100);
  const range = heroRange();
  const critical = Math.random() < stat('crit') / 100 ? 2 : 1;
  const damage = (12 + meta.gear * 3 + p.skills.火焰 * 5 + stat('power')) *
    critical * jobDamage() * supportMultiplier() * (1 + .05 * (meta.enchant || 0));
  if (meta.job === '召喚師') {
    const target = en.slice().sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (target) {
      target.hp -= damage * .7;
      fx.push({ x: target.x, y: target.y, r: 25, t: .3, color: '#91efb5' });
    }
  }
  const meteorRank = p.skills.流星;
  if (meteorRank && (p.strikes = (p.strikes || 0) + 1) % 3 === 0) {
    const target = en.find(enemy => enemy.hp > 0 && dist(p, enemy) < 150);
    if (target) {
      for (const enemy of en) if (dist(enemy, target) < 55) enemy.hp -= damage * meteorRank * .45;
      fx.push({ x: target.x, y: target.y, r: 55, t: .4, color: '#ffc17d' });
    }
  }

  const nearby = en.filter(enemy => dist(p, enemy) < range);
  const target = nearby.find(enemy => enemy.hp > 0);
  if (target) {
    p.facing = face(target.x - p.x, target.y - p.y);
    p.swingAt = p.t;
  }
  const angle = target && usesSwordsmanArt() ? attackAngles[p.facing] : undefined;
  fx.push({ x: p.x, y: p.y, r: range, t: .23, color: '#e9b75e', angle });
  if (target && p.skills.火焰) {
    fx.push({ x: target.x, y: target.y, r: 19, t: .27, duration: .27, kind: 'flame', color: '#ff8f4d' });
  }
  if (target && p.skills.旋風) {
    fx.push({ x: p.x, y: p.y, r: Math.min(range, 85), t: .29, duration: .29, kind: 'whirlwind', color: '#94e3d4' });
  }

  for (const enemy of nearby) enemy.hp -= damage * (enemy.boss ? 1 + p.skills.星刃 * .12 : 1);
  if (hasKeystone('nova')) for (const enemy of en) if (dist(p, enemy) < range * 1.5) enemy.hp -= damage * .25;
  for (const enemy of nearby) {
    if (p.skills.火焰) enemy.burn = 3;
    if (p.skills.旋風 || p.skills.冰環) enemy.slow = Math.max(enemy.slow || 0, .7 + p.skills.冰環 * .25);
    enchantHit(enemy);
  }
  if (stat('burn')) for (const enemy of nearby) enemy.burn = 3;
  const heal = stat('heal');
  if (heal) p.hp = Math.min(p.max, p.hp + heal);
  const chain = p.skills.雷電 + stat('chain');
  if (chain) {
    const targets = en.filter(enemy => dist(p, enemy) < 160).sort((a, b) => dist(p, a) - dist(p, b)).slice(0, chain);
    for (const enemy of targets) {
      enemy.hp -= 12;
      fx.push({ x: enemy.x, y: enemy.y, r: 25, t: .2, duration: .2, kind: 'lightning', color: '#8bdcff' });
    }
  }
}

function reportDamage(before) {
  for (const enemy of en) {
    const old = before.get(enemy);
    if (old !== undefined && old > enemy.hp && !enemy.justScaled) {
      const damage = Math.max(0, Math.min(old, old - enemy.hp));
      battleStats().damage += damage;
      enemy.floatDamage = (enemy.floatDamage || 0) + damage;
      if (enemy.floatDamage >= 1 && (p.t - (enemy.floatAt || 0) > .25 || enemy.hp <= 0)) {
        floatText(enemy.x, enemy.y, Math.round(enemy.floatDamage), '#ffe5a4');
        enemy.floatDamage = 0;
        enemy.floatAt = p.t;
      }
    }
    enemy.justScaled = false;
  }
}

function collectRewards() {
  en = en.filter(enemy => {
    if (enemy.hp > 0) return true;
    if (hasKeystone('echo')) {
      for (const other of en) if (other !== enemy && dist(enemy, other) < 45) other.hp -= 8;
    }
    p.kills++;
    awakeningProgress();
    harvestMonster(enemy);
    questProgress('kill');
    petXP();
    meta.totalKills = (meta.totalKills || 0) + 1;
    loot.push({ x: enemy.x, y: enemy.y, chest: enemy.boss || p.kills % 10 === 0, boss: !!enemy.boss });
    return false;
  });
  loot = loot.filter(item => {
    if (dist(p, item) > 24) return true;
    meta.gold += item.chest ? 10 : 1;
    p.xp += item.chest ? 5 : 1;
    adventure.collect(meta, item.boss);
    if (item.chest) {
      meta.shards += item.boss ? 5 : 1;
      questProgress('chest');
      if (item.boss) questProgress('boss');
      dropItem(item.boss);
      say('寶箱：金幣及新裝備');
      save();
    }
    return false;
  });
}

function draw(dt) {
  $('dungeon-view').hidden = inTown;
  if (inTown) {
    drawTown();
    return;
  }
  dungeonWorld.follow(p, W, H, dt);
  ctx.save();
  dungeonWorld.transform(ctx);
  dungeonWorld.drawTerrain(ctx, stage);
  for (const item of loot) {
    if (!dungeonWorld.visible(item)) continue;
    ctx.fillStyle = item.chest ? '#e5b24c' : '#64d8a0';
    ctx.fillRect(item.x - 4, item.y - 4, item.chest ? 12 : 7, item.chest ? 10 : 7);
  }
  for (const enemy of en) if (dungeonWorld.visible(enemy)) drawMonster(enemy);
  for (const effect of fx) if (dungeonWorld.visible(effect, effect.r + 12)) drawEffect(effect);
  drawParty();
  drawHero();
  drawPet();
  drawNumbers();
  ctx.restore();
  dungeonWorld.drawMap($('minimap'), p, en, stage);
  updateMapCoordinates();
  const time = Math.floor(p.t / 60) + ':' + String(Math.floor(p.t % 60)).padStart(2, '0');
  $('hud').textContent = `HP ${Math.ceil(p.hp)}/${p.max} · Lv.${p.lv} · XP ${p.xp}/${p.lv * 5} · 冒險 Lv.${meta.adventureLevel} · 金幣 ${meta.gold} · 星晶 ${meta.shards} · 擊殺 ${p.kills} · ${time}`;
  $('msg').textContent = noticeTime > 0 ? notice : `${meta.job}｜${dungeons[stage].name}`;
}

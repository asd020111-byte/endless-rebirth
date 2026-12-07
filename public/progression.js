const adventure = (() => {
  const skills = {
    火焰: { description: '提高基礎攻擊與灼燒', weight: 2 },
    旋風: { description: '擴大攻擊範圍與緩速', weight: 4 },
    雷電: { description: '追加連鎖打擊', weight: 3 },
    星盾: { description: '每級減少 4% 接觸傷害', max: 5, weight: 3 },
    流星: { description: '每第三次攻擊轟擊附近怪群', max: 5, weight: 4 },
    回春: { description: '每秒恢復少量生命', max: 5, weight: 2 },
    疾風: { description: '每級增加 8 點移速', max: 5, weight: 1 },
    冰環: { description: '攻擊命中後延長緩速', max: 5, weight: 2 },
    星刃: { description: '提高對首領的攻擊傷害', max: 5, weight: 2 },
  };
  const integer = (value, fallback = 0) => Number.isSafeInteger(value) && value >= 0 ? value : fallback;
  function ranks(saved = {}) {
    return Object.fromEntries(Object.entries(skills).map(([name, skill]) => [
      name, Math.min(skill.max ?? Infinity, Math.max(name === '火焰' ? 1 : 0, integer(saved?.[name]))),
    ]));
  }
  function options(ranks, hpRatio) {
    const score = name => skills[name].weight / (1 + ranks[name]) +
      (hpRatio < .55 && (name === '星盾' || name === '回春') ? 3 : 0);
    return Object.keys(skills).filter(name => ranks[name] < (skills[name].max ?? Infinity))
      .sort((a, b) => score(b) - score(a));
  }
  function collect(meta, boss) {
    meta.adventureXP += boss ? 8 : 1;
    while (meta.adventureXP >= meta.adventureLevel * 12) {
      meta.adventureXP -= meta.adventureLevel * 12;
      meta.adventureLevel++;
    }
  }
  return { skills, integer, ranks, options, collect };
})();

function progressionMenu() {
  modal('冒險進度與技能', `<p>冒險 Lv.${meta.adventureLevel} · XP ${meta.adventureXP}/${meta.adventureLevel * 12} · 星晶 ${meta.shards}</p>
    <p>拾取戰利品增加冒險經驗，寶箱另給星晶。角色等級提供技能與天賦點。</p>
    <button onclick="toggleAutoChoices()">自動選技能及喝藥 ${meta.autoChoices ? 'ON' : 'OFF'}</button>
    <button onclick="buyTrainingPotion()" ${!inTown || meta.shards < 3 ? 'disabled' : ''}>購買生命藥水 · 3 星晶</button>
    ${meta.pendingSkills ? '<button onclick="skillChoices()">使用待選技能點</button>' : ''}
    <button onclick="menu()">返回養成</button>`);
}

function toggleAutoChoices() {
  meta.autoChoices = !meta.autoChoices;
  save();
  progressionMenu();
}

function buyTrainingPotion() {
  if (!inTown || meta.shards < 3) return;
  meta.shards -= 3;
  meta.potions = (meta.potions || 0) + 1;
  save();
  progressionMenu();
}

function level() {
  p.lv++;
  meta.points++;
  meta.pendingSkills++;
  save();
  resolveSkill();
}

function resolveSkill() {
  if (auto && meta.autoChoices) choose(adventure.options(p.skills, p.hp / p.max)[0]);
  else skillChoices();
}

function skillChoices() {
  if (!meta.pendingSkills) return;
  modal('等級 ' + p.lv + ' · 選擇技能', adventure.options(p.skills, p.hp / p.max).map(name =>
    `<button onclick="choose('${name}')">${name} Lv.${p.skills[name] + 1}｜${adventure.skills[name].description}</button>`).join(''));
}

function choose(name) {
  if (!meta.pendingSkills || !adventure.options(p.skills, p.hp / p.max).includes(name)) return;
  p.skills[name]++;
  meta.pendingSkills--;
  save();
  closeM();
}

const saveKey = 'er01';
const baseJobs = ['劍士', '法師', '遊俠', '守護者', '召喚師', '暗影者'];

function fresh() {
  return {
    adventureLevel: 1, adventureXP: 0, shards: 0, pendingSkills: 0, autoChoices: false,
    gold: 0, gear: 0, points: 0, talents: {}, items: [], equipped: null,
    job: '劍士', stamp: Date.now(),
  };
}

function normalizeSave(source) {
  const data = { ...fresh(), ...source };
  const number = (value, fallback = 0) =>
    Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
  const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};

  for (const key of ['gold', 'gear', 'points', 'xp', 'guildXP']) data[key] = number(data[key]);
  data.level = Math.max(1, number(data.level, 1));
  data.stamp = number(data.stamp, Date.now());
  if (!baseJobs.includes(data.job)) data.job = '劍士';
  data.skills = adventure.ranks(data.skills);
  data.adventureLevel = Math.max(1, adventure.integer(data.adventureLevel, 1));
  for (const key of ['adventureXP', 'shards', 'pendingSkills']) data[key] = adventure.integer(data[key]);
  data.autoChoices = data.autoChoices === true;
  for (const key of ['talents', 'worn', 'materials', 'petBook', 'unlockedJobs']) data[key] = record(data[key]);
  data.items = Array.isArray(data.items) ? data.items
    .filter(item => item && typeof item === 'object' && typeof item.id === 'string')
    .map(item => ({
      ...item,
      tier: Math.min(3, number(item.tier)),
      affixes: (Array.isArray(item.affixes) ? item.affixes : [{ key: item.key, val: item.val }])
        .filter(affix => affix && typeof affix.key === 'string' && Number.isFinite(affix.val) && affix.val >= 0),
    })) : [];
  delete data.gen;
  delete data.life;
  return data;
}

function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (data && typeof data === 'object' && Number.isFinite(data.gold)) return normalizeSave(data);
  } catch {}
  return fresh();
}

function save() {
  if (p) {
    meta.level = p.lv;
    meta.xp = p.xp;
    meta.skills = { ...p.skills };
  }
  delete meta.gen;
  delete meta.life;
  meta.stamp = Date.now();
  try {
    localStorage.setItem(saveKey, JSON.stringify(meta));
    return true;
  } catch {
    return false;
  }
}

function saveMenu() {
  modal('存檔管理', `<p>自動保存永久養成；本局戰鬥不保存。離線收益上限 8 小時。</p>
    <button onclick="say(save()?'已保存':'瀏覽器禁止存檔');closeM()">立即保存</button>
    <button onclick="exportSave()">匯出 JSON</button>
    <label>匯入存檔 <input type="file" accept=".json" onchange="importSave(this)"></label>
    <button onclick="closeM()">返回</button>`);
}

function exportSave() {
  save();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  link.download = 'endless-rebirth-save.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function importSave(input) {
  try {
    const data = JSON.parse(await input.files[0].text());
    if (!baseJobs.includes(data.job) || !['gold', 'gear'].every(key => Number.isFinite(data[key]) && data[key] >= 0)) {
      throw Error('Invalid save');
    }
    meta = normalizeSave(data);
    inTown = true;
    stage = 0;
    townPos = null;
    reset();
    clearInput();
    save();
    closeM();
    say('匯入成功');
  } catch {
    alert('存檔格式錯誤');
  }
}

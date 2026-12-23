// 슬라이더로 고친 값의 저장. 처음 값과 달라진 것만 브라우저에 남겨 두어, 새로고침해도 그대로이고 언제든 되돌릴 수 있습니다

const SAVE_KEY = 'jc-projectile-lab.tune';
const SHELVES = {                             // 고칠 수 있는 값이 있는 곳과, 그 슬라이더 목록
  weapon: { items: WEAPONS, groups: WEAPON_KNOBS },
  enemy: { items: ENEMIES, groups: ENEMY_KNOBS },
  rule: { items: { all: RULES }, groups: RULE_KNOBS },
};
const BASE = Object.fromEntries(Object.entries(SHELVES).map(([shelf, { items }]) => [shelf, structuredClone(items)]));   // 처음 값

// 슬라이더 하나의 범위. 적에 따라 범위가 다른 칸이 있습니다.
const knobFor = (shelf, id, spec) => shelf === 'enemy' ? { ...spec, ...ENEMY_LIMITS[id]?.[spec.key] } : spec;

function tuned() {
  const out = {};
  for (const [shelf, { items, groups }] of Object.entries(SHELVES))
    for (const [id, item] of Object.entries(items))
      for (const { key } of groups.flatMap(g => g.knobs))
        if (item[key] !== BASE[shelf][id][key]) ((out[shelf] ??= {})[id] ??= {})[key] = item[key];
  return out;
}

function saveTune() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(tuned())); } catch {}
}

function loadTune() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)) ?? {}; } catch {}
  for (const [shelf, { items, groups }] of Object.entries(SHELVES))
    for (const [id, item] of Object.entries(items))
      for (const spec of groups.flatMap(g => g.knobs)) {
        const kept = saved[shelf]?.[id]?.[spec.key];
        if (kept === undefined || typeof kept !== typeof item[spec.key]) continue;
        const { min, max } = knobFor(shelf, id, spec);
        item[spec.key] = typeof kept === 'number' ? clamp(kept, min, max) : kept;
      }
}
loadTune();

// 설계 패널: 왼쪽 목록에서 고른 무기나 적의 값을 오른쪽 슬라이더로 보여 주고, 움직이면 게임에 바로 반영합니다

const DESKS = {                               // 방마다 고치는 값
  weapons: { shelf: 'weapon', title: '무기 설계', one: '이 무기 기본값으로', all: '무기 모두 기본값으로', tip: '바꾼 값은 바로 적용되고, 본 게임에도 쓰입니다.' },
  enemies: { shelf: 'enemy', title: '적 설계', one: '이 적 기본값으로', all: '적 모두 기본값으로', tip: '바꾼 값은 바로 적용되고, 본 게임에도 쓰입니다.' },
  game: { shelf: 'rule', title: '판 설계', one: '규칙 기본값으로', all: '무기와 적까지 전부', tip: '바꾼 값은 바로 적용됩니다. 여기에 마우스가 있는 동안에는 싸움이 멈춥니다.' },
};
const desk = { room: '', shelf: '', id: '', old: '', slide: 1 };   // 패널이 보여 주는 것. slide는 그림이 미끄러져 들어온 정도(0~1)
const itemOf = (shelf, id) => shelf === 'rule' ? RULES : SHELVES[shelf].items[id];
const changed = (shelf, id) => SHELVES[shelf].groups.some(g => g.knobs.some(({ key }) => itemOf(shelf, id)[key] !== BASE[shelf][id][key]));

const put = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };   // 달라졌을 때만 고쳐 씁니다

/* ───────── 작은 그림들 ─────────
   목록, 패널, 상태 띠의 그림판입니다. 크기나 색이 바뀌면 바로 따라가도록 매 프레임 다시 그리지만, 그림은 가만히 있습니다. */
let icons = [];
function sketch(c, draw) {                    // 그림판을 또렷하게 맞추고, 가운데를 (0, 0)으로 놓고 그립니다
  const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (!w || !h) return;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(dpr, 0, 0, dpr, c.width / 2, c.height / 2);
  draw(g, w, h);
}
const addIcon = (host, shelf, id, dark) => icons.push({ canvas: host.querySelector('canvas'), host, shelf, id, dark });
function drawIcons() {
  for (const { canvas, host, shelf, id, dark } of icons) sketch(canvas, (g, w, h) => {
    const colors = !dark || host.ariaPressed === 'true' ? {} : { ink: DAY.white, paper: host.matches(':hover') ? DAY.ink : COLOR.black };
    withPen(colors, () => {
      const k = shelf === 'weapon' ? Math.min(w / 160, h / 64) : clamp(ENEMIES[id].radius / 22, 0.75, 1.5) * h * 0.37 / 20;
      g.scale(k, k);
      shelf === 'weapon' ? gunSide(g, id) : portrait(g, id);
    });
  });
}
const portrait = (g, type) => foeArt(g, type);

/* ───────── 왼쪽 목록 ───────── */
function buildList(shelf) {
  icons = [];
  $('list').replaceChildren(...Object.entries(SHELVES[shelf].items).map(([id, item], i) => {
    const b = document.createElement('button');
    b.dataset.id = id;
    b.innerHTML = `<kbd>${'1234567890-='[i] ?? ''}</kbd><canvas></canvas><span>${item.name}</span>`;
    b.addEventListener('click', () => pick(id));
    addIcon(b, shelf, id, true);
    return b;
  }));
}
function markList() {
  for (const b of $('list').children) {
    b.ariaPressed = String(b.dataset.id === desk.id);
    b.classList.toggle('changed', changed(desk.shelf, b.dataset.id));
  }
}

// 목록에서 하나를 고릅니다. 측정값은 처음부터 다시 셉니다.
function pick(id) {
  if (desk.shelf === 'weapon') {
    lab.weapon = id;
    equip(id);
  } else {
    lab.enemy = id;
    callEnemies();
  }
  Object.assign(tally, { fired: 0, hit: 0, hurt: 0, log: [], lives: [] });
  showDesk(id);
}

/* ───────── 오른쪽 패널 ───────── */
const ROSTER = [                              // 본 게임의 패널에만 있는 묶음: 연구실의 값 가운데 판을 짜는 데 쓰는 것
  { title: '나오는 적', knobs: Object.entries(ENEMIES).map(([id, d]) => ({ ...ENEMY_KNOBS.flatMap(g => g.knobs).find(k => k.key === 'count'), from: 'enemy', id, label: d.name, tip: '한 판에 나오는 수입니다. 바꾸면 처음부터 다시 시작합니다.' })) },
  { title: '나오는 무기', knobs: WEAPON_IDS.map(id => ({ key: 'pool', from: 'weapon', id, label: WEAPONS[id].name, tip: '끄면 방에 놓이지 않습니다. 적이 든 것은 그대로 빼앗을 수 있습니다.' })) },
];
const racks = {};                             // 슬라이더 묶음. 한 번 만들어 두고 값만 바꿔 끼워서, 다른 것을 고르면 막대가 새 값으로 미끄러집니다
function buildRack(shelf) {
  const el = document.createElement('div'), knobs = [];
  for (const { title, knobs: specs } of shelf === 'rule' ? [...ROSTER, ...RULE_KNOBS] : SHELVES[shelf].groups) {
    const group = document.createElement('fieldset');
    group.className = 'rack';
    group.append(Object.assign(document.createElement('legend'), { textContent: title }));
    for (const spec of specs) {
      const knob = makeKnob(shelf, spec);
      knobs.push(knob);
      group.append(knob.el);
    }
    el.append(group);
  }
  return { el, knobs };
}

function makeKnob(shelf, spec) {
  const flag = spec.min === undefined, name = spec.label, el = document.createElement(flag ? 'label' : 'div');
  el.className = 'knob';
  el.innerHTML = `<span>${name}</span><span class="side"><button class="undo" title="기본값으로" aria-label="${name} 기본값으로">↺</button>${flag ? '<input type="checkbox">' : '<output></output>'}</span>`
    + (flag ? '' : `<div class="rail"><button class="nudge" aria-label="${name} 줄이기">◀</button><div class="track"><input type="range" aria-label="${name}"></div><button class="nudge" aria-label="${name} 늘리기">▶</button></div>`);
  const input = el.querySelector('input'), out = el.querySelector('output'), track = el.querySelector('.track');
  const from = spec.from ?? shelf, item = () => itemOf(from, spec.id ?? desk.id), base = () => BASE[from][spec.id ?? desk.id][spec.key];

  function show() {                           // 지금 고른 것의 값을 막대에 옮깁니다. 이 적에게 없는 값이면 감춥니다
    el.hidden = !(spec.key in item());
    if (el.hidden) return;
    const v = item()[spec.key], { min, max, step } = spec;
    if (flag) input.checked = v;
    else {
      Object.assign(input, { min, max, step, value: v });
      out.value = v;
      track.style.setProperty('--p', `${(v - min) / (max - min) * 100}%`);
      track.style.setProperty('--d', `${(base() - min) / (max - min) * 100}%`);
    }
    el.classList.toggle('changed', v !== base());
  }
  function set(v) {
    if (!flag) {
      const { min, max, step } = spec;
      v = +clamp(min + Math.round((v - min) / step) * step, min, max).toFixed(3);
    }
    if (item()[spec.key] === v) return;
    item()[spec.key] = v;
    show();
    retuned(spec.key);
  }

  el.addEventListener('pointerenter', () => hintKnob(spec.tip));
  el.addEventListener('focusin', () => hintKnob(spec.tip));
  el.querySelector('.undo').addEventListener('click', e => { e.preventDefault(); set(base()); });
  if (flag) input.addEventListener('change', () => set(input.checked));
  else {
    input.addEventListener('input', () => set(input.valueAsNumber));
    input.addEventListener('pointerdown', () => track.classList.add('drag'));
    for (const type of ['pointerup', 'pointercancel', 'blur']) input.addEventListener(type, () => track.classList.remove('drag'));
    el.querySelectorAll('.nudge').forEach((b, i) => holdable(b, () => set(item()[spec.key] + (i ? 1 : -1) * spec.step)));
  }
  return { el, show };
}

// 누르고 있으면 점점 빨리 되풀이되는 단추
function holdable(b, act) {
  let timer = 0;
  const stop = () => clearTimeout(timer);
  const again = wait => { act(); timer = setTimeout(again, wait, Math.max(18, wait * 0.8)); };
  b.addEventListener('pointerdown', e => {
    if (e.button) return;
    act();
    timer = setTimeout(again, 350, 90);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(type, stop);
  b.addEventListener('click', e => { if (!e.detail) act(); });   // 키보드로 누른 경우
}

// 방에 들어올 때 그 방의 패널을 폅니다.
function openDesk(name) {
  const { shelf, title, one, all } = DESKS[name];
  Object.assign(desk, { room: name, shelf, id: '' });
  $('panelTitle').textContent = title;
  $('undoItem').textContent = one;
  $('undoShelf').textContent = all;
  hintKnob();
  racks[shelf] ??= buildRack(shelf);
  $('knobs').replaceChildren(racks[shelf].el);
  $('knobs').scrollTop = 0;
  showDesk(shelf === 'rule' ? 'all' : shelf === 'weapon' ? lab.weapon : lab.enemy);
}

function showDesk(id = desk.id) {
  const fresh = id !== desk.id, item = itemOf(desk.shelf, id);
  if (fresh) {
    Object.assign(desk, { old: desk.id, id, slide: desk.id ? 0 : 1 });
    tween(desk, { slide: 1 }, 0.3, Ease.expoOut, { line: 'ui' });
    $('itemName').textContent = item.name ?? '규칙';
    $('itemNote').textContent = item.note ?? '이번 판의 조건을 정합니다.';
  }
  racks[desk.shelf].knobs.forEach(k => k.show());
  for (const group of racks[desk.shelf].el.children) group.hidden = [...group.children].slice(1).every(el => el.hidden);
  retuned();
}

// 값이 바뀐 뒤: 저장하고, 요약과 방에 알립니다.
function retuned(key) {
  if (key) {
    saveTune();
    room.tuned?.(key);
  }
  $('undoItem').disabled = !changed(desk.shelf, desk.id);
  $('undoShelf').disabled = desk.shelf === 'rule' ? !Object.keys(tuned()).length : !Object.keys(SHELVES[desk.shelf].items).some(id => changed(desk.shelf, id));
  if (desk.shelf !== 'rule') markList();
  const facts = FACTS[desk.shelf](itemOf(desk.shelf, desk.id));
  while ($('facts').children.length < facts.length) $('facts').insertAdjacentHTML('beforeend', '<div><dt></dt><dd><b></b></dd></div>');
  facts.forEach(([name, value], i) => {
    const el = $('facts').children[i];
    el.querySelector('dt').textContent = name;
    put(el.querySelector('b'), value);
  });
}

const ro = word => { const end = (word.charCodeAt(word.length - 1) - 0xac00) % 28; return word + (end && end !== 8 ? '으로' : '로'); };   // 받침이 없거나 ㄹ이면 '로'
const seconds = v => `${+v.toFixed(v < 1 ? 2 : 1)}초`;
const FACTS = {                               // 여러 슬라이더를 합친 결과 세 가지
  weapon: w => [
    ['초당 위력', Math.round(w.damage * (w.pellets ?? 1) / (w.fireEvery + (w.draw ?? 0)))],
    ['다 쓸 때까지', w.damage * (w.pellets ?? 1) * w.ammo],
    w.stun ? ['기절', seconds(w.stun)] : ['다 쓰는 시간', seconds(w.ammo * (w.fireEvery + (w.draw ?? 0)))],
  ],
  enemy: e => {
    const w = WEAPONS[lab.weapon] ?? BARE;
    return [
      [ro(w.name), w === BARE ? '붙잡기' : w.damage ? `${Math.ceil(e.hp / (w.damage * (w.pellets ?? 1)))}번` : '못 죽임'],
      ['걸음', e.speed ? `나의 ${+(e.speed / Math.max(1, RULES.speed)).toFixed(1)}배` : '제자리'],
      e.aim ? ['겨누는 시간', seconds(e.aim)] : e.windup ? ['준비 시간', seconds(e.windup)] : ['공격', '찌르기'],
    ];
  },
  rule: () => [
    ['적', `${headcount()}명`],
    ['웨이브마다', `${Math.round(headcount() / Math.max(1, planWaves().length))}명쯤`],
    ['무기', `${WEAPON_IDS.filter(id => WEAPONS[id].pool).length}개`],
  ],
};

// 검은 띠의 설명. 마우스가 올라간 슬라이더를 풀어 말합니다.
const hintKnob = (text = DESKS[desk.room].tip) => put($('tip').firstElementChild, text);
$('knobs').addEventListener('pointerleave', () => hintKnob());

// 본 게임에서는 패널에 마우스가 있는 동안 싸움을 멈춰 둡니다. 고치다가 맞지 않습니다.
let tuning = false;
$('panel').addEventListener('pointerenter', () => { tuning = true; });
$('panel').addEventListener('pointerleave', () => {
  tuning = false;
  if (scene === 'game' && !battle.fresh && !over && !paused) thaw();
});
const frozenByPanel = () => tuning && scene === 'game' && !battle.fresh && !over;

/* ───────── 기본값으로 ───────── */
function restore(shelf, id) {
  for (const { key } of SHELVES[shelf].groups.flatMap(g => g.knobs)) if (key in BASE[shelf][id]) itemOf(shelf, id)[key] = BASE[shelf][id][key];
}
function restored() {
  saveTune();
  for (const { key } of SHELVES[desk.shelf].groups.flatMap(g => g.knobs)) room.tuned?.(key);
  showDesk();
}
$('undoItem').addEventListener('click', () => { restore(desk.shelf, desk.id); restored(); });

let sure = 0;                                 // 전부 되돌리는 단추는 한 번 더 물어봅니다
$('undoShelf').addEventListener('click', e => {
  const b = e.currentTarget, ask = () => { clearTimeout(sure); sure = 0; b.textContent = DESKS[desk.room].all; };
  if (!sure) {
    b.textContent = '정말 되돌릴까요?';
    sure = setTimeout(ask, 3000);
    return;
  }
  ask();
  for (const shelf of desk.shelf === 'rule' ? Object.keys(SHELVES) : [desk.shelf]) for (const id of Object.keys(SHELVES[shelf].items)) restore(shelf, id);
  restored();
});

// 흰 칸의 큰 그림. 고르면 앞의 것이 밀려 나가고 새것이 들어온 뒤, 가만히 있습니다.
function drawPlate() {
  if (!DESKS[scene]) return;
  sketch($('plate'), (g, w) => {
    const figure = (id, x) => {
      if (!id) return;
      const k = desk.shelf === 'weapon' ? 1.22 : desk.shelf === 'enemy' ? Math.min(2.3, ENEMIES[id].radius / 20 * 1.6) : 1.9;   // 크기 슬라이더를 움직이면 적의 그림도 커집니다
      g.save();
      g.translate(w * (desk.shelf === 'weapon' ? 0.14 : 0.27) + x * w, -7);
      g.scale(k, k);
      desk.shelf === 'weapon' ? gunSide(g, id) : desk.shelf === 'enemy' ? portrait(g, id) : heroArt(g, 'knife');
      g.restore();
    };
    if (desk.slide < 1) figure(desk.old, -desk.slide);
    figure(desk.id, 1 - desk.slide);
  });
}

// 설계 패널: 왼쪽 목록에서 고른 무기나 적의 값을 오른쪽 슬라이더로 보여 주고, 움직이면 게임에 바로 반영합니다

const DESKS = {                               // 방마다 고치는 값
  weapons: { shelf: 'weapon', title: '무기 설계', one: '이 무기 기본값으로', all: '무기 모두 기본값으로', tip: '바꾼 값은 바로 적용되고, 본 게임에도 쓰입니다.' },
  enemies: { shelf: 'enemy', title: '적 설계', one: '이 적 기본값으로', all: '적 모두 기본값으로', tip: '바꾼 값은 바로 적용되고, 본 게임에도 쓰입니다.' },
  brief: { shelf: 'rule', title: '판 설계', one: '규칙 기본값으로', all: '무기와 적까지 전부', tip: '무기와 적은 각자의 연구실에서 고칩니다.' },
};
const desk = { room: '', shelf: '', id: '', old: '', slide: 1, t: 0 };   // 패널이 보여 주는 것. slide는 그림이 미끄러져 들어온 정도(0~1)
const itemOf = (shelf, id) => shelf === 'rule' ? RULES : SHELVES[shelf].items[id];
const changed = (shelf, id) => SHELVES[shelf].groups.some(g => g.knobs.some(({ key }) => itemOf(shelf, id)[key] !== BASE[shelf][id][key]));

// 값이 바뀐 글자를 톡 튀게 합니다.
const pop = (el, from = 1.45) => el.animate({ transform: [`scale(${from})`, 'none'] }, { duration: 340, easing: CURVE.backOut });
function put(el, text, bounce = true) {
  if (el.textContent === String(text)) return;
  el.textContent = text;
  if (bounce) pop(el);
}

/* ───────── 작은 그림들 ─────────
   목록, 지시서, 패널, 상태 띠의 그림판입니다. 매 프레임 다시 그려서 살아 움직입니다. */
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
function addIcon(host, shelf, id, dark) {     // 마우스를 올리거나 고르면 튀어 오릅니다
  const o = { canvas: host.querySelector('canvas'), host, shelf, id, dark, grow: 0, angle: 0 };
  tween(o, { grow: 1 }, 0.6, Ease.backOut, { line: 'ui', delay: 0.25 + icons.length * 0.025 });
  host.addEventListener('pointerenter', () => kickIcon(o));
  icons.push(o);
  return o;
}
function kickIcon(o) {
  Object.assign(o, { grow: 0.6, angle: -0.5 });
  tween(o, { grow: 1, angle: 0 }, 0.7, Ease.elasticOut, { line: 'ui' });
}
function drawIcons() {
  for (const o of icons) sketch(o.canvas, (g, w, h) => {
    const lit = o.host.ariaPressed === 'true', live = lit || o.host.matches(':hover');
    withPen(o.dark && !lit ? { ink: DAY.white, paper: live ? '#444444' : DAY.black } : {}, () => {
      const k = Math.max(0, o.grow);
      if (o.shelf === 'weapon') {
        g.scale(k * Math.min(w / 160, h / 64), k * Math.min(w / 160, h / 64));
        g.rotate(o.angle);
        gunSide(g, o.id);
      } else {
        const size = clamp(ENEMIES[o.id].radius / 22, 0.75, 1.5) * h * 0.37 / 20;
        g.scale(k * size, k * size);
        portrait(g, o.id, live ? desk.t : 0, o.angle);
      }
    });
  });
}
// 적의 초상: 이쪽저쪽을 둘러보며, 가끔 공격을 벼릅니다.
function portrait(g, type, t, tilt = 0) {
  const wind = clamp(Math.sin(t * 1.7) * 3 - 2, 0, 1);
  foeArt(g, type, { angle: Math.sin(t * 0.9) * 0.35 + tilt, t, step: t * 5, wind, guard: (ENEMIES[type].guard ?? 0) * DEG });
}

/* ───────── 왼쪽 목록 ───────── */
function buildList(shelf) {
  icons = [];
  $('list').replaceChildren(...Object.entries(SHELVES[shelf].items).map(([id, item], i) => {
    const b = document.createElement('button');
    b.dataset.id = id;
    b.style.setProperty('--i', i);
    b.innerHTML = `<kbd>${(i + 1) % 10}</kbd><canvas></canvas><span>${item.name}</span>`;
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
  const o = icons.find(o => o.id === id);
  if (o) kickIcon(o);
}

/* ───────── 오른쪽 패널 ───────── */
const racks = {};                             // 슬라이더 묶음. 한 번 만들어 두고 값만 바꿔 끼워서, 다른 것을 고르면 막대가 새 값으로 미끄러집니다
function buildRack(shelf) {
  const el = document.createElement('div'), knobs = [];
  for (const { title, knobs: specs } of SHELVES[shelf].groups) {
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
  const item = () => itemOf(shelf, desk.id), base = () => BASE[shelf][desk.id][spec.key];

  function show() {                           // 지금 고른 것의 값을 막대에 옮깁니다. 이 적에게 없는 값이면 감춥니다
    el.hidden = !(spec.key in item());
    if (el.hidden) return;
    const v = item()[spec.key], { min, max, step } = knobFor(shelf, desk.id, spec);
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
      const { min, max, step } = knobFor(shelf, desk.id, spec);
      v = +clamp(min + Math.round((v - min) / step) * step, min, max).toFixed(3);
    }
    if (item()[spec.key] === v) return;
    item()[spec.key] = v;
    if (out) pop(out, 1.25);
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
    el.querySelectorAll('.nudge').forEach((b, i) => holdable(b, () => set(item()[spec.key] + (i ? 1 : -1) * knobFor(shelf, desk.id, spec).step)));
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
    Object.assign(desk, { old: desk.id, id, slide: 0 });
    tween(desk, { slide: 1 }, 0.55, Ease.backOut, { line: 'ui' });
    $('itemName').textContent = item.name ?? '규칙';
    $('itemNote').textContent = item.note ?? '이번 판의 조건을 정합니다.';
    for (const el of [$('itemName'), $('itemNote')]) el.animate({ transform: ['translateX(70px)', 'none'], opacity: [0, 1] }, { duration: 420, easing: CURVE.expoOut });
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
    if (desk.shelf === 'rule') showBrief();
  }
  $('undoItem').disabled = !changed(desk.shelf, desk.id);
  $('undoShelf').disabled = desk.shelf === 'rule' ? !Object.keys(tuned()).length : !Object.keys(SHELVES[desk.shelf].items).some(id => changed(desk.shelf, id));
  if (desk.shelf !== 'rule') markList();
  const facts = FACTS[desk.shelf](itemOf(desk.shelf, desk.id));
  while ($('facts').children.length < facts.length) $('facts').insertAdjacentHTML('beforeend', '<div><dt></dt><dd><b></b></dd></div>');
  facts.forEach(([name, value], i) => {
    const el = $('facts').children[i];
    el.querySelector('dt').textContent = name;
    put(el.querySelector('b'), value, 1.2);
  });
}

const ro = word => { const end = (word.charCodeAt(word.length - 1) - 0xac00) % 28; return word + (end && end !== 8 ? '으로' : '로'); };   // 받침이 없거나 ㄹ이면 '로'
const seconds = v => `${+v.toFixed(v < 1 ? 2 : 1)}초`;
const FACTS = {                               // 여러 슬라이더를 합친 결과 세 가지
  weapon: w => [
    ['초당 위력', Math.round(w.damage * w.pellets / w.fireEvery)],
    ['한 통 위력', w.damage * w.pellets * w.ammo],
    ['비우는 시간', seconds(w.ammo * w.fireEvery)],
  ],
  enemy: e => {
    const w = WEAPONS[lab.weapon];
    return [
      [ro(w.name), `${Math.ceil(e.hp / (w.damage * w.pellets))}발`],
      ['걸음', e.speed ? `나의 ${+(e.speed / Math.max(1, RULES.speed)).toFixed(1)}배` : '제자리'],
      e.bulletSpeed ? ['총알이 닿기까지', seconds((e.range ?? 300) / e.bulletSpeed)] : ['공격', { lunge: '덮치기', bash: '방패로 치기', fuse: '자폭', bite: '물기' }[e.attack]],
    ];
  },
  rule: () => [
    ['적', `${headcount()}명`],
    ['웨이브마다', `${Math.round(headcount() / Math.max(1, planWaves().length))}명쯤`],
    ['무기', `${WEAPON_IDS.filter(id => WEAPONS[id].pool).length}자루`],
  ],
};

// 검은 띠의 설명. 마우스가 올라간 슬라이더를 풀어 말합니다.
function hintKnob(text = DESKS[desk.room].tip) {
  const el = $('tip').firstElementChild;
  if (el.textContent === text) return;
  el.textContent = text;
  el.animate({ transform: ['translateX(18px)', 'none'], opacity: [0, 1] }, { duration: 220, easing: CURVE.expoOut });
}
$('knobs').addEventListener('pointerleave', () => hintKnob());

/* ───────── 기본값으로 ───────── */
function restore(shelf, id) {
  for (const { key } of SHELVES[shelf].groups.flatMap(g => g.knobs)) if (key in BASE[shelf][id]) itemOf(shelf, id)[key] = BASE[shelf][id][key];
}
function restored() {
  saveTune();
  for (const { key } of SHELVES[desk.shelf].groups.flatMap(g => g.knobs)) room.tuned?.(key);
  if (desk.shelf === 'rule') showBrief();
  showDesk();
}
$('undoItem').addEventListener('click', () => { restore(desk.shelf, desk.id); restored(); });

let sure = 0;                                 // 전부 되돌리는 단추는 한 번 더 물어봅니다
$('undoShelf').addEventListener('click', e => {
  const b = e.currentTarget, ask = () => { clearTimeout(sure); sure = 0; b.textContent = DESKS[desk.room].all; };
  if (!sure) {
    b.textContent = '정말 되돌릴까요?';
    pop(b, 1.15);
    sure = setTimeout(ask, 3000);
    return;
  }
  ask();
  for (const shelf of desk.shelf === 'rule' ? Object.keys(SHELVES) : [desk.shelf]) for (const id of Object.keys(SHELVES[shelf].items)) restore(shelf, id);
  restored();
});

// 흰 칸의 큰 그림. 고르면 앞의 것이 밀려 나가고 새것이 들어옵니다. 무기는 실제로 쏘는 대로 튕깁니다.
function drawPlate(dt) {
  desk.t += dt;
  if (!DESKS[scene]) return;
  sketch($('plate'), (g, w, h) => {
    g.strokeStyle = '#ececec';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = -w / 2 + (desk.t * 8 % 22); x < w / 2; x += 22) { g.moveTo(x, -h / 2); g.lineTo(x, h / 2); }
    for (let y = -h / 2 + 11; y < h / 2; y += 22) { g.moveTo(-w / 2, y); g.lineTo(w / 2, y); }
    g.stroke();
    const figure = (id, x) => {
      if (!id) return;
      g.save();
      g.translate(w * (desk.shelf === 'weapon' ? 0.14 : 0.27) + x * w, -7);
      if (desk.shelf === 'weapon') {
        g.translate(-player.jolt.x * 1.4, 0);
        g.rotate(Math.sin(desk.t * 1.6) * 0.025 - player.jolt.x * 0.006);
        g.scale(1.22, 1.22);
        gunSide(g, id);
      } else if (desk.shelf === 'enemy') {
        const k = Math.min(2.3, ENEMIES[id].radius / 20 * 1.6);   // 크기 슬라이더를 움직이면 그림도 커집니다
        g.scale(k, k);
        portrait(g, id, desk.t);
      } else {
        const beat = desk.t / 1.3, gun = WEAPON_IDS[Math.floor(beat) % WEAPON_IDS.length];
        g.scale(1.9, 1.9);
        heroArt(g, gun, { angle: Math.sin(desk.t * 0.8) * 0.3, out: Ease.backOut(Math.min(1, beat % 1 * 4)), spin: desk.t * 9 });
      }
      g.restore();
    };
    if (desk.slide < 1 && desk.old) figure(desk.old, -desk.slide);
    figure(desk.id, 1 - desk.slide);
  });
}

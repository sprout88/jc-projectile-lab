// 화면: 방 사이의 문, 지시서, 상태 띠, 웨이브 알림, 일시정지, 결과

let room = ROOMS.title, scene = 'title', paused = false;
const wait = ms => new Promise(done => setTimeout(done, ms));
function remember(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}
function recall(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

/* ───────── 방 옮기기 ─────────
   검은 판 하나가 덮이고, 뒤에서 방을 바꾼 다음, 그대로 지나갑니다. */
let going = false;
async function go(name) {
  if (going) return;
  going = true;
  release();
  $('shutter').className = 'on shut';
  await wait(calm.matches ? 0 : 220);
  enter(name);
  await wait(calm.matches ? 0 : 60);
  going = false;
  openShutter();
}
async function openShutter() {
  $('shutter').className = 'on';
  await wait(240);
  if (!going) $('shutter').className = '';
}

function enter(name) {
  scene = name;
  room = ROOMS[name];
  paused = false;
  document.body.dataset.scene = name;
  $('dropButton').title = name === 'game' ? '무기 버리기 (R)' : '장전 (R)';
  $('pause').hidden = $('result').hidden = true;
  $('banner').replaceChildren();
  icons = [];
  for (const b of $('tabs').children) b.dataset.go === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  resize();
  if (room.backdrop) playShow(); else { clearRoom(); room.open(); }
  if (DESKS[name]) {
    if (DESKS[name].shelf !== 'rule') buildList(DESKS[name].shelf);
    openDesk(name);
  }
  if (name === 'brief') buildBrief();
  if (name === 'weapons' || name === 'enemies') showTools();
  try { history.replaceState(null, '', '#' + (name === 'game' ? 'brief' : name)); } catch {}   // 새로고침해도 같은 방으로 돌아옵니다
}

/* ───────── 타이틀 ───────── */
$('hint').textContent = $('title').querySelector('menu button').dataset.hint;
for (const b of $('title').querySelectorAll('menu button')) for (const type of ['pointerenter', 'focus']) b.addEventListener(type, () => put($('hint'), b.dataset.hint));

/* ───────── 지시서 ───────── */
function buildBrief() {
  for (const [box, shelf, place] of [['briefEnemies', 'enemy', 'enemies'], ['briefWeapons', 'weapon', 'weapons']])
    $(box).replaceChildren(...Object.entries(SHELVES[shelf].items).map(([id, item]) => {
      const b = document.createElement('button');
      b.dataset.id = id;
      b.title = `${item.name} 고치러 가기`;
      b.innerHTML = '<canvas></canvas><span></span>';
      b.addEventListener('click', () => { lab[shelf] = id; go(place); });
      addIcon(b, shelf, id);
      return b;
    }));
  showBrief();
}
function showBrief() {
  if (scene !== 'brief') return;
  put($('briefTotal'), `${headcount()}명`);
  const none = !WEAPON_IDS.some(id => WEAPONS[id].pool);
  for (const b of $('briefEnemies').children) {
    const e = ENEMIES[b.dataset.id];
    put(b.lastChild, `${e.name} ${e.count}`);
    b.classList.toggle('out', !e.count);
  }
  for (const b of $('briefWeapons').children) {
    const w = WEAPONS[b.dataset.id];
    put(b.lastChild, w.name);
    b.classList.toggle('out', !w.pool && !none);
  }
  $('start').disabled = !headcount();
}
$('start').addEventListener('click', () => go('game'));

/* ───────── 연구실의 도구 ───────── */
function showTools() {
  for (const box of document.querySelectorAll('[data-lab]')) box.checked = lab[box.dataset.lab];
  put($('howMany').querySelector('b'), lab.n);
  put($('whichGun').querySelector('b'), WEAPONS[lab.weapon].name);
}
for (const box of document.querySelectorAll('[data-lab]')) box.addEventListener('change', () => {
  lab[box.dataset.lab] = box.checked;
  player.hp = RULES.hp;
});
$('howMany').querySelectorAll('button').forEach((b, i) => holdable(b, () => {
  const n = clamp(lab.n + (i ? 1 : -1), 1, 12);
  if (n === lab.n) return;
  lab.n = n;
  callEnemies();
  showTools();
}));
$('whichGun').querySelectorAll('button').forEach((b, i) => holdable(b, () => nextGun(i ? 1 : -1)));

// 연구실에서 앞뒤의 무기로 바꿉니다.
function nextGun(step) {
  const id = WEAPON_IDS[(WEAPON_IDS.indexOf(lab.weapon) + step + WEAPON_IDS.length) % WEAPON_IDS.length];
  if (scene === 'weapons') { pick(id); return; }
  lab.weapon = id;
  equip(id);
  showTools();
  retuned();                                  // 요약의 '몇 발에 쓰러지는지'가 달라집니다
}

/* ───────── 상태 띠 ───────── */
const vary = (el, key, v) => { if (el.style.getPropertyValue(key) !== String(v)) el.style.setProperty(key, v); };
const stamp = (t, digits = 0) => `${Math.floor(t / 60)}:${(digits ? (t % 60).toFixed(digits) : String(Math.floor(t % 60))).padStart(digits ? 3 + digits : 2, '0')}`;
let dps = 0;                                  // 연구실에서 마지막으로 잰 초당 피해

function hud() {
  if (room.backdrop) return;
  const w = WEAPONS[player.gun], s = player.swap;
  const busy = s ? s.t / s.time : player.load ? 1 - player.load / 0.7 : 0;

  sketch($('slot'), (g, width, height) => {   // 무기가 바뀌는 동안에는 비워 둡니다. 룰렛은 플레이어의 머리 위에서만 돕니다
    if (s) return;
    const k = Math.min(width / 160, height / 64);
    g.scale(k, k);
    withPen({ ink: DAY.white, paper: DAY.ink }, () => gunSide(g, player.gun));
  });
  put($('gunName'), s ? '교체' : w.name);

  const endless = room.endless?.();
  $('ammoBar').classList.toggle('busy', !!busy);
  $('ammoBar').classList.toggle('low', !busy && !endless && player.ammo <= w.ammo * 0.25);
  vary($('ammoBar'), '--k', busy || player.ammo / w.ammo);
  vary($('ammoBar'), '--n', w.ammo > 40 ? Math.ceil(w.ammo / 5) : w.ammo);
  put($('ammo'), s ? '–' : player.load ? '장전' : endless ? '무한' : `${player.ammo}/${w.ammo}`);
  $('hpBar').classList.toggle('low', player.hp <= Math.max(1, RULES.hp * 0.25));
  vary($('hpBar'), '--k', player.hp / RULES.hp);
  vary($('hpBar'), '--n', RULES.hp);
  put($('hp'), `${player.hp}/${RULES.hp}`);

  if (scene === 'game') {
    put($('wave'), `${Math.max(1, battle.at + 1)}/${battle.waves.length}`);
    put($('time'), stamp(over ? tally.time : clock));
    put($('left'), battle.left);
  } else {
    measure();
  }
}

// 연구실의 측정값. 초당 피해는 최근 3초의 평균이고, 쏘기를 멈추면 마지막 값을 남겨 둡니다.
function measure() {
  while (tally.log.length && tally.log[0].t < clock - 3) tally.log.shift();
  const log = tally.log;
  if (!tally.fired) dps = 0;
  else if (log.length && clock - log.at(-1).t < 0.5) dps = log.reduce((n, o) => n + o.damage, 0) / Math.max(1, clock - log[0].t);
  put($('dps'), Math.round(dps));
  put($('aimed'), `${tally.fired ? Math.min(100, Math.round(tally.hit / tally.fired * 100)) : 0}%`);
  put($('struck'), tally.hurt);
  put($('lasted'), tally.lives.length ? seconds(tally.lives.reduce((a, b) => a + b, 0) / tally.lives.length) : '–');
}

/* ───────── 웨이브 알림 ───────── */
function banner(title, sub, kind = '') {
  const strip = document.createElement('div');
  strip.className = `strip ${kind}`;
  strip.append(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('small'), { textContent: sub }));
  strip.addEventListener('animationend', e => { if (e.animationName === 'strip-out') strip.remove(); });
  $('banner').replaceChildren(strip);
}

/* ───────── 일시정지 ───────── */
function setPaused(on) {
  if (scene !== 'game' || over || going || paused === on) return;
  paused = on;
  $('pause').hidden = !on;
  release();
  if (on) $('pause').querySelector('button').focus({ focusVisible: false });
  else {                                      // 천천히 풀려서, 다시 겨눌 틈이 있습니다
    slow.k = 0.12;
    tween(slow, { k: 1 }, 0.9, Ease.expoIn, { line: 'ui' });
  }
}
$('pauseButton').addEventListener('click', () => setPaused(true));

/* ───────── 결과 ───────── */
const BEST_KEY = 'jc-projectile-lab.best';
const hash = text => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261).toString(36);

// 가장 빨리 이긴 시간. 무기나 적의 값을 고치면 다른 판으로 보고 따로 남깁니다. 이번 판 전의 기록을 돌려줍니다.
function keepBest(time) {
  let all = {};
  try { all = JSON.parse(recall(BEST_KEY)) ?? {}; } catch {}
  const key = hash(JSON.stringify(tuned())), before = all[key];
  if (time !== null && !(before <= time)) remember(BEST_KEY, JSON.stringify({ ...all, [key]: +time.toFixed(2) }));
  return before;
}

function showResult() {
  if (scene !== 'game' || !over || !$('result').hidden) return;
  const won = over === 'won', { time } = tally, before = keepBest(won ? time : null), record = won && !(before <= time);
  $('result').hidden = false;
  $('result').classList.toggle('lost', !won);
  $('verdict').textContent = won ? '승리' : '패배';
  $('summary').textContent = won ? `적 ${battle.total}명을 모두 쓰러뜨렸습니다.` : `웨이브 ${Math.max(1, battle.at + 1)}에서 쓰러졌습니다. 적이 ${battle.left}명 남았습니다.`;
  const best = record ? time : before;
  $('record').innerHTML = [
    ['시간', stamp(time, 1)],
    ['최고 기록', best ? stamp(best, 1) : '없음'],
    ['쓰러뜨린 적', `${tally.kills}명`],
    ['명중률', `${tally.fired ? Math.min(100, Math.round(tally.hit / tally.fired * 100)) : 0}%`],
    ['쓴 무기', `${tally.guns}자루`],
    ['맞은 횟수', `${tally.hurt}번`],
  ].map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
  const mark = won && !tally.hurt ? '한 대도 안 맞음' : record && before ? '신기록' : '';
  $('stamp').hidden = !mark;
  $('stamp').textContent = mark;
  won ? sound.won() : sound.lost();
  $('result').inert = true;                   // 쏘던 손가락이 단추를 눌러 버리지 않게 잠깐 막아 둡니다
  setTimeout(() => { $('result').inert = false; }, 600);
}

/* ───────── 단추 ───────── */
function setNight(on) {
  mood.night = on;
  remember('jc-projectile-lab.night', on ? '1' : '0');
  for (const b of document.querySelectorAll('[data-act=night]')) b.ariaPressed = String(on);
}
const ACTS = {
  night: () => setNight(!mood.night),
  sound: () => setMuted(!muted),
  resume: () => setPaused(false),
  retry: () => go('game'),
};
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (e.detail) e.target.closest('button, [type=checkbox]')?.blur();   // 마우스로 누른 뒤의 스페이스는 단추가 아니라 방아쇠입니다
  if (!b) return;
  sound.click();
  if (b.dataset.go) go(b.dataset.go);
  if (b.dataset.act) ACTS[b.dataset.act]();
});

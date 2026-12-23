// 입력: 키보드와 마우스, 그리고 터치. 여기서 적어 둔 상태를 게임이 읽어 갑니다

const held = new Set();                       // 누르고 있는 이동 키 (e.code)
const trigger = { held: false, tap: false };  // tap은 한 걸음보다 짧게 눌렀다 떼도 한 발은 나가게 합니다
const pointer = { x: 0, y: 0, at: { x: 0, y: 0 }, seen: false, inside: false, touch: false };   // 마우스가 가리키는 방 안의 자리와, 화면에서의 자리(at)
const stick = { on: false, x: 0, y: 0, aim: null };   // 터치: 걷는 방향(길이 1까지)과 겨누는 각도
const thumbs = { walk: null, aim: null };     // 터치: 왼쪽 절반에 댄 손가락은 걷기, 오른쪽 절반은 조준과 발사

function release() {
  held.clear();
  player.draw = 0;                            // 당기던 것은 쏘지 않고 거둡니다
  trigger.held = trigger.tap = false;
  guardDown();
  Object.assign(stick, { on: false, x: 0, y: 0, aim: null });
  thumbs.walk = thumbs.aim = null;
}
const planning = () => scene === 'game' && battle.standing;   // 적이 서서 기다리는 중
const fighting = () => !paused && !going && $('result').hidden && !(planning() && battle.setting);

/* ───────── 키보드 ───────── */
// 일시정지 메뉴. 화살표로 오르내립니다.
const menuButtons = () => paused ? [...$('pause').querySelectorAll('menu button')] : [];

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || going) return;
  const { target: at, code } = e, arrow = code.startsWith('Arrow'), control = at.matches?.('button, input');
  if (code in MOVE_KEYS) {
    if (arrow && at.type === 'range') return;   // 슬라이더에 있을 때의 화살표는 슬라이더의 것입니다
    const menu = menuButtons(), step = MOVE_KEYS[code][1], i = menu.indexOf(document.activeElement);
    if (menu.length && step) menu.at((i < 0 && step < 0 ? step : i + step) % menu.length).focus();   // 끝에서는 반대쪽 끝으로 넘어갑니다
    if (fighting() && !(e.repeat && planning())) held.add(code);   // 앞 웨이브부터 누르고 있던 키로는 시작하지 않습니다
    if (arrow) e.preventDefault();
    return;
  }
  if (code === 'Space' && !control) {
    if (fighting() && !e.repeat) tumble();
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (e.key === 'Shift' && fighting()) guardUp();
  const inLab = scene === 'weapons' || scene === 'enemies';
  if (code === 'Escape') {
    if (scene === 'game' && $('result').hidden) setPaused(!paused);
    else if (scene === 'game' && !$('result').inert) go('game');
  } else if (code === 'KeyM') ACTS.sound();
  else if (code === 'KeyI') ACTS.night();
  else if (code === 'KeyR' && fighting()) dropGun();
  else if (code === 'KeyF' && fighting()) hurl();
  else if (code === 'Enter' && !control) {
    if (!$('result').hidden && !$('result').inert) go('game');
  } else if (inLab && (code === 'KeyQ' || code === 'KeyE')) nextGun(code === 'KeyE' ? 1 : -1);
  else if (inLab && /^(Digit\d|Minus|Equal)$/.test(code)) {   // 열한 번째와 열두 번째는 0 옆의 -와 = 입니다
    const b = $('list').children[code === 'Minus' ? 10 : code === 'Equal' ? 11 : (+code[5] + 9) % 10];
    if (b) pick(b.dataset.id);
  }
});
addEventListener('keyup', e => {
  if (e.key === 'Meta') held.clear();         // 맥에서는 Cmd를 누른 동안 뗀 키의 소식이 오지 않습니다
  held.delete(e.code);
  if (e.key === 'Shift') guardDown();
});

// R: 본 게임에서는 무기를 내려놓고 빈손이 됩니다. 연구실에서는 탄약을 채웁니다.
function dropGun() {
  if (over || player.load) return;
  if (scene === 'game') { begin(); setDown(); }
  else if (player.ammo < armed().ammo) refill();
}
$('dropButton').addEventListener('pointerdown', () => { if (fighting()) dropGun(); });   // 걷는 엄지를 떼지 않고도 눌리도록 click을 기다리지 않습니다

$('throwButton').addEventListener('pointerdown', () => { if (fighting()) hurl(); });

$('guardButton').addEventListener('pointerdown', () => { if (fighting()) guardUp(); });
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('guardButton').addEventListener(type, guardDown);

/* ───────── 마우스 ───────── */
function spot(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / world.scale, y: (e.clientY - r.top) / world.scale };
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => { if (e.button === 2 && fighting()) guardUp(); });   // 왼쪽을 누른 채 눌러도 오도록 pointer가 아니라 mouse로 받습니다
addEventListener('mouseup', e => { if (e.button === 2) guardDown(); });
canvas.addEventListener('pointerdown', e => {
  document.activeElement?.blur();             // 이제부터 키는 슬라이더가 아니라 게임의 것입니다
  if (!fighting()) return;
  if (e.pointerType === 'touch') { touchDown(e); return; }
  if (e.button) return;
  Object.assign(pointer, { at: spot(e), seen: true, inside: true, touch: false });
  point();
  trigger.held = trigger.tap = true;
  canvas.setPointerCapture(e.pointerId);      // 누른 채 밖으로 나가도 계속 겨눕니다
});
$('stage').addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') { touchMove(e); return; }
  Object.assign(pointer, { at: spot(e), seen: true, inside: e.target === canvas, touch: false });
  point();
});
$('stage').addEventListener('pointerleave', () => { pointer.inside = false; });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
  if (e.pointerType === 'touch') touchUp(e); else if (!e.button) trigger.held = false;
});

/* ───────── 터치 ───────── */
function touchDown(e) {
  const at = spot(e), side = at.x < world.w / 2 ? 'walk' : 'aim';
  pointer.touch = true;
  if (thumbs[side]) return;
  thumbs[side] = { id: e.pointerId, x0: at.x, y0: at.y, x: at.x, y: at.y, at: performance.now() };
  if (side === 'aim') {                       // 톡 치면 그 자리로 한 발
    const to = toRoom(at);
    stick.aim = Math.atan2(to.y - player.y, to.x - player.x);
    trigger.held = trigger.tap = true;
  }
}
function touchMove(e) {
  for (const [side, t] of Object.entries(thumbs)) {
    if (t?.id !== e.pointerId) continue;
    Object.assign(t, spot(e));
    const dx = t.x - t.x0, dy = t.y - t.y0, far = Math.hypot(dx, dy);
    if (side === 'aim') { if (far > 14) stick.aim = Math.atan2(dy, dx); continue; }
    const k = far > 6 ? Math.min(1, far / 50) / far : 0;
    Object.assign(stick, { on: true, x: dx * k, y: dy * k });
  }
}
function touchUp(e) {
  if (thumbs.walk?.id === e.pointerId) {
    const t = thumbs.walk;
    const far = Math.hypot(t.x - t.x0, t.y - t.y0);
    if (performance.now() - t.at < 220 && (far > 24 || far < 6) && fighting()) tumble();   // 왼손 엄지를 짧게 튕기면 구르고, 톡 치면 숙여 피합니다
    thumbs.walk = null; Object.assign(stick, { on: false, x: 0, y: 0 }); }
  if (thumbs.aim?.id === e.pointerId) { thumbs.aim = null; trigger.held = false; }
}

// 창을 벗어나면 키를 뗀 것으로 치고, 본 게임은 멈춰 둡니다.
addEventListener('blur', () => { release(); setPaused(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); setPaused(true); } });

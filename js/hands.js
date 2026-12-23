// 끌어서 제압 (시제품, 적 연구실에서만): 누르면 붙잡고, 끄는 대로 상대의 몸이 끌려옵니다. 정해진 기술은 없고, 상대의 힘과 내가 끄는 힘이 더해진 결과만 있습니다

/* 붙잡힌 몸에는 세 가지 힘이 걸립니다. 길이는 모두 1 안팎입니다.
     pull   내가 끄는 힘. 손과 상대의 몸이 벌어진 만큼입니다
     force  상대가 스스로 쓰는 힘. 덤벼들던 순간이면 덤비던 쪽으로 크고, 그 밖에는 끌리는 반대쪽으로 버팁니다. 한 박자 늦게 따라오므로, 갑자기 반대로 끌면 버티던 힘이 오히려 나를 돕습니다
     tip    두 힘이 쌓여 중심이 쏠린 정도. 1을 넘으면 그쪽으로 넘어집니다
   옆으로 끌어 등 뒤를 잡으면 팔이 잠겨 방패가 되고, 같은 쪽으로 더 돌리면 팔이 꺾입니다. */
const HANDS = {
  tap: 0.16, still: 12,                       // 이보다 짧고 덜 끌었으면 잡은 것이 아니라 주먹입니다
  arm: 94, close: 36,                         // 팔이 닿는 끝, 손을 이만큼 품으로 당기면 눕힙니다
  gain: 3.9, settle: 2.4, brace: 6, late: 1.6,         // 중심이 쏠리는 빠르기, 되찾는 빠르기, 버티는 힘이 따라오는 빠르기(평소, 허를 찔렸을 때)
  turn: 2.2, behind: 1.35, crack: 1.7,        // 상대가 나를 향해 돌아서는 빠르기, 등 뒤로 치는 각도, 잠근 뒤 꺾이는 각도
  tire: 2.5, lock: 3.5,                       // 그냥 붙잡고, 잠근 채 버틸 수 있는 시간
};
const handsOn = () => scene === 'enemies' && lab.hands && !player.gun;

// 붙잡는 순간 상대가 쓰고 있던 힘
function forceOf(e) {
  const go = (size, a = e.angle) => ({ x: Math.cos(a) * size, y: Math.sin(a) * size });
  if (e.mode === 'dash') return go(1.7);
  if (e.mode === 'coil') return go(0.5 + e.wind * 0.6);
  if (e.open > clock) return go(1.2);
  if (e.mode === 'tired') return go(1.1 * clamp(e.clock / e.def.rest, 0, 1));
  if (e.rocked > clock) return go(1, Math.atan2(e.y - player.y, e.x - player.x));   // 주먹에 맞아 뒤로 휘청이는 중
  return go(0);
}
function seize(e) {
  const force = forceOf(e), v = e.mode === 'dash' ? e.def.dash * 0.5 : 0;
  player.hold = { e, t: 0, force, tip: { x: force.x * 0.15, y: force.y * 0.15 }, vx: Math.cos(e.angle) * v, vy: Math.sin(e.angle) * v, from: dragAt(), rel: { x: e.x - player.x, y: e.y - player.y }, far: 0, side: 0, turned: 0, near: 0 };
  Object.assign(e, { mode: 'pulled', wind: 0, stun: 0, daze: 0, flung: null, open: 0 });
  trigger.tap = false;
  sound.grip();
}
// 끌고 있는 자리. 누른 자리에서 얼마나 움직였는지만 봅니다.
const dragAt = () => ({ ...(thumbs.aim ?? pointer.at) });
function handSpot(h) {
  const now = dragAt(), dx = (now.x - h.from.x) / cam.k, dy = (now.y - h.from.y) / cam.k, x = h.rel.x + dx, y = h.rel.y + dy, far = Math.hypot(x, y) || 1, k = Math.min(1, HANDS.arm / far);
  h.far = Math.max(h.far, Math.hypot(dx, dy));
  return { x: x * k, y: y * k, far };         // 나를 기준으로 한 손의 자리
}

function runHold(dt) {
  const h = player.hold, { e } = h;
  h.t += dt;
  if (over || e.dead || e.mode !== 'pulled') { player.hold = null; if (e.mode === 'pulled') e.mode = ''; return; }
  const hand = handSpot(h);
  if (!trigger.held) { unhand(h); return; }
  if (h.t < HANDS.tap && h.far < HANDS.still) { h.from = h.far < 3 ? dragAt() : h.from; }
  const r = e.def.radius, px = player.x + hand.x - e.x, py = player.y + hand.y - e.y, stretch = Math.min(1, 55 / (Math.hypot(px, py) || 1));
  const pull = { x: px * stretch / 36, y: py * stretch / 36 }, { force, tip } = h, lean = Math.hypot(tip.x, tip.y);

  // 중심
  const caught = pull.x * force.x + pull.y * force.y > 0;   // 제 힘이 끌리는 쪽과 같으면, 알아채고 버티기까지 한참 걸립니다
  for (const k of ['x', 'y']) {
    tip[k] += (pull[k] + force[k]) * HANDS.gain * dt;
    tip[k] *= Math.exp(-HANDS.settle * dt);
    force[k] = mix(force[k], h.side ? 0 : -pull[k] * 1.15, easeTo(dt, caught ? HANDS.late : HANDS.brace));
  }

  // 몸: 손에 끌려옵니다. 버티고 있으면 무겁고, 중심이 무너졌거나 팔이 잠겼으면 가볍습니다
  const heavy = h.side ? 190 : mix(60, 150, Math.min(1, lean)), at0 = Math.atan2(e.y - player.y, e.x - player.x);
  h.vx = (h.vx + px * stretch * heavy * dt) * Math.exp(-15 * dt);
  h.vy = (h.vy + py * stretch * heavy * dt) * Math.exp(-15 * dt);
  e.x += h.vx * dt;
  e.y += h.vy * dt;
  pushOut(e, player, 36, 1);                  // 나를 뚫지 않고 옆구리를 스쳐 지나갑니다
  for (const o of enemies) if (o !== e && o.born >= 1 && dist(o, e) < r + o.def.radius) pushOut(o, e, r + o.def.radius, 1);   // 끌려가는 몸에 다른 적이 밀려납니다
  keepOut(e, r);
  e.x = clamp(e.x, WALL + r, world.w - WALL - r);
  e.y = clamp(e.y, WALL + r, world.h - WALL - r);
  const at = Math.atan2(e.y - player.y, e.x - player.x), swept = wrap(at - at0);
  player.angle = at;

  // 몸의 방향
  if (h.side) {
    h.turned = Math.max(0, h.turned + swept * h.side);
    e.angle += wrap(at - e.angle) * easeTo(dt, 14);
    if (h.turned > HANDS.crack) { crackArm(h, at); return; }
  } else {
    const off = wrap(at + Math.PI - e.angle); // 나를 마주 보려면 돌아야 하는 각도
    if (Math.abs(off) > HANDS.behind) {       // 등 뒤를 잡았습니다
      Object.assign(h, { side: Math.sign(swept) || 1, t: 0 });
      sound.grip();
    } else e.angle += clamp(off, -HANDS.turn * dt, HANDS.turn * dt);
  }

  h.near = hand.far < HANDS.close ? h.near + dt : 0;
  if (h.near > 0.09 && lean > 0.45 && !h.side) { layDown(h, at); return; }
  if (!h.side && lean > 1) { hurlBody(h, Math.atan2(tip.y, tip.x), Math.hypot(pull.x + force.x, pull.y + force.y)); return; }
  if (h.t > (h.side ? HANDS.lock : HANDS.tire)) {   // 너무 오래 붙들고 있으면 뿌리칩니다
    player.hold = null;
    trigger.held = false;
    Object.assign(e, { mode: '', wait: 0.5 });
    e.kx += Math.cos(at) * 260;
    e.ky += Math.sin(at) * 260;
    sound.punch();
  }
}

/* ───────── 놓거나, 넘어가거나 ───────── */
function unhand(h) {
  const { e, tip } = h, lean = Math.hypot(tip.x, tip.y);
  player.hold = null;
  e.mode = '';
  if (h.t < HANDS.tap && h.far < HANDS.still) { punch(e); return; }
  const at = Math.atan2(e.y - player.y, e.x - player.x);
  if (h.side) { hurlBody(h, at, 1); return; }        // 잠근 채 놓으면 앞으로 밀어 버립니다
  if (lean > 0.55) { hurlBody(h, Math.atan2(tip.y, tip.x), 0.6); return; }
  e.stun = Math.max(e.stun, 0.35);
  e.wait = Math.max(e.wait, 0.3);
}
function hurlBody(h, angle, power) {          // 쏠린 쪽으로 넘어지며 날아갑니다. 부딪힌 적도 함께 쓰러집니다
  const { e } = h;
  player.hold = null;
  player.act.hands = 1;
  player.act.bend = 0.9;
  trigger.held = false;
  e.mode = '';
  sound.swing();
  wound(e, 0, angle, { knock: 620 + 260 * clamp(power, 0, 2), stun: 2.4 });
  e.flung = new Set([e]);
  after(0.2, () => { if (!e.dead && e.stun > 1) sound.thud('slam'); });
}
function layDown(h, at) {                     // 품으로 당겨 눕히고 그대로 암바
  const { e } = h;
  player.hold = null;
  e.mode = '';
  sound.thud('slam');
  wound(e, 0, at, { stun: 2.4 });
  lastMove = null;
  clinch(e);
}
function crackArm(h, at) {                    // 팔이 꺾여 무기를 떨어뜨립니다
  const { e } = h, tool = FOE_TOOLS[e.type];
  player.hold = null;
  trigger.held = false;
  e.mode = '';
  sound.snap();
  if (tool) dropWeapon({ by: tool, x: e.x, y: e.y, angle: at, age: 0 }, at + h.side * 1.6, 40);
  disarm(e, at, 4);
}

/* ───────── 난전 ─────────
   한꺼번에 덤비는 것은 둘까지(누구를 붙잡고 있으면 하나)입니다. 나머지는 둘레를 돌며 틈을 봅니다. */
function mayAttack(e) {
  const busy = o => ['coil', 'dash', 'tired'].includes(o.mode), up = enemies.filter(o => o.born >= 1 && !o.stun && o.mode !== 'pulled' && o.mode !== 'held');
  up.sort((a, b) => busy(b) - busy(a) || dist(a, player) - dist(b, player));
  return up.indexOf(e) < (player.hold || player.grab ? 1 : 2);
}
function circle(e, s) {
  const want = s.gap > 165 ? 1 : s.gap < 125 ? -1 : 0, [x, y] = want > 0 ? [s.mx, s.my] : [s.nx, s.ny];
  return [x * want - s.ny * e.side * 0.55, y * want + s.nx * e.side * 0.55];
}
// e의 공격이 닿는 순간, 붙잡은 몸이 사이에 있으면 그 몸이 대신 맞습니다.
function shielded(e) {
  const b = player.hold?.e;
  if (!b || b === e || offLine(b, e, player) > b.def.radius || dist(b, e) > dist(player, e)) return false;
  const angle = Math.atan2(b.y - e.y, b.x - e.x), blade = FOE_TOOLS[e.type] === 'knife';
  sound.thud(FOE_TOOLS[e.type] ?? 'fist');
  wound(b, blade ? b.hp : 0, angle, { knock: 160, stun: blade ? 0 : 1.6, by: FOE_TOOLS[e.type] ?? 'bat', mine: false });
  return true;
}

/* ───────── 그리기 ───────── */
function drawLean() {                         // 붙잡은 상대의 중심이 쏠린 방향과 정도. 끝까지 자라면 넘어집니다
  const h = player.hold;
  if (!h || h.t < 0.05) return;
  const { e, tip } = h, lean = Math.min(1, Math.hypot(tip.x, tip.y)), a = Math.atan2(tip.y, tip.x), from = e.def.radius + 5;
  ctx.strokeStyle = COLOR.orange;
  ctx.lineCap = 'butt';
  if (h.side) {                               // 잠근 팔이 꺾이기까지
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, from + 3, player.angle - Math.PI, player.angle - Math.PI + h.side * TAU * h.turned / HANDS.crack, h.side < 0);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(e.x + Math.cos(a) * from, e.y + Math.sin(a) * from);
  ctx.lineTo(e.x + Math.cos(a) * (from + lean * 34), e.y + Math.sin(a) * (from + lean * 34));
  for (const [width, color] of [[9, COLOR.white], [5, COLOR.orange]]) {   // 내 몸과 겹쳐도 보이게 테를 두릅니다
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
function pulledPose(e) {
  const h = player.hold;
  if (!h) return {};
  const c = Math.cos(e.angle), s = Math.sin(e.angle), k = h.side ? 0.4 : 1.3;
  return { bend: h.side ? 0.7 : clamp((h.tip.x * c + h.tip.y * s) * k, -1.4, 1.4), lean: clamp((h.tip.y * c - h.tip.x * s) * k, -1.2, 1.2), turn: h.side ? 1.6 + h.turned * 0.7 : 0.5, hands: h.side ? 0 : 0.5, wind: 0 };
}

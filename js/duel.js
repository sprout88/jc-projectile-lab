// 격투 방: 상대의 주먹이 궤도를 가진 탄막입니다. 마우스로 몸을 기울여 머리를 궤도 밖으로 빼고, 다 때린 뒤의 틈에 되받아쳐 제압합니다

/* 다른 방과 따로 도는 작은 게임입니다. 시간은 실제 초이고(본 게임의 템포 슬라이더를 따르지 않음), 길이는 duel.zoom으로 나눈 단위입니다.
   맞는지는 오직 머리로만 봅니다. 주먹이 어깨 위를 스쳐 가는 것은 피한 것입니다. */

const HEAD_R = 21, LEAN = 95;                 // 머리의 크기, 발에서 머리까지 기울일 수 있는 거리
const MY_LIVES = 5, HITS = 3;                 // 내 체력, 한 틈에 때릴 수 있는 수. 마지막 한 대는 상대를 물러나게 합니다
const ARM_REACH = 200;                        // 이보다 멀면 틈이 나도 닿지 않습니다

/* 공격 하나의 시간: aim 동안 궤도가 머리를 따라오고, lock 동안 굳어 있다가, fly 동안 그 길을 지나갑니다.
     r 주먹의 크기   over 머리를 지나 더 뻗는 거리 */
const BLOWS = {
  straight: { aim: 0.32, lock: 0.27, fly: 0.17, r: 15, over: 24 },
  jab: { aim: 0.1, lock: 0.23, fly: 0.12, r: 13, over: 16 },
  hook: { aim: 0.36, lock: 0.32, fly: 0.27, r: 16 },
  slash: { aim: 0.3, lock: 0.29, fly: 0.2, r: 13 },
  thrust: { aim: 0.3, lock: 0.27, fly: 0.13, r: 10, over: 62 },
  sweep: { aim: 0.42, lock: 0.42, fly: 0.3, r: 8 },
};
// 연속기: [시작하는 때, 공격, 쓰는 손(-1 왼손, 1 오른손)]
const FOES = {
  fist: { name: '주먹', hp: 6, gap: 128, open: 1.05, sets: [
    [[0, 'straight', 1]],
    [[0, 'hook', 1]],
    [[0, 'straight', -1], [0.42, 'straight', 1]],
    [[0, 'hook', -1], [0.56, 'hook', 1]],
    [[0, 'straight', -1], [0.4, 'straight', 1], [0.86, 'hook', -1]],
    [[0, 'jab', -1], [0.2, 'jab', 1], [0.4, 'jab', -1], [0.6, 'jab', 1], [0.8, 'jab', -1]],
  ] },
  knife: { name: '칼잡이', hp: 5, gap: 138, tool: 'knife', open: 0.95, sets: [
    [[0, 'slash', 1]],
    [[0, 'thrust', 1]],
    [[0, 'slash', 1], [0.7, 'slash', -1]],
    [[0, 'slash', -1], [0.66, 'slash', 1], [1.34, 'thrust', 1]],
  ] },
  bat: { name: '몽둥이꾼', hp: 7, gap: 146, tool: 'bat', open: 1.3, sets: [
    [[0, 'sweep', 1]],
    [[0, 'sweep', 1], [1.02, 'sweep', -1]],
    [[0, 'thrust', 1], [0.75, 'sweep', 1]],
  ] },
};
const BOUTS = [['fist'], ['knife'], ['bat'], ['fist', 'fist'], ['fist', 'knife']];
const BAT_NEAR = 78, BAT_FAR = 186;           // 휘두른 몽둥이가 지나는 고리의 안쪽과 바깥쪽

const duel = {
  zoom: 1.5, speed: 1,                        // 도구에서 고치는 값: 확대, 상대의 빠르기
  bout: 0, foes: [], fallen: [], me: null,
  end: '', wait: 0, hold: null, taught: false, away: false, hurt: 0,
};
const vec = (x, y) => ({ x, y });
const polar = (o, angle, r) => vec(o.x + Math.cos(angle) * r, o.y + Math.sin(angle) * r);
const headOf = o => vec(o.x + o.lean.x, o.y + o.lean.y);
const aimAt = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const ring = () => ({ w: world.w / duel.zoom, h: world.h / duel.zoom });
function fence(o, edge) {
  const { w, h } = ring();
  o.x = clamp(o.x, edge, w - edge);
  o.y = clamp(o.y, edge, h - edge);
}

/* ───────── 판 ───────── */
const stander = (x, y, angle) => ({ x, y, angle, lean: vec(0, 0), kick: vec(0, 0), step: 0, gait: 0, way: angle, twist: 0, flash: 0, fists: { [-1]: null, 1: null } });

function openBout() {
  const { w, h } = ring(), wide = w >= h;
  Object.assign(duel, { end: '', wait: 0, hold: null, fallen: [] });
  duel.me = { ...stander(w / 2, h / 2, wide ? 0 : -TAU / 4), hp: MY_LIVES, mercy: 0, stiff: 0, blow: null, queued: false, hand: 1 };
  duel.foes = BOUTS[duel.bout].map((type, i) => {
    const side = i ? -1 : 1, at = wide ? vec(w / 2 + side * (w / 2 - 40), h / 2) : vec(w / 2, h / 2 - side * (h / 2 - 40));
    return { ...stander(at.x, at.y, aimAt(at, duel.me)), type, def: FOES[type], hp: FOES[type].hp, side,
      mode: 'near', rest: 1.1 + i * 1.3, turnNo: 0, set: null, t: 0, blows: [], open: 0, taken: 0 };
  });
}

/* ───────── 궤도 ───────── */
// 공격이 지나갈 길. 0~1을 넣으면 그때의 자리를 돌려줍니다.
function pathOf(foe, blow) {
  const head = headOf(duel.me), base = aimAt(foe, head), far = dist(foe, head), { kind, hand, def } = blow;
  if (kind === 'hook') {                      // 옆으로 크게 돌아 들어옵니다. 앞뒤로 비켜야 합니다
    const r = Math.max(62, far);
    return p => polar(foe, base + hand * mix(1.75, -0.75, p), mix(46, r, Math.min(1, Ease.quadOut(p / 0.5 > 1 ? 1 : p / 0.5))));
  }
  if (kind === 'slash') {                     // 비스듬히 내려긋습니다
    const slant = base + hand * 0.95;         // 때리는 손 쪽의 가까운 데서 반대쪽 먼 데로
    const from = polar(head, slant + TAU / 2 - hand * 1.9, 78), to = polar(head, slant - hand * 1.9, 70);
    return p => vec(mix(from.x, to.x, p), mix(from.y, to.y, p));
  }
  if (kind === 'sweep') return p => polar(foe, base + hand * mix(1.9, -1.25, p), (BAT_NEAR + BAT_FAR) / 2);
  const from = polar(polar(foe, base, 34), base + TAU / 4, hand * 20), line = aimAt(from, head), long = dist(from, head) + def.over;
  return p => polar(from, line, long * p);
}
// 공격이 지금 닿는 곳. 몽둥이는 선분, 나머지는 원입니다.
function touches(foe, blow, p) {
  const at = blow.path(p), head = headOf(duel.me);
  if (blow.kind !== 'sweep') return dist(at, head) < HEAD_R + blow.def.r - 2;
  const angle = aimAt(foe, at), r = clamp((head.x - foe.x) * Math.cos(angle) + (head.y - foe.y) * Math.sin(angle), BAT_NEAR, BAT_FAR);
  return dist(polar(foe, angle, r), head) < HEAD_R + blow.def.r - 2;
}

/* ───────── 상대 ───────── */
function throwSet(foe) {
  const { sets } = foe.def, n = foe.turnNo++;
  let i = n;                                  // 처음에는 하나씩 보여 주고, 다 보여 준 뒤에는 섞습니다. 같은 것이 이어지지는 않습니다
  if (n >= sets.length) do i = Math.floor(Math.random() * sets.length); while (i === foe.last);
  foe.last = i;
  foe.set = [...sets[i]];
  foe.mode = 'barrage';
  foe.t = 0;
}
function runBlows(foe, dt) {
  foe.t += dt;
  while (foe.set.length && foe.set[0][0] <= foe.t) {
    const [, kind, hand] = foe.set.shift();
    foe.blows.push({ kind, hand, def: BLOWS[kind], t: 0, path: null, locked: false, flown: 0, hit: false, gone: false });
  }
  for (const b of foe.blows) {
    const { aim, lock, fly } = b.def;
    b.t += dt;
    if (!b.locked) {
      b.path = pathOf(foe, b);
      if (b.t >= aim) b.locked = true;
      continue;
    }
    const p = clamp((b.t - aim - lock) / fly, 0, 1);
    if (!p || b.gone) continue;
    if (!b.flown) sound.swing();
    for (let i = 1; i <= 5 && !b.hit; i++) if (touches(foe, b, mix(b.flown, p, i / 5))) { b.hit = true; takeHit(foe, b, mix(b.flown, p, i / 5)); }
    b.flown = p;
    if (p >= 1) b.gone = true;
  }
  foe.blows = foe.blows.filter(b => b.t < b.def.aim + b.def.lock + b.def.fly + 0.2);
  if (!foe.set.length && foe.blows.every(b => b.gone)) {
    foe.mode = 'open';
    foe.open = foe.full = foe.def.open / duel.speed;
    foe.taken = 0;
  }
}
function moveFoe(foe, dt) {
  const me = duel.me, { w, h } = ring(), wide = w >= h, fast = dt * duel.speed;
  if (foe.mode === 'held') return;
  let go = null, lean = vec(0, 0), pace = 150;
  if (foe.mode === 'near') {
    // 화면의 긴 쪽으로 마주 섭니다. 곧은 주먹은 위아래로, 돌아오는 주먹은 앞뒤로 피하게 됩니다
    if (duel.foes.length < 2) { const s = wide ? Math.sign(foe.x - me.x) : -Math.sign(foe.y - me.y); if (s) foe.side = s; }
    go = wide ? vec(me.x + foe.side * foe.def.gap, me.y) : vec(me.x, me.y - foe.side * foe.def.gap);
    fence(go, 34);
    foe.rest -= fast;
    const busy = duel.foes.some(o => o !== foe && o.mode === 'barrage' && o.t < 0.5);
    if (foe.rest <= 0 && dist(foe, go) < 36 && !busy && !duel.hold && !duel.end && me.mercy <= 0) throwSet(foe);
  } else if (foe.mode === 'barrage') {
    runBlows(foe, fast);
    const flying = foe.blows.some(b => b.flown > 0);
    lean = polar(vec(0, 0), foe.angle, flying ? 46 : -8);
  } else if (foe.mode === 'open') {           // 너무 뻗어서 몸이 앞으로 쏠린 채 비틀거립니다
    lean = polar(vec(0, 0), foe.angle, 42);
    foe.open -= dt;
    if (foe.open <= 0) Object.assign(foe, { mode: 'near', rest: 0.35 + Math.random() * 0.45 });
  } else if (foe.mode === 'reel') {           // 맞고 물러납니다
    go = polar(foe, foe.angle, -60);
    pace = 190;
    lean = polar(vec(0, 0), foe.angle, -26);
    foe.open -= dt;
    if (foe.open <= 0) Object.assign(foe, { mode: 'near', rest: 0.4 + Math.random() * 0.4 });
  }
  if (!foe.blows.some(b => b.locked)) foe.angle = turnTo(foe.angle, aimAt(foe, headOf(me)), easeTo(dt, 9));
  walk(foe, go, pace, dt);
  fence(foe, 34);
  sway(foe, lean, 13, 600, dt);
}

/* ───────── 몸 ───────── */
// 발은 천천히 따라 걷습니다
function walk(o, to, pace, dt) {
  const far = to ? dist(o, to) : 0, stepping = far > 10, go = stepping ? Math.min(far - 8, pace * dt) : 0;
  if (stepping) {
    o.way = aimAt(o, to);
    Object.assign(o, polar(o, o.way, go));
    o.step = (o.step + go * 0.055) % TAU;
  }
  o.gait = mix(o.gait, stepping ? 1 : 0, easeTo(dt, 10));
}
// 머리는 곧바로 기웁니다
function sway(o, to, rate, fastest, dt) {
  const dx = to.x - o.lean.x, dy = to.y - o.lean.y, far = Math.hypot(dx, dy), go = Math.min(far * easeTo(dt, rate), fastest * dt);
  o.kick.x *= 1 - easeTo(dt, 9);
  o.kick.y *= 1 - easeTo(dt, 9);
  if (far > 0.01) { o.lean.x += dx / far * go; o.lean.y += dy / far * go; }
  o.lean.x += o.kick.x * dt;
  o.lean.y += o.kick.y * dt;
  o.flash = Math.max(0, o.flash - dt);
}
function moveMe(dt) {
  const me = duel.me, z = duel.zoom, front = nearest();
  me.mercy = Math.max(0, me.mercy - dt);
  me.stiff = Math.max(0, me.stiff - dt);
  if (duel.end === 'lost' || duel.hold) return;
  const to = pointer.touch ? vec(me.x + stick.x * LEAN, me.y + stick.y * LEAN) : pointer.seen ? vec(pointer.at.x / z, pointer.at.y / z) : vec(me.x, me.y);
  fence(to, HEAD_R + 4);
  if (me.blow) { strikeOn(dt); return; }
  const far = dist(me, to), lean = far > LEAN ? LEAN / far : 1;
  if (front) me.angle = turnTo(me.angle, aimAt(me, front), easeTo(dt, 10));
  walk(me, far > 14 ? to : null, 165, dt);
  for (const foe of duel.foes) if (dist(me, foe) < 74) Object.assign(me, polar(foe, aimAt(foe, me), 74));   // 몸이 겹치지 않습니다
  fence(me, 40);
  sway(me, vec((to.x - me.x) * lean, (to.y - me.y) * lean), me.stiff ? 4 : 17, me.stiff ? 260 : 950, dt);
}
const nearest = () => duel.foes.reduce((a, b) => !a || dist(duel.me, b) < dist(duel.me, a) ? b : a, null);

/* ───────── 되받아치기 ───────── */
const canHit = foe => foe.mode === 'open' && dist(duel.me, foe) < ARM_REACH;
function strike() {
  const me = duel.me;
  if (duel.end) { if (duel.wait > 0.5) again(); return; }
  if (duel.hold) return;
  if (me.blow) { me.queued = me.blow.t > 0.06; return; }
  if (me.stiff) return;
  const z = duel.zoom, mouse = vec(pointer.at.x / z, pointer.at.y / z);
  const open = duel.foes.filter(canHit).sort((a, b) => pointer.touch ? dist(me, a) - dist(me, b) : dist(mouse, a) - dist(mouse, b))[0];
  const foe = open ?? nearest();
  if (!foe) return;
  me.hand *= -1;
  me.blow = { foe, hand: me.hand, t: 0, landed: false, good: !!open };
  sound.punch();
}
function strikeOn(dt) {
  const me = duel.me, b = me.blow, { foe } = b, head = headOf(foe), angle = aimAt(me, head);
  b.t += dt;
  me.angle = turnTo(me.angle, angle, easeTo(dt, 22));
  if (b.good) {                               // 틈으로 파고듭니다
    const far = dist(me, foe);
    if (far > 126) Object.assign(me, polar(me, aimAt(me, foe), Math.min(far - 126, 620 * dt)));
    sway(me, polar(vec(0, 0), angle, 28), 20, 900, dt);
  } else sway(me, polar(vec(0, 0), angle, 20), 12, 500, dt);
  if (!b.landed && b.t >= 0.09) {
    b.landed = true;
    if (b.good && foe.mode === 'open') landOn(foe, angle);
    else {                                    // 틈이 아닐 때 휘두르면 막히거나 헛치고, 그동안 몸이 굳습니다
      if (dist(me, foe) < ARM_REACH) sound.thud('fist');
      me.stiff = 0.4;
    }
  }
  if (b.t < 0.2 || duel.hold) return;
  me.blow = null;
  if (me.queued) { me.queued = false; strike(); }
}
function landOn(foe, angle) {
  foe.hp--;
  foe.taken++;
  foe.flash = 0.09;
  foe.kick = polar(vec(0, 0), angle, 420);
  duel.taught = true;
  if (foe.hp <= 0) { grabHold(foe); return; }
  sound.thud('fist');
  if (foe.taken < HITS) return;
  Object.assign(foe, { mode: 'reel', open: 0.45 });
  duel.me.queued = false;
}
function takeHit(foe, blow, p) {
  const me = duel.me;
  if (me.mercy > 0 || duel.hold || duel.end) return;
  const a = blow.path(Math.max(0, p - 0.08)), b = blow.path(p), angle = aimAt(a, b);
  me.hp--;
  duel.hurt++;
  Object.assign(me, { mercy: 0.75, stiff: 0.16, blow: null, queued: false, flash: 0.12, kick: polar(vec(0, 0), angle, 700) });
  Object.assign(me, polar(me, angle, 12));
  if (me.hp > 0) { sound.hurt(); return; }
  sound.fall();
  duel.end = 'lost';
  duel.wait = 0;
  me.down = { angle: angle + TAU / 2, open: 0 };
}

/* ───────── 제압 ─────────
   마지막 한 대는 때리는 대신 팔을 잡아, 내 둘레로 크게 돌려 바닥에 꽂습니다. */
const HOLD = { grip: 0.16, swing: 0.6, rise: 0.95 };
function grabHold(foe) {
  const me = duel.me;
  sound.grip();
  Object.assign(foe, { mode: 'held', blows: [] });
  me.blow = null;
  me.mercy = 1.5;
  const { w, h } = ring(), a = aimAt(me, foe), room = dir => {   // 넓은 쪽으로 돌립니다
    const p = polar(me, a + dir * 2.5, 120);
    return Math.min(p.x, w - p.x, p.y, h - p.y);
  };
  duel.hold = { foe, t: 0, from: a, far: dist(me, foe), dir: room(1) > room(-1) ? 1 : -1, slammed: false };
}
function runHold(dt) {
  const hold = duel.hold, { foe } = hold, me = duel.me;
  hold.t += dt;
  const p = clamp((hold.t - HOLD.grip) / (HOLD.swing - HOLD.grip), 0, 1), k = p * p * (3 - 2 * p), angle = hold.from + hold.dir * 2.5 * k;
  me.angle = angle - hold.dir * 0.25 * (1 - k);
  if (!hold.slammed) {
    const at = polar(me, angle, mix(hold.far, 108, Math.min(1, hold.t / HOLD.grip)));
    foe.way = aimAt(foe, at);
    foe.step += dist(foe, at) * 0.055;
    foe.gait = p ? 0.8 : 0;
    Object.assign(foe, at);
    fence(foe, 26);
    foe.angle = angle + TAU / 2 + hold.dir * 1.2 * k;   // 팔을 잡혀 등이 돌아갑니다
    sway(foe, polar(vec(0, 0), angle + hold.dir * 1.4 * k, mix(-24, 26, k)), 14, 700, dt);
    sway(me, polar(vec(0, 0), angle, mix(16, 34, k)), 14, 700, dt);
    if (p >= 1) {
      hold.slammed = true;
      sound.thud('slam');
      duel.foes = duel.foes.filter(o => o !== foe);
      duel.fallen.push({ x: foe.x, y: foe.y, angle: angle + hold.dir * 0.9, open: 0.2, side: hold.dir, tool: foe.def.tool, pose: ['bat', 'katana', 'pistol'][duel.fallen.length % 3] });
    }
  } else sway(me, vec(0, 0), 7, 500, dt);
  if (hold.t < HOLD.rise) return;
  duel.hold = null;
  me.mercy = 0.3;
  for (const o of duel.foes) o.rest = Math.max(o.rest, 0.7);
  if (!duel.foes.length) { duel.end = 'won'; duel.wait = 0; }
}

function again() {                            // 지면 그 판부터, 이기면 다음 판으로
  if (duel.end === 'won') duel.bout = (duel.bout + 1) % BOUTS.length;
  if (duel.end === 'won' && !duel.bout) duel.hurt = 0;
  openBout();
}

/* ───────── 한 걸음 ───────── */
// 마우스가 싸움터 밖에 있거나 창을 벗어나면 멈춥니다
const duelStopped = () => duel.away || (!pointer.touch && !pointer.inside && !trigger.held);
function tickDuel(gameDt) {
  const dt = gameDt / RULES.pace;
  if (duelStopped()) { trigger.tap = false; return; }
  if (trigger.tap) { trigger.tap = false; strike(); }
  if (duel.end) duel.wait += dt;
  if (duel.hold) runHold(dt);
  moveMe(dt);
  for (const foe of [...duel.foes]) moveFoe(foe, dt);
  for (const o of duel.fallen) o.open = mix(o.open, 1, easeTo(dt, 12));
  if (duel.me.down) duel.me.down.open = mix(duel.me.down.open, 1, easeTo(dt, 9));
}
addEventListener('blur', () => { duel.away = true; });
addEventListener('focus', () => { duel.away = false; });
addEventListener('pointerdown', () => { duel.away = false; }, true);

/* ───────── 그림 ───────── */
// 궤도: 겨누는 동안은 옅은 띠, 굳으면 진한 띠. 지나간 자리는 지워집니다.
function drawPath(foe, b) {
  if (!b.path || b.gone) return;
  const { aim, lock, r } = b.def, set = b.locked ? Math.min(1, (b.t - aim) / 0.07) : 0, shown = b.locked ? 1 : Ease.quadOut(clamp(b.t / aim, 0, 1));
  const line = new Path2D(), n = 28;
  for (let i = 0; i <= n; i++) {
    const p = mix(b.flown, 1, i / n), at = b.path(p);
    i ? line.lineTo(at.x, at.y) : line.moveTo(at.x, at.y);
  }
  ctx.save();
  ctx.lineCap = b.kind === 'sweep' ? 'butt' : 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLOR.red;
  ctx.globalAlpha = mix(0.1, 0.34, set) * shown;
  ctx.lineWidth = b.kind === 'sweep' ? BAT_FAR - BAT_NEAR : r * 2;
  ctx.stroke(line);
  if (b.kind !== 'sweep') {                   // 어느 쪽에서 오는지 알려 주는 가운데 줄
    ctx.globalAlpha = mix(0.35, 1, set) * shown;
    ctx.lineWidth = mix(1.2, 2.4, set);
    ctx.stroke(line);
  }
  ctx.restore();
}

// 손의 자리. 공격 중이면 궤도 위에, 아니면 얼굴 앞에 있습니다.
function guardAt(o, side, chest) {
  const low = o.mode === 'open';              // 틈이 났을 때는 손이 처져 있습니다
  return polar(polar(chest, o.angle, low ? 30 : 33), o.angle + TAU / 4, side * (low ? 30 : 15));
}
function handOf(o, side, chest) {
  const rest = guardAt(o, side, chest);
  if (o === duel.me) {
    if (duel.hold) return polar(polar(headOf(duel.hold.foe), aimAt(duel.hold.foe, o), duel.hold.slammed ? 40 : 16), o.angle + TAU / 4, side * 12);
    const b = o.blow;
    if (!b || b.hand !== side) return rest;
    const p = b.t < 0.09 ? Ease.cubicOut(b.t / 0.09) : 1 - Ease.quadOut((b.t - 0.09) / 0.11), head = headOf(b.foe), to = polar(head, aimAt(head, o), b.good ? 16 : 36);
    return vec(mix(rest.x, to.x, p), mix(rest.y, to.y, p));
  }
  const arm = o.def.tool ? 1 : side;          // 무기는 언제나 오른손에 있습니다. 궤도의 방향만 바뀝니다
  const mine = o.blows.filter(b => (o.def.tool ? 1 : b.hand) === side), b = mine.find(b => b.flown && !b.gone) ?? mine.find(b => !b.gone) ?? mine.at(-1);
  if (!b || arm !== side) return rest;
  const { aim, lock, fly } = b.def, grip = p => {
    const at = b.path(p);
    if (b.kind === 'sweep') return polar(o, aimAt(o, at), BAT_NEAR - 14);
    return o.def.tool ? polar(at, aimAt(at, chest), o.def.tool === 'bat' ? 70 : 24) : at;
  };
  if (b.flown && !b.gone) return grip(b.flown);
  if (b.gone) { const k = Ease.cubicOut(clamp((b.t - aim - lock - fly) / 0.2, 0, 1)), at = grip(1); return vec(mix(at.x, rest.x, k), mix(at.y, rest.y, k)); }
  const k = Ease.cubicOut(clamp(b.t / aim, 0, 1)), wide = b.kind === 'hook' || b.kind === 'sweep' || b.kind === 'slash';   // 뒤로 당깁니다
  const back = polar(chest, o.angle + b.hand * (wide ? 1.7 : 2.1), wide ? 52 : 38);
  return vec(mix(rest.x, back.x, k), mix(rest.y, back.y, k));
}
function toolTurn(o, hand, chest) {           // 무기가 향하는 쪽
  const b = o.blows.find(b => b.flown && !b.gone) ?? o.blows.find(b => !b.gone);
  if (!b) return o.angle - (o.mode === 'open' ? -0.5 : 0.35);
  if (b.flown) return b.kind === 'thrust' ? aimAt(b.path(0), b.path(1)) : aimAt(b.kind === 'sweep' ? o : chest, hand);
  return b.kind === 'thrust' ? o.angle : o.angle + b.hand * 1.7 * Ease.cubicOut(clamp(b.t / b.def.aim, 0, 1));
}
function elbow(a, b, side) {                  // 팔꿈치는 바깥으로 굽습니다
  const far = dist(a, b), bend = Math.sqrt(Math.max(0, 27 ** 2 - (far / 2) ** 2));
  return polar(vec((a.x + b.x) / 2, (a.y + b.y) / 2), aimAt(a, b) + TAU / 4 * side, bend);
}

function drawFighter(o, fill) {
  const at = k => vec(o.x + o.lean.x * k, o.y + o.lean.y * k), hip = at(0.22), chest = at(0.58), head = at(1);
  const limbs = new Path2D(), body = new Path2D(), across = o.angle + TAU / 4;
  const hands = { [-1]: handOf(o, -1, chest), 1: handOf(o, 1, chest) };
  const twist = clamp((dist(hands[-1], chest) - dist(hands[1], chest)) / 90, -0.6, 0.6);   // 뻗는 쪽 어깨가 앞으로 나갑니다
  for (const side of [-1, 1]) {
    const swing = Math.sin(o.step) * side * o.gait * 26, stance = side * -13 * (1 - o.gait);
    const foot = polar(polar(polar(o, across, side * 17), o.angle, stance), o.way, swing), root = polar(hip, across, side * 9);
    limbs.moveTo(root.x, root.y);
    limbs.lineTo(foot.x, foot.y);
    const shoulder = polar(chest, across + twist, side * 24), bend = elbow(shoulder, hands[side], side);
    limbs.moveTo(shoulder.x, shoulder.y);
    limbs.lineTo(bend.x, bend.y);
    limbs.lineTo(hands[side].x, hands[side].y);
    const end = polar(chest, across + twist, side * 22);
    side < 0 ? body.moveTo(end.x, end.y) : body.lineTo(end.x, end.y);
  }
  body.moveTo(chest.x, chest.y);
  body.lineTo(hip.x, hip.y);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [edge, color] of [[5, pen.paper], [0, fill]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 15.5 + edge;
    ctx.stroke(limbs);
    ctx.lineWidth = 27 + edge;
    ctx.stroke(body);
  }
  const { tool } = o.def ?? {};
  if (tool) {
    ctx.save();
    ctx.translate(hands[1].x, hands[1].y);
    ctx.rotate(toolTurn(o, hands[1], chest));
    ctx.scale(2.6, 2.6);
    inHand(ctx, tool);
    ctx.restore();
  }
  for (const side of [-1, 1]) {
    const hot = o.def && o.blows.some(b => b.flown && !b.gone && (tool ? 1 : b.hand) === side);   // 날아오는 주먹이 곧 붉은 탄입니다
    paint(ctx, disc(hands[side].x, hands[side].y, tool ? 11 : 13.5), hot ? COLOR.red : fill, 4.5);
  }
  paint(ctx, disc(head.x, head.y, HEAD_R), fill, 6.5);
}

function drawFallen(o, ink) {
  const pose = FALLS[o.pose ?? 'bat'];
  ctx.save();
  ctx.translate(o.x, o.y);
  if (o.tool) {
    ctx.save();
    ctx.rotate(o.angle + 1.1);
    ctx.translate(34, 52 * o.side);
    ctx.scale(2.6, 2.6);
    withPen({ ink: COLOR.dead, hot: COLOR.dead }, () => inHand(ctx, o.tool));
    ctx.restore();
  }
  ctx.rotate(o.angle);
  ctx.scale(2.8, 2.8 * (o.side ?? 1));
  withPen({ ink }, () => sprawl({ ...pose, holes: [] }, o.open));
  ctx.restore();
}

function drawDuel() {
  const k = world.scale * world.dpr, { me, foes, zoom } = duel;
  if (!me) return;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = COLOR.white;
  ctx.fillRect(0, 0, world.w, world.h);
  ctx.save();
  ctx.scale(zoom, zoom);
  duel.fallen.forEach(o => drawFallen(o, COLOR.dead));
  for (const foe of foes) for (const b of foe.blows) drawPath(foe, b);
  const drawFoes = () => foes.forEach(foe => drawFighter(foe, foe.flash ? COLOR.grey : COLOR.ink));
  const drawMe = () => {
    if (me.down) { drawFallen({ ...headOf(me), ...me.down }, COLOR.orange); return; }
    ctx.globalAlpha = me.mercy > 0 && !duel.hold ? 0.5 : 1;
    drawFighter(me, COLOR.orange);
    ctx.globalAlpha = 1;
  };
  if (me.blow || duel.hold) { drawFoes(); drawMe(); } else { drawMe(); drawFoes(); }
  for (const foe of foes) if (foe.mode === 'open') {   // 틈: 줄어드는 고리. 닿는 거리면 주황입니다
    const head = headOf(foe);
    ctx.strokeStyle = canHit(foe) ? COLOR.orange : COLOR.grey;
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(head.x, head.y, HEAD_R + 11, -TAU / 4, -TAU / 4 + TAU * clamp(foe.open / foe.full, 0, 1));
    ctx.stroke();
  }
  if (!me.down && !me.mercy) paint(ctx, disc(me.x + me.lean.x, me.y + me.lean.y, HEAD_R), COLOR.orange, 6.5);   // 맞는 자리인 머리는 언제나 보입니다
  ctx.restore();
  drawWalls();
  if (pointer.inside && !pointer.touch) {     // 마우스: 머리가 따라올 자리
    ctx.fillStyle = COLOR.orange;
    ctx.strokeStyle = COLOR.white;
    ctx.lineWidth = 3;
    ctx.stroke(disc(pointer.at.x, pointer.at.y, 4.5));
    ctx.fill(disc(pointer.at.x, pointer.at.y, 4.5));
  }
  drawThumbs();
}

/* ───────── 상태 띠와 도구 ───────── */
function duelHud() {
  const { me, foes, end } = duel;
  vary($('hpBar'), '--k', me.hp / MY_LIVES);
  vary($('hpBar'), '--n', MY_LIVES);
  $('hpBar').classList.toggle('low', me.hp <= 1);
  put($('hp'), `${me.hp}/${MY_LIVES}`);
  put($('bout'), `${duel.bout + 1}/${BOUTS.length}`);
  put($('beaten'), duel.hurt);
  const foe = foes[0], why = end === 'lost' ? '쓰러졌습니다. 클릭하면 이 판을 다시 합니다'
    : end === 'won' ? (duel.bout + 1 < BOUTS.length ? `제압했습니다. 클릭하면 다음 상대: ${BOUTS[duel.bout + 1].map(t => FOES[t].name).join(', ')}` : '모두 제압했습니다. 클릭하면 처음부터')
    : duelStopped() ? '싸움터에 마우스를 올리면 시작합니다'
    : duel.taught || !foe ? '' : foe.mode === 'open' ? '지금 클릭해서 때리세요' : '붉은 궤도에서 머리를 빼세요';
  $('hold').hidden = !why;
  put($('hold'), why);
}
function duelTools() {
  put($('duelSpeed').querySelector('b'), `${Math.round(duel.speed * 100)}%`);
  put($('duelZoom').querySelector('b'), `${duel.zoom.toFixed(1)}배`);
}
$('duelSpeed').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { duel.speed = clamp(+(duel.speed + (i ? 0.1 : -0.1)).toFixed(1), 0.5, 1.6); duelTools(); }));
$('duelZoom').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { duel.zoom = clamp(+(duel.zoom + (i ? 0.1 : -0.1)).toFixed(1), 1, 2); duelTools(); }));

ROOMS.duel = {
  open() { duel.bout = 0; duel.hurt = 0; duelTools(); openBout(); },
  solo: true,                                 // 총과 적과 벽이 없는, 따로 도는 방
  tick: tickDuel, paint: drawDuel, hud: duelHud,
};

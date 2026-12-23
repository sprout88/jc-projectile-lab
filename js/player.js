// 플레이어의 동작: 걷기, 조준, 발사, 무기 쥐기

const armed = () => WEAPONS[player.gun] ?? BARE;   // 지금 손에 든 것의 값

/* ───────── 걷기 ───────── */
// 이동 방향입니다. 길이는 1을 넘지 않아 대각선도 같은 속도가 됩니다.
function steer() {
  if (player.dizzy) return [0, 0];            // 자세가 무너져 비틀거리는 중
  if (stick.on) return [stick.x, stick.y];
  let dx = 0, dy = 0;
  for (const code of held) {
    dx += MOVE_KEYS[code][0];
    dy += MOVE_KEYS[code][1];
  }
  const length = Math.max(1, Math.hypot(dx, dy));
  return [dx / length, dy / length];
}

/* 스페이스. 걷고 있으면 그쪽으로 구르고, 서 있으면 그 자리에서 숙여 피합니다(js/boxing.js).
   구르기: 걷던 쪽으로 몸을 던집니다. 무적이 아니라 자리를 빨리 옮기는 것뿐이고, 그동안 공격하지 못합니다.
   일어난 직후에는 잠깐 걸음이 무겁습니다. */
const ROLL = { time: 0.4, heavy: 0.25 };
function tumble() {
  if (over || player.roll || player.winded > 0 || player.grab || player.swing || player.box || player.dizzy || player.born < 1) return;
  const [dx, dy] = steer();
  if (scene === 'game') begin();
  if (!dx && !dy) { slip(); return; }
  player.rollTo = Math.atan2(dy, dx);
  player.roll = 1e-6;
  player.winded = RULES.rollEvery;
  player.draw = 0;
  sound.roll();
}

function movePlayer(dt) {
  settle(player.jolt, dt);
  player.mercy = Math.max(0, player.mercy - dt);
  player.toss = Math.max(0, player.toss - dt * 5);
  if (over === 'lost') return;
  const fromX = player.x, fromY = player.y, [dx, dy] = steer();
  player.bleed = Math.max(0, player.bleed - dt);
  if (player.bleed && (player.drip = (player.drip ?? 0) - dt) <= 0) { player.drip = 0.18; dripAt(player.x, player.y); }
  const speed = RULES.speed * (firing() ? armed().firePace : 1) * (player.bleed ? RULES.bleeding : 1) * (player.grab ? player.grab.beats ? 0.15 : 0.5 : player.box || guarding() ? 0.4 : 1);
  player.winded = Math.max(0, player.winded - dt);
  if (player.roll) {
    const pace = RULES.roll / ROLL.time * (1.5 - player.roll) * (player.bleed ? RULES.bleeding : 1);   // 처음에 빠르고 끝에서 느려집니다
    player.vx = Math.cos(player.rollTo) * pace;
    player.vy = Math.sin(player.rollTo) * pace;
    player.roll += dt / ROLL.time;
    if (player.roll >= 1) player.roll = 0;
  } else {
    const heavy = player.winded > RULES.rollEvery - ROLL.time - ROLL.heavy ? 0.5 : 1;
    player.vx = mix(player.vx, dx * speed * heavy, easeTo(dt, 22));   // 짧게 가속하고 미끄러지듯 멈춥니다
    player.vy = mix(player.vy, dy * speed * heavy, easeTo(dt, 22));
  }
  stride(player, dt);
  player.kx *= Math.exp(-8 * dt);
  player.ky *= Math.exp(-8 * dt);
  player.x += (player.vx + player.kx) * dt;
  player.y += (player.vy + player.ky) * dt;
  for (let i = 0; i < 3; i++) {
    for (const o of [...enemies.filter(e => e.born >= 1 && e.mode !== 'held'), ...covers]) {   // 적의 몸과 엄폐물은 뚫고 지나갈 수 없습니다
      const need = BODY + (o.def ? o.def.radius : COVER_RADIUS), gap = dist(player, o) || 1;
      if (gap >= need) continue;
      player.x += (player.x - o.x) / gap * (need - gap);
      player.y += (player.y - o.y) / gap * (need - gap);
    }
    keepOut(player, BODY);
    player.x = clamp(player.x, WALL + BODY, world.w - WALL - BODY);
    player.y = clamp(player.y, WALL + BODY, world.h - WALL - BODY);
  }
  aim();
  settleAim(Math.hypot(player.x - fromX, player.y - fromY), dt);
}

/* ───────── 조준 ───────── */
// 플레이어가 움직이면 마우스가 가만히 있어도 조준 방향이 달라지므로, 걸을 때마다 다시 부릅니다.
function aim() {
  if (player.grab?.beats) return;             // 제압 동작이 몸의 방향을 정합니다
  if (stick.aim !== null) { player.angle = stick.aim; return; }
  if (!pointer.seen) return;
  const dx = pointer.x - player.x, dy = pointer.y - player.y;
  if (Math.hypot(dx, dy) > 4) player.angle = Math.atan2(dy, dx);
}

// 지금의 탄퍼짐(라디안). 총알은 겨눈 방향에서 좌우로 이 각도 안의 아무 데로나 나갑니다.
function spread() {
  const w = armed();
  return w.arc ? 0 : mix(w.spreadStill, w.spreadMove, player.loose) * DEG;
}

// 조준이 흐트러지는 정도는 실제로 움직인 속도를 따라갑니다. 그래서 연사하느라 느려지면 덜 퍼지고, 벽에 막혀 서 있으면 모입니다.
function settleAim(moved, dt) {
  const goal = RULES.speed ? Math.min(1, moved / dt / RULES.speed) : 0, time = armed().spreadTime;
  player.loose += (goal - player.loose) * (time ? easeTo(dt, 4 / time) : 1);   // spreadTime이 지나면 98%가 바뀌어 있습니다
}

/* ───────── 발사 ───────── */
// 연사 중인지. 방아쇠를 당기고 있어도 무기를 바꾸거나 탄약을 채우는 동안에는 쏘지 못합니다.
const firing = () => (trigger.held || trigger.tap) && !over && !player.load && !player.grab && !player.roll && !player.guard && !player.dizzy && player.ammo > 0 && player.born >= 1;

function shootPlayer(dt) {
  player.wait -= dt;
  for (const key in player.act) player.act[key] *= Math.exp(-12 * dt);
  runPoise(dt);
  if (player.slip) runSlip(dt);
  if (player.grab) runClinch(dt);
  else if (player.box) runPunch(dt);          // 치는 동안 누른 것은 다음 주먹으로 이어집니다
  else if (trigger.tap && !player.roll) {
    const e = clinchTarget();
    if (e) clinch(e);
    else if (canStrike()) strikeAt(strikeTarget());
    else if (!player.gun) trigger.tap = false;
  } else if (trigger.held && canStrike()) {   // 누르고 있으면 힘을 모았다가 강타
    player.charge += dt;
    Object.assign(player.act, { right: -Math.min(1, player.charge / CHARGE), bend: 0.3 });
    if (player.charge >= CHARGE) strikeAt(strikeTarget(), HEAVY);
  } else player.charge = 0;
  if (scene === 'game') pickUp();
  if (player.load && (player.load = Math.max(0, player.load - dt)) === 0) {
    player.ammo = armed().ammo;
    sound.ready();
  }
  if (player.swing) runSwing(dt);
  if (armed().draw) drawBack(dt);
  else while (player.wait <= 0 && firing()) fire();
  player.wait = Math.max(0, player.wait);
}

// 활: 누르고 있는 동안 당기고, 떼면 나갑니다. 톡 누르기만 하면 그냥 거둡니다.
const DRAW_LEAST = 0.35;                      // 이만큼은 당겨야 나갑니다
function drawBack(dt) {
  trigger.tap = false;
  if (firing()) {
    if (player.wait > 0 || player.draw >= 1) return;
    player.draw = Math.min(1, player.draw + dt / armed().draw);
    if (player.draw >= 1) sound.drawn();
    return;
  }
  const pull = player.draw;
  player.draw = 0;
  if (pull >= DRAW_LEAST && !trigger.held && !over && !player.load) fire((pull - DRAW_LEAST) / (1 - DRAW_LEAST));
}

// 몽둥이와 일본도: 뒤에서 앞으로 돌다가, 정면을 지나는 순간 앞에 있는 적을 모두 때립니다. 맞힌 횟수를 다 쓰면 부러집니다.
const SWING = { hit: 0.07, across: 0.14, time: 0.32 };
const swingTurn = t => t < SWING.across ? mix(-1.5, 1.3, t / SWING.across) : 1.3 * (1 - Ease.cubicOut(Math.min(1, (t - SWING.across) / (SWING.time - SWING.across))));
function runSwing(dt) {
  const before = player.swing, now = player.swing += dt, w = armed();
  if (now >= SWING.time) {
    player.swing = 0;
    if (player.ammo <= 0 && !player.load) { room.dry(); return; }   // 부러진 것을 끝까지 휘두른 다음에 놓습니다
  }
  if (before >= SWING.hit || now < SWING.hit || over || player.load) return;
  const reached = enemies.filter(e => {
    const gap = dist(e, player), off = Math.abs(wrap(Math.atan2(e.y - player.y, e.x - player.x) - player.angle));
    return e.born >= 1 && gap - e.def.radius < w.range && off < w.arc * DEG / 2 + Math.asin(Math.min(1, e.def.radius / gap)) && canSee(e, player);
  });
  if (!reached.length) return;
  tally.hit++;
  sound.thud(player.gun);
  if (!room.endless?.()) player.ammo--;
  if (player.ammo <= 0 || w.ammo === 1) scatter(player.x + Math.cos(player.angle) * 50, player.y + Math.sin(player.angle) * 50, 14, { n: 9, color: COLOR.orange, angle: player.angle, wide: 1.2 });
  for (const e of reached) wound(e, w.damage, Math.atan2(e.y - player.y, e.x - player.x), { knock: w.knock, stun: w.stun, by: player.gun });
}

// pull은 당긴 정도(0~1)입니다. 당기지 않는 무기는 언제나 1입니다.
function fire(pull = 1) {
  const id = player.gun, w = WEAPONS[id], half = spread(), cos = Math.cos(player.angle), sin = Math.sin(player.angle);
  trigger.tap = false;
  player.wait += w.fireEvery;
  sound.shot(id);
  if (w.kind === 'swung') { player.swing = 1e-6; tally.fired++; return; }
  if (w.kind === 'thrown') player.toss = 1;
  if (!room.endless?.()) player.ammo--;
  const from = w.kind === 'gun' ? 0 : Math.max(0, Math.min(BODY + w.size * 0.5, sightLine(player.x, player.y, player.angle) - 2));   // 벽에 붙어 던져도 벽 너머에서 나오지 않습니다
  for (let i = 0; i < w.pellets; i++) {       // 여러 발은 부채꼴을 고르게 나눈 칸마다 하나씩 나갑니다
    const angle = player.angle + ((i + Math.random()) / w.pellets * 2 - 1) * half;
    if (w.kind === 'gun') {
      if (castRay({ ...w, by: id, x: player.x, y: player.y, angle, muzzle: BODY * 1.9, mine: true })) tally.hit++;
    } else launch({
      x: player.x + cos * from, y: player.y + sin * from, angle,
      speed: w.bulletSpeed * mix(0.6, 1, pull) * (w.pellets > 1 ? random(0.88, 1.12) : 1),
      r: w.size, size: w.size, look: w.look, by: id, damage: w.damage, range: w.range * mix(0.4, 1, pull), knock: w.knock, stun: w.stun, thrown: w.kind === 'thrown', breaks: w.breaks, ammo: 1, home: { x: player.x, y: player.y },
      pierce: w.pierce, bounce: w.bounce, homing: w.homing, blast: w.blast, returns: w.returns,
    });
  }
  tally.fired += w.pellets;
  player.kx -= cos * w.kick;
  player.ky -= sin * w.kick;
  player.jolt.v += 120 + Math.min(200, w.kick);
  if (player.ammo <= 0) room.dry();
}

/* F: 손에 든 것을 통째로 던집니다. 맞은 적은 쓰러지고 무기는 거기서 끝나며, 빗나가면 떨어진 자리에서 남은 탄약째 다시 주울 수 있습니다.
   원래 던지는 무기는 클릭과 똑같이 던집니다. */
const HURL = { speed: 800, range: 300, size: 9, damage: 100, knock: 160 };
function hurl() {
  if (player.grab) { shove(); return; }
  const id = player.gun, w = armed();
  if (!id) heave();
  if (!id || over || player.grab || player.swing || player.roll || player.load || player.born < 1 || player.wait > 0 || player.ammo <= 0) return;
  if (scene === 'game') begin();
  if (w.kind === 'thrown') { fire(); return; }
  const from = Math.max(0, Math.min(BODY + 4, sightLine(player.x, player.y, player.angle) - 2));
  launch({
    ...HURL, r: HURL.size, x: player.x + Math.cos(player.angle) * from, y: player.y + Math.sin(player.angle) * from, angle: player.angle,
    by: id, look: 'bat', mark: id === 'katana' ? 'katana' : 'bat', thrown: true, hurled: true, ammo: player.ammo, home: { x: player.x, y: player.y },
  });
  tally.fired++;
  sound.shot('chair');
  if (scene === 'game' || (scene === 'enemies' && !lab.hand)) equip('');
  else if (!room.endless?.()) refill();
  player.draw = 0;
  player.toss = 1;
  player.wait = 0.3;
}

/* ───────── 무기 쥐기 ───────── */
function equip(id) {
  player.gun = id;
  player.ammo = armed().ammo;
  player.load = 0;
  player.wait = 0;
  player.draw = 0;
  player.swing = 0;
}

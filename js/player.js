// 플레이어의 동작: 걷기, 조준, 발사, 무기 바꾸기

/* ───────── 걷기 ───────── */
// 이동 방향입니다. 길이는 1을 넘지 않아 대각선도 같은 속도가 됩니다.
function steer() {
  if (stick.on) return [stick.x, stick.y];
  let dx = 0, dy = 0;
  for (const code of held) {
    dx += MOVE_KEYS[code][0];
    dy += MOVE_KEYS[code][1];
  }
  const length = Math.max(1, Math.hypot(dx, dy));
  return [dx / length, dy / length];
}

function movePlayer(dt) {
  settle(player.jolt, dt);
  player.mercy = Math.max(0, player.mercy - dt);
  player.got += dt;
  if (over === 'lost') return;
  const fromX = player.x, fromY = player.y, [dx, dy] = steer();
  player.bleed = Math.max(0, player.bleed - dt);
  if (player.bleed && (player.drip = (player.drip ?? 0) - dt) <= 0) { player.drip = 0.18; dripAt(player.x, player.y); }
  const speed = RULES.speed * (firing() || player.swing ? WEAPONS[player.gun].firePace : 1) * (player.bleed ? RULES.bleeding : 1) * RULES.gripped ** holders().length;
  player.vx = mix(player.vx, dx * speed, easeTo(dt, 22));   // 짧게 가속하고 미끄러지듯 멈춥니다
  player.vy = mix(player.vy, dy * speed, easeTo(dt, 22));
  stride(player, dt);
  player.kx *= Math.exp(-8 * dt);
  player.ky *= Math.exp(-8 * dt);
  player.x += (player.vx + player.kx) * dt;
  player.y += (player.vy + player.ky) * dt;
  for (let i = 0; i < 3; i++) {
    for (const o of [...enemies.filter(e => e.born >= 1 && e.mode !== 'hold'), ...covers]) {   // 적의 몸과 엄폐물은 뚫고 지나갈 수 없습니다
      const need = BODY + (o.def ? o.def.radius : COVER_RADIUS), gap = dist(player, o) || 1;
      if (gap >= need) continue;
      player.x += (player.x - o.x) / gap * (need - gap);
      player.y += (player.y - o.y) / gap * (need - gap);
    }
    player.x = clamp(player.x, WALL + BODY, world.w - WALL - BODY);
    player.y = clamp(player.y, WALL + BODY, world.h - WALL - BODY);
  }
  aim();
  settleAim(Math.hypot(player.x - fromX, player.y - fromY), dt);
}

/* ───────── 조준 ───────── */
// 플레이어가 움직이면 마우스가 가만히 있어도 조준 방향이 달라지므로, 걸을 때마다 다시 부릅니다.
function aim() {
  if (stick.aim !== null) { player.angle = stick.aim; return; }
  if (!pointer.seen) return;
  const dx = pointer.x - player.x, dy = pointer.y - player.y;
  if (Math.hypot(dx, dy) > 4) player.angle = Math.atan2(dy, dx);
}

// 지금의 탄퍼짐(라디안). 총알은 겨눈 방향에서 좌우로 이 각도 안의 아무 데로나 나갑니다.
function spread() {
  const w = WEAPONS[player.gun];
  return w.kind === 'melee' ? 0 : mix(w.spreadStill, w.spreadMove, player.loose) * DEG;
}

// 조준이 흐트러지는 정도는 실제로 움직인 속도를 따라갑니다. 그래서 연사하느라 느려지면 덜 퍼지고, 벽에 막혀 서 있으면 모입니다.
function settleAim(moved, dt) {
  const goal = RULES.speed ? Math.min(1, moved / dt / RULES.speed) : 0, time = WEAPONS[player.gun].spreadTime;
  player.loose += (goal - player.loose) * (time ? easeTo(dt, 4 / time) : 1);   // spreadTime이 지나면 98%가 바뀌어 있습니다
}

/* ───────── 발사 ───────── */
// 연사 중인지. 방아쇠를 당기고 있어도 무기를 바꾸거나 탄약을 채우는 동안에는 쏘지 못합니다.
const firing = () => (trigger.held || trigger.tap) && !over && !player.swap && !player.load && player.ammo > 0 && player.born >= 1;

function shootPlayer(dt) {
  player.wait -= dt;
  if (player.swap) runSwap(dt);
  if (player.swing) runSwing(dt);
  if (player.load && (player.load = Math.max(0, player.load - dt)) === 0) {
    player.ammo = WEAPONS[player.gun].ammo;
    sound.ready();
  }
  while (player.wait <= 0 && firing() && !player.swing) fire();
  player.wait = Math.max(0, player.wait);
}

function fire() {
  const id = player.gun, w = WEAPONS[id], half = spread(), cos = Math.cos(player.angle), sin = Math.sin(player.angle);
  trigger.tap = false;
  player.wait += w.fireEvery;
  sound.shot(id);
  if (w.kind === 'melee') {
    tally.fired++;
    player.swing = { t: 0, time: Math.min(0.16, w.fireEvery * 0.6), hit: new Set(), way: player.flip, struck: false };
    player.flip *= -1;                        // 한 번은 오른쪽에서, 한 번은 왼쪽에서
    runSwing(0);
    return;
  }
  if (!room.endless?.()) player.ammo--;
  for (let i = 0; i < w.pellets; i++) {       // 여러 발은 부채꼴을 고르게 나눈 칸마다 하나씩 나갑니다
    const angle = player.angle + ((i + Math.random()) / w.pellets * 2 - 1) * half;
    if (w.kind === 'gun') {
      if (castRay({ ...w, x: player.x, y: player.y, angle, muzzle: BODY * 1.9, mine: true })) tally.hit++;
    } else launch({
      x: player.x + cos * (BODY + w.size * 0.5), y: player.y + sin * (BODY + w.size * 0.5), angle,
      speed: w.bulletSpeed * (w.pellets > 1 ? random(0.88, 1.12) : 1),
      r: w.size, size: w.size, look: w.look, damage: w.damage, range: w.range, knock: w.knock, stun: w.stun,
      pierce: w.pierce, bounce: w.bounce, homing: w.homing, blast: w.blast, returns: w.returns,
    });
  }
  tally.fired += w.pellets;
  player.kx -= cos * w.kick;
  player.ky -= sin * w.kick;
  player.jolt.v += 120 + Math.min(200, w.kick);
  if (player.ammo <= 0) room.dry();
}

/* ───────── 휘두르기 ─────────
   휘두르는 짧은 동안 닿는 범위에 들어온 것을 한 번씩 때립니다. 헛치면 닳지 않습니다. */
function runSwing(dt) {
  const s = player.swing, w = WEAPONS[player.gun], half = w.arc * DEG / 2;
  s.t += dt;
  const inside = (o, r) => {
    const gap = dist(o, player);
    return gap - r < BODY + w.reach && Math.abs(wrap(Math.atan2(o.y - player.y, o.x - player.x) - player.angle)) < half + Math.asin(Math.min(1, r / Math.max(gap, r)));
  };
  if (!over) {
    for (const e of [...enemies]) {
      if (e.born < 1 || s.hit.has(e) || !inside(e, e.def.radius) || !canSee(player, e)) continue;
      s.hit.add(e);
      if (!s.struck) tally.hit++;
      s.struck = true;
      sound.thud(player.gun);
      wound(e, w.damage, Math.atan2(e.y - player.y, e.x - player.x), { knock: w.knock, stun: w.stun });
    }
    for (const o of [...covers]) if (!s.hit.has(o) && inside(o, COVER_RADIUS)) {
      s.hit.add(o);
      sound.thud(player.gun);
      hitCover(o, w.damage);
    }
  }
  if (s.t < s.time) return;
  player.swing = null;
  if (s.struck && !room.endless?.()) player.ammo--;
  if (player.ammo <= 0) room.dry();
}

/* ───────── 무기 바꾸기 ───────── */
function equip(id) {
  player.gun = id;
  player.ammo = WEAPONS[id].ammo;
  player.load = 0;
  player.wait = 0;
  player.swing = null;
}

// 룰렛을 돌려 to에서 멈춥니다. 도는 동안에는 쏠 수 없습니다.
function startSwap(to) {
  const others = shuffle(WEAPON_IDS.filter(id => id !== to && id !== player.gun));
  player.ammo = 0;
  player.swing = null;
  player.swap = { t: 0, time: Math.max(0.05, RULES.swap), to, reel: [player.gun, ...others.slice(0, 3), to], tick: 0 };
}
const reelAt = s => Ease.cubicOut(clamp(s.t / s.time, 0, 1)) * (s.reel.length - 1);   // 처음에 빠르고 끝에서 느려집니다

function runSwap(dt) {
  const s = player.swap;
  s.t += dt;
  const at = Math.round(reelAt(s));
  if (at !== s.tick) { s.tick = at; sound.tick(at); }
  if (s.t < s.time) return;
  player.swap = null;
  equip(s.to);
  player.got = 0;
  tally.guns++;
  sound.grab();
}

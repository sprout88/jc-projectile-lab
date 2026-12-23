// 적의 행동. 움직이는 법(MOVE)과 공격하는 법(ATTACK)을 적마다 하나씩 골라 씁니다(js/enemies.js의 move와 attack)

/* s는 이번 걸음에 본 것: gap 플레이어까지의 거리, nx/ny 그 방향, off 몸을 더 돌려야 하는 각도, blocked 아군이 사선을 막고 있는지
   결과는 가고 싶은 방향이고, 길이 1이 제 속도입니다. */
const MOVE = {
  still: () => [0, 0],
  chase(e, s) {                               // 살짝 갈지자로 다가옵니다
    const sway = s.gap > 120 ? Math.sin(e.t * 1.7) * 0.4 : 0;
    return [s.nx - s.ny * sway, s.ny + s.nx * sway];
  },
  keep(e, s) {                                // 알맞은 거리를 두고, 그 안에서는 옆걸음을 칩니다
    const want = s.gap > e.def.range ? 1 : s.gap < e.def.range * 0.6 ? -1 : 0, side = e.side * (want ? 0.25 : 0.5);
    return [s.nx * want - s.ny * side, s.ny * want + s.nx * side];
  },
};

/* 공격. 결과는 걸음의 배율입니다(0이면 멈춰 섬). 어떤 공격이든 wind가 0에서 1까지 차오르는 예고를 먼저 보여 줍니다. */
const ATTACK = {
  none: () => 1,

  shoot(e, dt, s) {
    e.wait = s.blocked ? Math.max(e.wait - dt, TELL) : e.wait - dt;   // 쏠 수 없는 동안에는 예고 직전에서 기다립니다
    e.wind = clamp(1 - e.wait / TELL, 0, 1);
    if (e.wait > 0 || Math.abs(s.off) > 0.25) return 1;
    volley(e, e.def.pellets, e.def.fan);
    e.wait = e.def.fireEvery * random(0.85, 1.15);
    return 1;
  },

  lunge(e, dt, s) {                           // 움츠렸다가(coil) 겨눈 쪽으로 곧장 튀어 나갑니다(dash)
    const reach = e.def.radius + BODY;
    if (e.mode === 'dash') {
      e.clock -= dt;
      if (s.gap < reach + 7) {
        hurtPlayer(e.angle, e.def.damage, 380);
        e.jolt.v -= 160;
        e.clock = 0;
      }
      if (e.clock <= 0) { e.mode = ''; e.wait = e.def.fireEvery; }
      return 0;
    }
    if (e.mode === 'coil') {
      e.wind += dt / 0.45;
      if (e.wind < 1) return 0.05;
      Object.assign(e, { mode: 'dash', clock: 0.26, wind: 0 });
      sound.dash();
      return 0;
    }
    e.wait -= dt;
    if (e.wait <= 0 && s.gap < 155 && Math.abs(s.off) < 0.5) { e.mode = 'coil'; e.wind = 0; }
    return s.gap < reach + 24 ? 0 : 1;
  },

  snipe(e, dt, s) {                           // 붉은 선으로 겨누다가, 선이 굵어지면 방향을 굳히고 쏩니다
    if (e.mode === 'aim') {
      e.wind += dt / e.def.aim;
      if (e.wind < 1) return 0;
      volley(e, 1, 0);
      Object.assign(e, { mode: '', wind: 0, wait: e.def.fireEvery * random(0.85, 1.15) });
      return 0;
    }
    e.wait -= dt;
    if (e.wait <= 0 && s.gap < e.def.range * 1.6 && Math.abs(s.off) < 0.4) { e.mode = 'aim'; e.wind = 0; sound.aim(); }
    return 1;
  },
};
const LOCK = 0.72;                            // 저격이 방향을 굳히는 때(조준 시간의 비율)

// n발을 fan도의 부채꼴에 고르게 나누어 쏩니다. 360도면 고리입니다.
function volley(e, n, fan) {
  const d = e.def, tip = d.radius + d.bulletSize + 2, gaps = fan >= 360 ? n : Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const a = e.angle + (n > 1 ? (i / gaps - 0.5) * fan * DEG : 0);
    launch({
      x: e.x + Math.cos(a) * tip, y: e.y + Math.sin(a) * tip, angle: a, speed: d.bulletSpeed, r: d.bulletSize, size: d.bulletSize,
      look: d.homing ? 'missile' : 'shot', mine: false, owner: e, damage: d.damage, homing: d.homing ?? 0, range: d.homing ? d.bulletSpeed * 6 : 4000,
    });
  }
  e.jolt.v += 170;
  sound.enemyShot();
}

function act(e, dt) {
  const d = e.def, dx = player.x - e.x, dy = player.y - e.y, gap = Math.hypot(dx, dy) || 1;
  const s = { gap, nx: dx / gap, ny: dy / gap, toward: Math.atan2(dy, dx) };
  s.off = wrap(s.toward - e.angle);
  // 아군이 사선을 막고 있으면 쏘지 않고 옆으로 비켜섭니다
  s.blocked = d.attack === 'shoot' && RULES.friendly && d.move !== 'still'
    && enemies.some(o => o !== e && o.born >= 1 && dist(o, e) < gap && offLine(o, e, player) < o.def.radius + 4);

  const locked = e.mode === 'dash' || (e.mode === 'coil' && e.wind > 0.55) || (e.mode === 'aim' && e.wind > LOCK);
  if (!locked) e.angle += clamp(s.off, -d.turn * dt, d.turn * dt);

  const pace = ATTACK[d.attack](e, dt, s);
  if (e.mode === 'dash') {
    e.vx = Math.cos(e.angle) * (360 + d.speed * 1.5);
    e.vy = Math.sin(e.angle) * (360 + d.speed * 1.5);
    return;
  }
  let [wx, wy] = s.blocked ? [-s.ny * e.side, s.nx * e.side] : MOVE[d.move](e, s);
  for (const o of covers) {                   // 엄폐물은 미리 비껴갑니다
    const c = dist(o, e);
    if (c > COVER_RADIUS + d.radius + 26 || d.move === 'still') continue;
    const ox = (e.x - o.x) / c, oy = (e.y - o.y) / c, k = 1 - (c - COVER_RADIUS - d.radius) / 26;
    wx += (ox - oy * e.side * 0.8) * k;
    wy += (oy + ox * e.side * 0.8) * k;
  }
  const length = Math.max(1, Math.hypot(wx, wy)), speed = d.speed * pace;
  e.vx = mix(e.vx, wx / length * speed, easeTo(dt, 7));   // 부드럽게 빨라지고 느려집니다
  e.vy = mix(e.vy, wy / length * speed, easeTo(dt, 7));
}

function moveEnemy(e, dt) {
  const d = e.def;
  if (e.dead) return;
  e.t += dt;
  settle(e.jolt, dt);
  e.hurt = Math.max(0, e.hurt - dt * 8);
  e.shown = mix(e.shown, Math.max(0, e.hp), easeTo(dt, 14));
  if (e.born < 1) {
    if ((e.born += dt / BIRTH) < 1) return;
    e.born = 1;
  }
  const still = d.move === 'still';
  if (e.stun > 0) {                           // 경직: 움직이지도 쏘지도 못하고, 발사 대기도 멈춥니다
    e.vx = e.vy = 0;
    if ((e.stun -= dt) <= 0 && RULES.staggerReset) e.wait = d.fireEvery;
  } else if (!over && !room.frozen?.()) act(e, dt);
  else e.vx = e.vy = 0;
  stride(e, dt);
  e.kx *= Math.exp(-8 * dt);
  e.ky *= Math.exp(-8 * dt);
  e.x += (e.kx + (still ? 0 : e.vx)) * dt;
  e.y += (e.ky + (still ? 0 : e.vy)) * dt;
  for (const o of enemies) {                  // 서로 겹치면 밀려납니다. 고정된 적은 고정된 적에게만 밀립니다
    if (o === e || o.born < 1 || (still && o.def.move !== 'still')) continue;
    pushOut(e, o, d.radius + o.def.radius, 0.5);
  }
  if (!still) {
    if (!over) pushOut(e, player, d.radius + BODY, 1);
    for (const o of covers) pushOut(e, o, d.radius + COVER_RADIUS, 1);
  }
  const edge = WALL + d.radius;
  e.x = clamp(e.x, edge, world.w - edge);
  e.y = clamp(e.y, edge, world.h - edge);
}

function pushOut(e, o, need, k) {
  const dx = e.x - o.x, dy = e.y - o.y, gap = Math.hypot(dx, dy) || 1;
  if (gap >= need) return;
  e.x += dx / gap * (need - gap) * k;
  e.y += dy / gap * (need - gap) * k;
}

// 점 p에서 선분 ab까지의 거리입니다.
function offLine(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

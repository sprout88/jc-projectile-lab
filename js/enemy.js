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
  orbit(e, s) {                               // 플레이어 둘레를 한 방향으로 돕니다
    const a = Math.atan2(-s.ny, -s.nx) + e.side * 0.8, edge = WALL + e.def.radius + 4;
    const dx = clamp(player.x + Math.cos(a) * e.def.range, edge, world.w - edge) - e.x;
    const dy = clamp(player.y + Math.sin(a) * e.def.range, edge, world.h - edge) - e.y, d = Math.hypot(dx, dy);
    if (d < 14) e.side *= -1;                 // 구석에 막히면 반대로 돕니다
    return d ? [dx / d, dy / d] : [0, 0];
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

  barrage(e, dt, s) {                         // 부채꼴 두 번, 그다음은 사방으로. 체력이 절반 아래면 더 자주 쏩니다
    const rage = e.hp < e.full / 2 ? 0.62 : 1, ringNext = e.volleys % 3 === 2, tell = ringNext ? 0.8 : 0.55;
    e.wait -= dt;
    e.wind = clamp(1 - e.wait / tell, 0, 1);
    if (e.wait > 0 || (!ringNext && Math.abs(s.off) > 0.3)) return e.wind > 0 ? 0.25 : 1;
    if (ringNext) volley(e, Math.round(e.def.pellets * 2.2), 360); else volley(e, e.def.pellets, e.def.fan);
    e.volleys++;
    e.squash.v += 10;
    shake(5);
    e.wait = e.def.fireEvery * rage;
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
      e.squash.v += 12;
      sound.dash();
      return 0;
    }
    e.wait -= dt;
    if (e.wait <= 0 && s.gap < 155 && Math.abs(s.off) < 0.5) { e.mode = 'coil'; e.wind = 0; }
    return s.gap < reach + 24 ? 0 : 1;
  },

  bash(e, dt, s) {                            // 방패를 당겼다가 내지릅니다
    const reach = e.def.radius * 1.4 + BODY;
    e.wait -= dt;
    if (e.mode === 'coil') {
      e.wind += dt / 0.45;
      if (e.wind < 1) return 0.2;
      Object.assign(e, { mode: '', wind: 0, wait: e.def.fireEvery });
      e.jolt.v -= 260;
      sound.dash();
      if (s.gap < reach + 22 && Math.abs(s.off) < 1) hurtPlayer(e.angle, e.def.damage, 620);
      return 0;
    }
    if (e.wait <= 0 && s.gap < reach + 14 && Math.abs(s.off) < 0.7) { e.mode = 'coil'; e.wind = 0; }
    return s.gap < reach + 6 ? 0 : 1;
  },

  fuse(e, dt, s) {                            // 달라붙으면 불이 붙고, 점점 빨리 깜빡이다가 터집니다
    if (e.mode !== 'lit') {
      if (s.gap < e.def.radius + BODY + 44) { e.mode = 'lit'; e.clock = e.def.fuse; sound.fuse(); }
      return 1;
    }
    e.clock -= dt;
    e.wind = clamp(1 - e.clock / e.def.fuse, 0, 1);
    if (e.clock <= 0) kill(e, e.angle, false);
    return 0.45;
  },

  bite(e, dt, s) {                            // 닿은 채로 잠깐 벼르다가 뭅니다
    e.wait -= dt;
    const touching = s.gap < e.def.radius + BODY + 9;
    e.wind = clamp(e.wind + (touching && e.wait <= 0 ? dt / 0.28 : -dt * 4), 0, 1);
    if (e.wind < 1) return touching ? 0.2 : 1;
    e.wind = 0;
    e.wait = e.def.fireEvery;
    e.squash.v += 12;
    sound.dash();
    hurtPlayer(s.toward, e.def.damage, 300);
    return 0;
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
  e.squash.v -= 4;
  ring(e.x + Math.cos(e.angle) * tip, e.y + Math.sin(e.angle) * tip, { from: 3, to: 16 + n, width: 6, life: 0.2, color: COLOR.red });
  sound.enemyShot(d.boss);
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
  if (e.dead) return;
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
  settle(e.squash, dt);
  e.hurt = Math.max(0, e.hurt - dt * 8);
  e.shown = mix(e.shown, Math.max(0, e.hp), easeTo(dt, 5));
  if (e.born < 1) {
    if ((e.born += dt / BIRTH) < 1) return;
    e.born = 1;                               // 쿵 하고 내려앉습니다
    e.squash.v -= 12;
    sound.land(d.boss);
    shake(d.boss ? 12 : 1.5);
    burst(e.x, e.y + d.radius * 0.5, { n: 6, far: [d.radius, d.radius * 2.2], r: [3, 6], life: [0.25, 0.45], shape: 'puff', colors: [COLOR.shade] });
  }
  const fromX = e.x, fromY = e.y, still = d.move === 'still';
  if (e.stun > 0) {                           // 경직: 움직이지도 쏘지도 못하고, 발사 대기도 멈춥니다
    e.vx = e.vy = 0;
    if ((e.stun -= dt) <= 0 && RULES.staggerReset) e.wait = d.fireEvery;
  } else if (!over && !room.frozen?.()) act(e, dt);
  else e.vx = e.vy = 0;
  if (e.dead) return;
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
  e.step += Math.hypot(e.x - fromX, e.y - fromY) / 9;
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

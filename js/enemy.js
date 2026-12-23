// 적의 행동. 움직이는 법(MOVE)과 공격하는 법(ATTACK)을 적마다 하나씩 골라 씁니다(js/enemies.js의 move와 attack)

/* s는 이번 걸음에 본 것: gap 플레이어까지의 거리, nx/ny 그 방향, off 몸을 더 돌려야 하는 각도, clear 가로막는 벽이 없는지, open 곧장 걸어갈 수 있는지, mx/my 걸어가야 할 방향, blocked 아군이 사선을 막고 있는지
   결과는 가고 싶은 방향이고, 길이 1이 제 속도입니다. */
const MOVE = {
  still: () => [0, 0],
  chase(e, s) {                               // 살짝 갈지자로 다가옵니다
    const sway = s.open && s.gap > 120 ? Math.sin(e.t * 1.7) * 0.4 : 0;
    return [s.mx - s.my * sway, s.my + s.mx * sway];
  },
  keep(e, s) {                                // 보이는 곳까지 나와 알맞은 거리를 두고, 그 안에서는 옆걸음을 칩니다. 문틈으로 겨우 보일 때는 옆걸음에 놓치지 않게 서 있습니다
    const want = s.gap > e.def.range || !s.clear || !onScreen(e) ? 1 : s.gap < e.def.range * 0.6 ? -1 : 0, side = s.open ? e.side * (want ? 0.25 : 0.5) : 0, [x, y] = want > 0 ? [s.mx, s.my] : [s.nx, s.ny];
    return [x * want - s.ny * side, y * want + s.nx * side];
  },
};

/* 공격. 결과는 걸음의 배율입니다(0이면 멈춰 섬). 어떤 공격이든 wind가 0에서 1까지 차오르는 예고를 먼저 보여 줍니다. */
const ATTACK = {
  none: () => 1,

  shoot(e, dt, s) {                           // 붉은 선이 나를 끝까지 따라오다가 쏩니다. 달리거나 굴러서는 못 피하고, 벽 뒤로 숨으면 거둡니다
    if (e.mode === 'aim') {
      if (!s.clear) { Object.assign(e, { mode: '', wind: 0, wait: 0.4 }); return 1; }
      e.angle = s.toward;
      e.wind += dt / e.def.aim;
      if (e.wind < 1) return 0;
      volley(e);
      Object.assign(e, { mode: '', wind: 0, wait: e.def.fireEvery * random(0.85, 1.15) });
      return 0;
    }
    e.wait -= dt;
    if (e.wait <= 0 && s.clear && !s.blocked && onScreen(e) && s.gap < Math.min(e.def.far, e.def.range * 1.6) && Math.abs(s.off) < 0.4) { e.mode = 'aim'; e.wind = 0; sound.aim(); }
    return 1;
  },

  charge(e, dt, s) {                          // 움츠렸다가(coil) 곧장 달립니다(dash). 닿으면 찌르고, 빗나가면 숨을 고릅니다(tired)
    const d = e.def;
    if (e.mode === 'dash') {
      e.clock -= dt;
      if (s.gap < d.radius + BODY + 7 && Math.abs(s.off) < 1.2) {
        if (!answered(e, true) && hurtPlayer(e.angle, d.damage, 200, FOE_TOOLS[e.type])) player.bleed = Math.max(player.bleed, d.bleed ?? 0);
        e.clock = 0;
      }
      if (e.clock <= 0 || sightLine(e.x, e.y, e.angle) < d.radius + 5) rest(e);
      return 0;
    }
    if (resting(e, dt)) return 0;
    if (e.mode === 'coil') {
      e.wind += dt / 0.4;
      if (e.wind >= 1) { Object.assign(e, { mode: 'dash', clock: d.charge * 1.35 / d.dash, wind: 0 }); sound.dash(); }
      return 0.05;
    }
    e.wait -= dt;
    if (e.wait <= 0 && s.open && onScreen(e) && s.gap < d.charge && Math.abs(s.off) < 0.3) { e.mode = 'coil'; e.wind = 0; }
    return s.gap < d.radius + BODY + 30 ? 0 : 1;
  },

  swing(e, dt, s) {                           // 주먹이나 몽둥이를 뒤로 당겼다가 때립니다
    const reach = e.def.radius + BODY + e.def.reach - 18;
    if (resting(e, dt)) return 0;
    if (e.mode === 'coil') {
      e.wind += dt / e.def.windup;
      if (e.wind < 1) return 0.25;
      rest(e);
      if (FOE_TOOLS[e.type]) sound.swing(); else {   // 주먹은 한 걸음 내디디며 뻗습니다
        sound.punch();
        e.kx += Math.cos(e.angle) * 150;
        e.ky += Math.sin(e.angle) * 150;
      }
      if (s.gap < reach + 12 && Math.abs(s.off) < e.def.sweep * DEG / 2 && s.clear && !answered(e)) hurtPlayer(e.angle, e.def.damage, e.def.push, FOE_TOOLS[e.type] ?? 'bat');
      if (e.string > 0 && e.mode === 'tired') {   // 이어 칩니다. 뒤의 주먹은 짧게만 당깁니다
        e.string--;
        Object.assign(e, { mode: 'coil', wind: 1 - Math.min(1, 0.34 / e.def.windup) });
      }
      return 0;
    }
    e.wait -= dt;
    if (e.wait <= 0 && s.clear && s.gap < reach && Math.abs(s.off) < 0.6) { e.mode = 'coil'; e.wind = 0; e.string = Math.floor(random(0, e.def.combo ?? 1)); }
    return s.clear && s.gap < reach - 14 ? 0 : 1;
  },
};

function rest(e) { Object.assign(e, { mode: 'tired', clock: e.def.rest, wind: 0 }); }
function resting(e, dt) {
  if (e.mode !== 'tired') return false;
  if ((e.clock -= dt) <= 0) Object.assign(e, { mode: '', wait: e.def.fireEvery * random(0.6, 1) });
  return true;
}

// 총을 쏩니다. 여러 발이면 fan도의 부채꼴에 고르게 나눕니다.
function volley(e) {
  const d = e.def, n = d.pellets, gaps = d.fan >= 360 ? n : Math.max(1, n - 1);
  for (let i = 0; i < n; i++) castRay({
    x: e.x, y: e.y, angle: e.angle + (n > 1 ? (i / gaps - 0.5) * d.fan * DEG : 0), muzzle: d.radius * 1.9,
    range: d.far, damage: d.damage, knock: 60, owner: e, mine: false, by: FOE_TOOLS[e.type],
  });
  e.jolt.v += 170;
  sound.enemyShot(n > 1 || d.damage > 1);
}

function act(e, dt) {
  const d = e.def, dx = player.x - e.x, dy = player.y - e.y, gap = Math.hypot(dx, dy) || 1;
  const s = { gap, nx: dx / gap, ny: dy / gap, toward: Math.atan2(dy, dx) };
  s.off = wrap(s.toward - e.angle);
  // 아군이 사선을 막고 있으면 쏘지 않고 옆으로 비켜섭니다
  s.clear = d.attack === 'none' || canSee(e, player);
  s.blocked = d.attack === 'shoot' && RULES.friendly && d.move !== 'still'
    && enemies.some(o => o !== e && o.born >= 1 && dist(o, e) < gap && offLine(o, e, player) < o.def.radius + 4);

  const locked = e.mode === 'dash' || e.mode === 'tired' || (e.mode === 'coil' && e.wind > 0.55) || e.mode === 'aim';
  s.open = canWalk(e, player, d.radius - 1);
  [s.mx, s.my] = s.open || d.move === 'still' ? [s.nx, s.ny] : wayToMe(e, dt);
  const look = s.clear ? s.off : wrap(Math.atan2(s.my, s.mx) - e.angle);   // 내가 보이지 않으면 걷는 쪽을 봅니다
  if (!locked) e.angle += clamp(look, -d.turn * dt, d.turn * dt);

  const waits = !e.mode && !mayAttack(e);
  const pace = waits ? 0.75 : ATTACK[d.attack](e, dt, s);
  if (e.mode === 'dash') {
    e.vx = Math.cos(e.angle) * d.dash;
    e.vy = Math.sin(e.angle) * d.dash;
    return;
  }
  let [wx, wy] = s.blocked ? [-s.ny * e.side, s.nx * e.side] : waits ? circle(e, s) : MOVE[d.move](e, s);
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
  regain(e, dt);
  if (e.mode === 'held') { drag(e, dt); stride(e, dt); return; }
  const still = d.move === 'still';
  if (e.stun > 0) {                           // 경직: 움직이지도 쏘지도 못하고, 발사 대기도 멈춥니다
    e.vx = e.vy = 0;
    if ((e.stun -= dt) <= 0) {
      if (e.daze) e.angle = e.dazeAngle;      // 누웠던 쪽을 보며 일어납니다
      e.daze = 0;
      if (RULES.staggerReset) e.wait = d.fireEvery;
    }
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
  const bumped = !still && keepOut(e, d.radius);
  if (bumped && e.mode === 'dash') rest(e);   // 벽이나 가구를 들이받으면 돌진이 끝납니다
  const edge = WALL + d.radius;
  if (e.flung) tumbleInto(e, bumped || e.x < edge || e.y < edge || e.x > world.w - edge || e.y > world.h - edge);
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

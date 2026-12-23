// 탄: 날아가고, 튕기고, 꿰뚫고, 따라가고, 터집니다. 어떤 무기의 탄이든, 적의 탄이든 모두 여기의 한 가지 규칙을 따릅니다

const BULLET_LIMIT = 1500;                    // 슬라이더를 끝까지 올려도 멈추지 않게, 넘치면 가장 오래된 탄부터 지웁니다
function launch(o) {
  if (bullets.length >= BULLET_LIMIT) bullets.shift();
  bullets.push({ age: 0, gone: 0, damage: 1, knock: 0, pierce: 0, bounce: 0, homing: 0, blast: 0, chain: 0, returns: false, back: false, hit: new Set(), trail: [], pop: 0, ...o });
}

function moveBullets(dt) {
  for (const b of bullets) {
    b.age += dt;
    b.pop = Math.max(0, b.pop - dt * 5);
    steerBullet(b, dt);
    if (b.look === 'flame') b.r = b.size * (0.5 + 1.7 * Math.min(1, b.gone / b.range));   // 불길은 나아가며 부풉니다
    if (b.look === 'seeker' || b.look === 'missile' || b.look === 'disc') { b.trail.push(b.x, b.y); if (b.trail.length > 20) b.trail.splice(0, 2); }
    if ((b.look === 'rocket' || b.look === 'missile') && Math.random() < dt * 45)
      bit({ x: b.x - Math.cos(b.angle) * 12, y: b.y - Math.sin(b.angle) * 12, shape: 'puff', to: b.angle + Math.PI + random(-0.5, 0.5), far: random(6, 26), r: random(3, 6), life: random(0.25, 0.5), color: Math.random() < 0.3 ? COLOR.grey : COLOR.shade });
    const speed = b.speed * (b.look === 'rocket' ? Math.min(1.2, 0.4 + b.age * 2.6) : 1);   // 로켓은 천천히 떠나 빨라집니다
    const steps = Math.max(1, Math.ceil(speed * dt / clamp(b.r, 3, 9))), hop = speed * dt / steps;   // 빠른 탄이 적을 건너뛰지 않게 나눠서 움직입니다
    for (let i = 0; i < steps && !b.dead; i++) {
      b.x += Math.cos(b.angle) * hop;
      b.y += Math.sin(b.angle) * hop;
      b.gone += hop;
      if (!b.back && b.gone >= b.range) finish(b);
      if (!b.dead) touch(b);
    }
  }
  bullets = bullets.filter(b => !b.dead);
}

// 유도하는 탄은 상대 쪽으로 조금씩 방향을 틀고, 되돌아오는 탄은 손으로 향합니다.
function steerBullet(b, dt) {
  if (b.back) {
    b.angle = Math.atan2(player.y - b.y, player.x - b.x);
    if (dist(b, player) < BODY + b.r) { b.dead = true; sound.grab(); player.squash.v += 4; }
    return;
  }
  if (!b.homing) return;
  let goal = null;
  if (!b.mine) goal = over ? null : player;
  else {
    let least = 560;
    for (const e of enemies) {                // 가깝고, 가는 방향 앞쪽에 있는 적을 먼저 노립니다
      if (e.born < 1 || b.hit.has(e)) continue;
      const cost = dist(b, e) * (1 + Math.abs(wrap(Math.atan2(e.y - b.y, e.x - b.x) - b.angle)) * 0.5);
      if (cost < least) { least = cost; goal = e; }
    }
  }
  if (goal) b.angle += clamp(wrap(Math.atan2(goal.y - b.y, goal.x - b.x) - b.angle), -b.homing * DEG * dt, b.homing * DEG * dt);
}

// 사거리 끝
function finish(b) {
  if (b.returns) { b.back = true; b.hit.clear(); return; }
  if (b.blast) { burstBullet(b); return; }
  b.dead = true;
  if (b.look !== 'flame') ring(b.x, b.y, { from: 2, to: b.r * 2.2, width: 3, life: 0.2, color: b.mine ? COLOR.orange : COLOR.red });
}

function burstBullet(b) {
  b.dead = true;
  const landed = explode(b.x, b.y, { r: b.blast, damage: b.damage, knock: b.knock, mine: b.mine, hurt: b.mine ? 0 : b.damage });
  if (b.mine && landed && !b.scored) { b.scored = true; tally.hit++; }
}

// (nx, ny) 쪽을 보는 면에 부딪혔습니다. 튕기거나, 돌아가거나, 터지거나, 사라집니다.
function strike(b, nx, ny) {
  if (b.bounce > 0) {
    b.bounce--;
    const vx = Math.cos(b.angle), vy = Math.sin(b.angle), into = vx * nx + vy * ny;
    if (into < 0) b.angle = Math.atan2(vy - 2 * into * ny, vx - 2 * into * nx);
    b.hit.clear();
    b.pop = 1;
    sound.ping();
    ring(b.x, b.y, { from: 3, to: 20, width: 5, life: 0.25, color: COLOR.orange });
    return;
  }
  if (b.returns) { b.back = true; b.hit.clear(); sound.ping(); return; }
  if (b.blast) { burstBullet(b); return; }
  b.dead = true;
  if (b.look === 'flame') return;
  sound.wall();
  burst(b.x, b.y, { n: 4, angle: Math.atan2(ny, nx), wide: 1.1, far: [10, 44], r: [2, 5], life: [0.15, 0.35], shape: 'spark', colors: [b.mine ? COLOR.orange : COLOR.red, COLOR.ink] });
}

const near = (b, o, r) => Math.hypot(b.x - o.x, b.y - o.y) < r;

function touch(b) {
  const edge = WALL + Math.min(b.r, 6);
  const nx = b.x < edge ? 1 : b.x > world.w - edge ? -1 : 0, ny = b.y < edge ? 1 : b.y > world.h - edge ? -1 : 0;
  if (nx || ny) {
    b.x = clamp(b.x, edge, world.w - edge);
    b.y = clamp(b.y, edge, world.h - edge);
    if (b.back) return;
    if (!b.bounce && !b.blast && b.look !== 'flame' && !b.returns) onGround(g => paint(g, disc(b.x, b.y, 3), COLOR.grey, 0));   // 총알 자국
    if (nx) strike(b, nx, 0);
    if (ny && !b.dead && !b.back) strike(b, 0, ny);
    return;
  }

  const cover = !b.back && covers.find(o => near(b, o, COVER_RADIUS + b.r));
  if (cover) {                                // 엄폐물은 누구의 탄이든 막고, 막은 만큼 닳습니다
    const a = Math.atan2(b.y - cover.y, b.x - cover.x), far = COVER_RADIUS + b.r + 0.5;
    b.x = cover.x + Math.cos(a) * far;
    b.y = cover.y + Math.sin(a) * far;
    if (!b.blast) hitCover(cover, b.mine ? b.damage : b.damage * 10, b.angle);
    strike(b, Math.cos(a), Math.sin(a));
    return;
  }

  if (b.mine) for (const m of bullets) {      // 적의 미사일은 쏘아 떨어뜨릴 수 있습니다
    if (m.mine || !m.homing || m.dead || !near(b, m, m.r + b.r + 4)) continue;
    m.dead = true;
    sound.crack();
    ring(m.x, m.y, { from: 4, to: 34, width: 8, life: 0.3, color: COLOR.red });
    burst(m.x, m.y, { n: 8, far: [16, 60], r: [3, 6], colors: [COLOR.ink, COLOR.red] });
    if (b.blast) burstBullet(b); else if (b.pierce > 0) b.pierce--; else if (!b.back) b.dead = true;
    if (b.dead) return;
  }

  if (b.mine || RULES.friendly) for (const e of enemies) {
    if (e === b.owner || e.born < 1 || b.hit.has(e)) continue;
    const d = e.def, a = Math.atan2(b.y - e.y, b.x - e.x);
    if (d.guard && !b.pierce && !b.back && near(b, e, d.radius * 1.4 + b.r) && Math.abs(wrap(a - e.angle)) < d.guard * DEG / 2) {   // 방패
      e.jolt.v += 90;
      sound.clang();
      const far = d.radius * 1.4 + b.r + 1;
      b.x = e.x + Math.cos(a) * far;
      b.y = e.y + Math.sin(a) * far;
      strike(b, Math.cos(a), Math.sin(a));
      return;
    }
    if (!near(b, e, d.radius + b.r)) continue;
    b.hit.add(e);
    if (b.blast) { burstBullet(b); return; }
    if (b.mine && !b.scored) { b.scored = true; tally.hit++; }
    wound(e, b.mine ? b.damage : b.damage * 10, b.angle, { knock: b.knock, mine: b.mine });
    if (b.chain) zap(e, b.chain, b.damage, new Set([e]));
    if (b.pierce > 0) { b.pierce--; continue; }
    if (b.back) continue;
    b.dead = true;
    return;
  }

  if (!b.mine && !over && player.mercy <= 0 && near(b, player, BODY + b.r * 0.8)) {
    b.dead = true;
    if (b.homing) blastAt(b.x, b.y, 34);
    hurtPlayer(b.angle, b.damage);
  }
}

// 연쇄: 가까운 다른 적으로 한 번에 하나씩, 잠깐의 틈을 두고 옮겨붙습니다.
function zap(from, left, damage, seen) {
  if (left <= 0) return;
  after(0.05, () => {
    let next = null, least = 190;
    for (const e of enemies) if (!seen.has(e) && e.born >= 1 && dist(e, from) - e.def.radius < least) { least = dist(e, from) - e.def.radius; next = e; }
    if (!next) return;
    seen.add(next);
    arcs.push({ x1: from.x, y1: from.y, x2: next.x, y2: next.y, age: 0, life: 0.2 });
    sound.zap();
    zap(next, left - 1, damage, seen);
    wound(next, damage, Math.atan2(next.y - from.y, next.x - from.x), { knock: 30 });
  });
}

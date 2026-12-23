// 화살과 던진 무기처럼 눈에 보이게 날아가는 것: 날아가고, 튕기고, 꿰뚫고, 따라가고, 터집니다. 내가 쏜 것뿐입니다. 총은 js/rays.js에 있습니다

const BULLET_LIMIT = 1500;                    // 슬라이더를 끝까지 올려도 멈추지 않게, 넘치면 가장 오래된 것부터 지웁니다
function launch(o) {
  if (bullets.length >= BULLET_LIMIT) bullets.shift();
  bullets.push({ age: 0, gone: 0, back: false, hit: new Set(), pop: 0, ...o });
}

function moveBullets(dt) {
  for (const b of bullets) {
    b.age += dt;
    b.pop = Math.max(0, b.pop - dt * 5);
    steerBullet(b, dt);
    const steps = Math.max(1, Math.ceil(b.speed * dt / clamp(b.r, 3, 9))), hop = b.speed * dt / steps * (b.thrown && !b.back ? mix(0.4, 1, Math.min(1, (b.range - b.gone) / 90)) : 1);   // 빠른 것이 적을 건너뛰지 않게 나눠서 움직입니다. 던진 것은 떨어지기 전에 느려집니다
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

// 유도하는 것은 적 쪽으로 조금씩 방향을 틀고, 되돌아오는 것은 손으로 향합니다.
function steerBullet(b, dt) {
  if (b.back) {
    b.angle = Math.atan2(player.y - b.y, player.x - b.x);
    if (dist(b, player) < BODY + b.r) { b.dead = true; sound.grab(); }
    return;
  }
  if (!b.homing) return;
  let goal = null, least = 560;
  for (const e of enemies) {                  // 가깝고, 가는 방향 앞쪽에 있는 적을 먼저 노립니다
    if (e.born < 1 || b.hit.has(e)) continue;
    const cost = dist(b, e) * (1 + Math.abs(wrap(Math.atan2(e.y - b.y, e.x - b.x) - b.angle)) * 0.5);
    if (cost < least) { least = cost; goal = e; }
  }
  if (goal) b.angle += clamp(wrap(Math.atan2(goal.y - b.y, goal.x - b.x) - b.angle), -b.homing * DEG * dt, b.homing * DEG * dt);
}

// 사거리 끝
function finish(b) {
  if (b.returns) { b.back = true; b.hit.clear(); return; }
  if (b.blast) { burstBullet(b); return; }
  if (b.thrown) land(b);
  b.dead = true;
}

function burstBullet(b) {
  b.dead = true;
  if (explode(b.x, b.y, { r: b.blast, damage: b.damage, knock: b.knock })) score(b);
}
function score(b) {
  if (!b.scored) tally.hit++;
  b.scored = true;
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
    return;
  }
  if (b.returns) { b.back = true; b.hit.clear(); sound.ping(); return; }
  if (b.blast) { burstBullet(b); return; }
  if (b.thrown) {                             // 부딪힌 면에서 조금 튕겨 떨어집니다
    sound.thud(b.look);
    land(b, Math.atan2(ny, nx) + random(-0.7, 0.7), 34);
  }
  b.dead = true;
}

const near = (b, o, r) => Math.hypot(b.x - o.x, b.y - o.y) < r;

function touch(b) {
  const edge = WALL + Math.min(b.r, 6);
  const nx = b.x < edge ? 1 : b.x > world.w - edge ? -1 : 0, ny = b.y < edge ? 1 : b.y > world.h - edge ? -1 : 0;
  if (nx || ny) {
    b.x = clamp(b.x, edge, world.w - edge);
    b.y = clamp(b.y, edge, world.h - edge);
    if (b.back) return;
    if (nx) strike(b, nx, 0);
    if (ny && !b.dead && !b.back) strike(b, 0, ny);
    return;
  }

  const wall = walls.find(w => offBox(b, w) < Math.min(b.r, 6));
  if (wall && !b.back) {                      // 안쪽 벽: 가까운 면으로 나와 부딪힙니다
    const px = clamp(b.x, wall.x, wall.x + wall.w), py = clamp(b.y, wall.y, wall.y + wall.h), hit = toBox(b.x - Math.cos(b.angle) * 40, b.y - Math.sin(b.angle) * 40, Math.cos(b.angle), Math.sin(b.angle), wall, Math.min(b.r, 6));
    const [wx, wy] = hit ? [hit.nx, hit.ny] : [Math.sign(b.x - px), Math.sign(b.y - py)];
    if (wx) b.x = (wx > 0 ? wall.x + wall.w : wall.x) + wx * (Math.min(b.r, 6) + 0.5);
    if (wy) b.y = (wy > 0 ? wall.y + wall.h : wall.y) + wy * (Math.min(b.r, 6) + 0.5);
    strike(b, wx, wy);
    return;
  }

  const cover = !b.back && covers.find(o => near(b, o, COVER_RADIUS + b.r));
  if (cover) {                                // 엄폐물은 막은 만큼 닳습니다
    const a = Math.atan2(b.y - cover.y, b.x - cover.x), far = COVER_RADIUS + b.r + 0.5;
    b.x = cover.x + Math.cos(a) * far;
    b.y = cover.y + Math.sin(a) * far;
    if (!b.blast) hitCover(cover, b.thrown ? Math.min(20, b.damage) : b.damage);
    strike(b, Math.cos(a), Math.sin(a));
    return;
  }

  for (const e of enemies) {
    if (e.born < 1 || b.hit.has(e) || !near(b, e, e.def.radius + b.r)) continue;
    b.hit.add(e);
    if (b.blast) { burstBullet(b); return; }
    score(b);
    if (b.thrown) sound.thud(b.look);
    wound(e, b.damage, b.angle, { knock: b.knock, stun: b.stun, by: b.mark ?? b.by, stopped: !b.pierce && !b.back && !b.hurled });
    if (b.pierce > 0) { b.pierce--; continue; }
    if (b.back) continue;
    if (b.breaks) scatter(b.x, b.y, 20, { n: 12, color: COLOR.orange, angle: b.angle });   // 박살 나서 바닥에 남지 않습니다
    else if (b.hurled || (b.thrown && !e.dead)) dropWeapon(b, b.angle + Math.PI, 26);   // 던지는 무기로 쓰러뜨렸으면 시체에 박혀 있고, 그 밖에는 다 쓴 것으로 떨어집니다
    b.dead = true;
    return;
  }
}

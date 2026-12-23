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
  settle(player.squash, dt);
  player.hurt = Math.max(0, player.hurt - dt * 5);
  player.mercy = Math.max(0, player.mercy - dt);
  player.got += dt;
  player.flash += dt;
  if (over === 'lost') return;
  const fromX = player.x, fromY = player.y, [dx, dy] = steer();
  const speed = RULES.speed * (firing() ? WEAPONS[player.gun].firePace : 1);
  player.vx = mix(player.vx, dx * speed, easeTo(dt, 22));   // 짧게 가속하고 미끄러지듯 멈춥니다
  player.vy = mix(player.vy, dy * speed, easeTo(dt, 22));
  player.kx *= Math.exp(-8 * dt);
  player.ky *= Math.exp(-8 * dt);
  player.x += (player.vx + player.kx) * dt;
  player.y += (player.vy + player.ky) * dt;
  for (let i = 0; i < 3; i++) {
    for (const o of [...enemies.filter(e => e.born >= 1), ...covers]) {   // 적의 몸과 엄폐물은 뚫고 지나갈 수 없습니다
      const need = BODY + (o.def ? o.def.radius : COVER_RADIUS), gap = dist(player, o) || 1;
      if (gap >= need) continue;
      player.x += (player.x - o.x) / gap * (need - gap);
      player.y += (player.y - o.y) / gap * (need - gap);
    }
    player.x = clamp(player.x, WALL + BODY, world.w - WALL - BODY);
    player.y = clamp(player.y, WALL + BODY, world.h - WALL - BODY);
  }
  aim();
  const moved = Math.hypot(player.x - fromX, player.y - fromY);
  settleAim(moved, dt);
  const planted = Math.floor(player.step / Math.PI);
  player.step += moved / 13;
  if (Math.floor(player.step / Math.PI) !== planted) {   // 발을 디딜 때마다 먼지가 입니다
    sound.step();
    if (moved > 1) bit({ x: player.x, y: player.y + 8, shape: 'puff', to: Math.atan2(-player.vy, -player.vx) + random(-0.6, 0.6), far: random(10, 24), r: random(2.5, 4.5), life: 0.35, color: COLOR.shade });
  }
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
  return mix(w.spreadStill, w.spreadMove, player.loose) * DEG;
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
  if (player.load && (player.load = Math.max(0, player.load - dt)) === 0) {
    player.ammo = WEAPONS[player.gun].ammo;
    sound.ready();
    player.squash.v += 5;
  }
  while (player.wait <= 0 && firing()) fire();
  player.wait = Math.max(0, player.wait);
  player.brace = mix(player.brace, firing() ? 1 : 0, easeTo(dt, 14));
}

function fire() {
  const id = player.gun, w = WEAPONS[id], half = spread(), cos = Math.cos(player.angle), sin = Math.sin(player.angle);
  trigger.tap = false;
  player.wait += w.fireEvery;
  if (!room.endless?.()) player.ammo--;
  for (let i = 0; i < w.pellets; i++) {       // 여러 발은 부채꼴을 고르게 나눈 칸마다 하나씩 나갑니다
    launch({
      x: player.x + cos * (BODY + w.size * 0.5), y: player.y + sin * (BODY + w.size * 0.5),
      angle: player.angle + ((i + Math.random()) / w.pellets * 2 - 1) * half,
      speed: w.bulletSpeed * (w.pellets > 1 || w.look === 'flame' ? random(0.88, 1.12) : 1),
      r: w.size, size: w.size, look: w.look, mine: true, damage: w.damage, range: w.range, knock: w.knock,
      pierce: w.pierce, bounce: w.bounce, homing: w.homing, blast: w.blast, chain: w.chain, returns: w.returns,
    });
  }
  tally.fired += w.pellets;
  player.kx -= cos * w.kick;
  player.ky -= sin * w.kick;
  player.jolt.v += 120 + Math.min(200, w.kick);
  player.squash.v -= Math.min(7, 1.5 + w.kick * 0.025);
  player.flash = 0;
  shake(Math.min(7, w.kick * 0.03));
  sound.shot(id);
  if (/slug|pellet|rail/.test(w.look)) bit({ // 튀어 나가는 탄피
    x: player.x + cos * 14, y: player.y + sin * 14, shape: 'shell', to: player.angle + Math.PI / 2 + random(-0.4, 0.4), far: random(24, 56), lift: random(14, 26),
    r: w.look === 'slug' ? 3 : 4.5, life: random(0.35, 0.5), spin: random(8, 16), curve: Ease.quadOut, color: COLOR.orange, bake: true,
  });
  if (player.ammo <= 0) room.dry();
}

/* ───────── 무기 바꾸기 ───────── */
function equip(id) {
  player.gun = id;
  player.ammo = WEAPONS[id].ammo;
  player.load = 0;
  player.wait = 0;
  player.out = 0;
  tween(player, { out: 1 }, 0.35, Ease.backOut);
}

// 다 쓴 총을 집어 던집니다. 빙글빙글 날아가 바닥에 남습니다.
function toss(id, angle = player.angle + Math.PI + random(-0.7, 0.7)) {
  bit({ x: player.x, y: player.y, shape: 'gun', gun: id, to: angle, far: random(70, 120), lift: 46, r: 0.42, life: 0.6, angle: random(0, TAU), spin: random(7, 12), curve: Ease.quadOut, bake: true });
}

// 룰렛을 돌려 to에서 멈춥니다. 도는 동안에는 쏠 수 없습니다.
function startSwap(to, first = false) {
  const others = shuffle(WEAPON_IDS.filter(id => id !== to));
  if (!first) toss(player.gun);
  player.out = 0;
  player.ammo = 0;
  player.swap = { t: 0, time: Math.max(0.05, RULES.swap), to, reel: [player.gun, ...others.slice(0, 7), to], tick: 0 };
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
  player.squash.v += 8;
  ring(player.x, player.y, { from: 20, to: 70, width: 8, life: 0.4, color: COLOR.orange });
  say(player.x, player.y - 78, WEAPONS[s.to].name + '!', { size: 30, life: 1.1, rise: 22, color: COLOR.yellow });
}

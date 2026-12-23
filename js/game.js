// 판의 상태와 피해 계산: 적을 놓고, 맞히고, 쓰러뜨리고, 터뜨립니다. 방마다 다른 일은 ROOMS(js/rooms.js)에 맡깁니다

const world = { w: SHORT_SIDE, h: SHORT_SIDE, scale: 1, dpr: 1 };
const player = {
  x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0,     // 위치, 걷는 속도, 밀리는 속도
  angle: 0, hp: RULES.hp, mercy: 0,           // 바라보는 각도, 체력, 남은 무적 시간
  gun: 'pistol', ammo: 0, wait: 0,            // 든 무기, 남은 탄약, 다음 발까지 남은 시간
  loose: 0,                                   // 조준이 흐트러진 정도(0~1)
  swap: null, load: 0,                        // 무기가 바뀌는 중이면 그 진행, 연구실에서 탄약을 채우는 중이면 남은 시간
  got: 9, born: 1, jolt: spring(),            // 무기를 쥔 지 지난 시간, 나타난 정도(0~1), 총이 뒤로 밀린 거리
};
let enemies = [], covers = [], bullets = [];
let clock = 0, over = '';                     // 흐른 시간, 판이 끝났으면 'won' 또는 'lost'
const slow = { k: 1 };                        // 일시정지를 풀 때 천천히 빨라지는 배율
const tally = {};                             // 이 판의 기록

function clearRoom() {
  timeline.game = [];
  timeline.ui = timeline.ui.filter(t => t.o !== slow);
  enemies = []; covers = []; bullets = [];
  clearEffects();
  clock = 0;
  slow.k = 1;
  over = '';
  Object.assign(tally, { time: 0, fired: 0, hit: 0, kills: 0, guns: 0, hurt: 0, log: [], lives: [] });
  Object.assign(player, {
    x: world.w / 2, y: world.h / 2, vx: 0, vy: 0, kx: 0, ky: 0, hp: RULES.hp, mercy: 0,
    wait: 0, loose: 0, swap: null, load: 0, got: 9, born: 0,
  });
  tween(player, { born: 1 }, 0.4, Ease.cubicOut, { delay: 0.2 });
}

// 엄폐물, 플레이어, 다른 적과 겹치지 않는 무작위 자리. far는 플레이어에게서 떨어질 최소 거리입니다.
function freeSpot(r, far, gap = 14) {
  const edge = WALL + r + 6;
  let spot;
  for (let tries = 0; tries < 300; tries++) {
    spot = { x: random(edge, world.w - edge), y: random(edge, world.h - edge) };
    if (dist(spot, player) < far * (1 - tries / 400)) continue;   // 자리가 없으면 조금씩 너그러워집니다
    if (enemies.some(e => dist(spot, e) < r + e.def.radius + gap)) continue;
    if (covers.some(o => dist(spot, o) < r + COVER_RADIUS + gap)) continue;
    break;
  }
  return spot;
}

function addCovers() {
  for (let i = 0; i < RULES.cover; i++) {
    const spot = freeSpot(COVER_RADIUS, 110, BODY * 2 + 6);   // 몸 하나가 지나갈 틈을 두어 끼이지 않게 합니다
    covers.push({ ...spot, hp: RULES.coverHp, full: RULES.coverHp, size: 0 });
    tween(covers.at(-1), { size: 1 }, 0.4, Ease.cubicOut, { delay: 0.2 });
  }
}

function addEnemy(type, spot, { def = ENEMIES[type], born = 0 } = {}) {
  const e = {
    type, def, x: spot.x, y: spot.y, vx: 0, vy: 0, kx: 0, ky: 0,
    angle: Math.atan2(player.y - spot.y, player.x - spot.x),
    hp: def.hp, full: def.hp, shown: def.hp,   // shown은 체력 막대가 뒤따라 줄어드는 값
    born, since: clock,                       // born이 1이 되어야 움직이고, 맞습니다
    wait: (def.fireEvery ?? 1) * random(0.5, 1), wind: 0, mode: '', clock: 0, volleys: 0,
    stun: 0, poise: 0, hurt: 0, side: Math.random() < 0.5 ? -1 : 1,
    jolt: spring(), t: random(0, 9),
  };
  enemies.push(e);
  return e;
}

/* ───────── 피해 ───────── */
// 적이 맞습니다. 체력을 3분의 1 잃을 때마다 잠깐 경직됩니다.
function wound(e, damage, angle, { knock = 0, mine = true } = {}) {
  if (e.dead || e.born < 1) return;
  e.hp -= damage;
  e.hurt = 1;
  if (e.def.move !== 'still' || e.type === 'dummy') {
    const weight = (e.def.radius / 22) ** 2;
    e.kx += Math.cos(angle) * knock / weight;
    e.ky += Math.sin(angle) * knock / weight;
  }
  if (mine) tally.log.push({ t: clock, damage });
  if (e.hp <= 0) { kill(e, angle, mine); return; }
  sound.wound();
  e.poise += damage;
  if (e.poise < e.full / 3 || !e.def.stagger) return;
  e.poise = 0;
  e.stun = e.def.stagger;
  if (e.mode !== 'lit') { e.mode = ''; e.wind = 0; }   // 불붙은 폭탄은 꺼지지 않습니다
}

function kill(e, angle, mine = true) {
  if (e.dead) return;
  e.dead = true;
  enemies = enemies.filter(other => other !== e);
  const r = e.def.radius, big = !!e.def.boss;
  sound.kill(big);
  if (!e.def.blast && !e.def.split) scatter(e.x, e.y, r, { n: big ? 24 : 10 });   // 터지거나 갈라지는 적은 그것이 곧 효과입니다
  tally.kills++;
  tally.lives.push(clock - e.since);
  if (e.def.blast) after(0.05, () => explode(e.x, e.y, { r: e.def.blast, damage: 40, hurt: e.def.damage, mine }));
  for (let i = 0; i < (e.def.split ?? 0); i++) {
    const a = angle + (i + 0.5) / e.def.split * TAU, far = r * 0.7;
    const part = addEnemy('mini', { x: e.x + Math.cos(a) * far, y: e.y + Math.sin(a) * far }, { def: miniOf(e.def), born: 1 });
    part.kx = Math.cos(a) * 420;
    part.ky = Math.sin(a) * 420;
    part.wait = 0.6;
  }
  room.killed?.(e);
}

// 폭발. 가운데는 온전히, 가장자리는 절반만 아픕니다. hurt가 있으면 플레이어도 다칩니다.
function explode(x, y, { r, damage, hurt = 0, knock = 420, mine = false }) {
  let hurtAny = false;
  sound.boom(r);
  blastAt(x, y, r, hurt ? COLOR.red : COLOR.orange);
  for (const e of [...enemies]) {
    const gap = dist(e, { x, y }) - e.def.radius;
    if (gap > r || (!mine && !RULES.friendly)) continue;
    const near = 1 - clamp(gap / r, 0, 1);
    hurtAny = true;
    wound(e, Math.round(damage * mix(0.5, 1, near)), Math.atan2(e.y - y, e.x - x), { knock: knock * mix(0.4, 1, near), mine });
  }
  for (const o of [...covers]) if (dist(o, { x, y }) - COVER_RADIUS < r) hitCover(o, damage);
  for (const b of bullets) if (!b.mine && b.homing && dist(b, { x, y }) < r) b.dead = true;
  if (hurt && dist(player, { x, y }) - BODY < r) hurtPlayer(Math.atan2(player.y - y, player.x - x), hurt, 520);
  return hurtAny;
}

function hitCover(o, damage) {
  o.hp -= damage;
  if (o.hp > 0) return;
  covers = covers.filter(other => other !== o);
  sound.crack();
  scatter(o.x, o.y, COVER_RADIUS, { n: 8, color: COLOR.grey });
}

function hurtPlayer(angle, damage = 1, knock = 260) {
  if (over || player.mercy > 0) return;
  tally.hurt++;
  if (!room.immortal?.()) player.hp = Math.max(0, player.hp - damage);
  player.mercy = RULES.mercy;
  player.kx += Math.cos(angle) * knock;
  player.ky += Math.sin(angle) * knock;
  if (player.hp <= 0) { fall(); return; }
  sound.hurt();
  scatter(player.x, player.y, BODY, { n: 8, color: COLOR.red, angle, wide: 1.2 });
}

function fall() {
  over = 'lost';
  tally.time = clock;
  sound.fall();
  scatter(player.x, player.y, BODY, { n: 20, color: COLOR.orange });
  room.fell?.();
}

/* ───────── 한 걸음 ───────── */
function update(dt) {
  clock += dt;
  runTweens('game', dt);
  movePlayer(dt);
  shootPlayer(dt);
  for (const e of enemies) moveEnemy(e, dt);
  moveBullets(dt);
  updateEffects(dt);
  room.tick?.(dt);
}

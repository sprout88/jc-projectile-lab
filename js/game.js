// 판의 상태와 피해 계산: 적을 놓고, 맞히고, 쓰러뜨리고, 터뜨립니다. 방마다 다른 일은 ROOMS(js/rooms.js)에 맡깁니다

const world = { w: SHORT_SIDE, h: SHORT_SIDE, scale: 1, dpr: 1 };
const player = {
  x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0,     // 위치, 걷는 속도, 밀리는 속도
  angle: 0, hp: RULES.hp, mercy: 0,           // 바라보는 각도, 체력, 남은 무적 시간
  gun: 'pistol', ammo: 0, wait: 0,            // 든 무기, 남은 탄약, 다음 발까지 남은 시간
  loose: 0,                                   // 조준이 흐트러진 정도(0~1)
  grab: null, load: 0,                        // 붙잡은 적과 그 마무리(js/clinch.js), 연구실에서 탄약을 채우는 중이면 남은 시간
  way: 0, step: 0, gait: 0,                   // 걷는 방향, 걸음의 위상, 걷는 정도(0~1). 그림의 팔다리에만 쓰입니다
  bleed: 0, toss: 0, draw: 0,                 // 피가 멎기까지 남은 시간, 방금 던진 팔을 뻗은 정도(0~1), 활을 당긴 정도(0~1)
  swing: 0,                                   // 몽둥이를 휘두르기 시작한 지 지난 시간. 0이면 휘두르지 않습니다
  act: {},                                    // 제압 동작이 끝나고 풀리는 중인 자세 (js/moves.js)
  box: null, combo: null, slip: 0, lean: 1,   // 뻗는 중인 주먹, 이어질 다음 주먹, 숙여 피하는 남은 시간과 기울인 쪽 (js/boxing.js)
  guard: false, guardAt: -9, fresh: true,     // 막고 있는지, 막기 시작한 때, 쳐낼 수 있는 막기인지
  sway: 0, calm: 0, dizzy: 0, charge: 0,      // 흔들린 자세, 되찾기 시작하는 때, 비틀거리는 남은 시간, 강타를 모은 시간
  roll: 0, rollTo: 0, winded: 0,              // 구르는 진행(0이면 구르지 않음, 1이면 끝), 구르는 방향, 다시 구르기까지 남은 시간
  born: 1, jolt: spring(),                    // 나타난 정도(0~1), 총이 뒤로 밀린 거리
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
  corpses = [];
  litter = [];
  props = [];
  walls = []; tables = []; field = null;
  clock = 0;
  slow.k = 1;
  over = '';
  Object.assign(tally, { time: 0, fired: 0, hit: 0, kills: 0, guns: 0, hurt: 0, log: [], lives: [] });
  Object.assign(player, {
    x: world.w / 2, y: world.h / 2, vx: 0, vy: 0, kx: 0, ky: 0, hp: RULES.hp, mercy: 0,
    wait: 0, loose: 0, grab: null, load: 0, born: 0, bleed: 0, toss: 0, draw: 0, swing: 0, roll: 0, winded: 0, box: null, combo: null, slip: 0, guard: false, guardAt: -9, sway: 0, calm: 0, dizzy: 0, charge: 0, act: { ...MY_POSE },
  });
  tween(player, { born: 1 }, 0.4, Ease.cubicOut, { delay: 0.2 });
}

// 엄폐물, 플레이어, 다른 적과 겹치지 않는 무작위 자리. far는 플레이어에게서 떨어질 최소 거리입니다.
function freeSpot(r, far, gap = 14) {
  const edge = WALL + r + 6;
  let spot;
  for (let tries = 0; tries < 390; tries++) {
    spot = { x: random(edge, world.w - edge), y: random(edge, world.h - edge) };
    if (dist(spot, player) < far * (1 - tries / 400)) continue;   // 자리가 없으면 조금씩 너그러워집니다
    if (enemies.some(e => dist(spot, e) < r + e.def.radius + gap)) continue;
    if (covers.some(o => dist(spot, o) < r + COVER_RADIUS + gap)) continue;
    if (walls.some(b => offBox(spot, b) < r + 6) || tables.some(b => offBox(spot, b) < r + 6)) continue;
    break;
  }
  return spot;
}

function addCovers(n, size = 0) {
  for (let i = 0; i < n; i++) {
    const spot = freeSpot(COVER_RADIUS, 110, BODY * 2 + 6);   // 몸 하나가 지나갈 틈을 두어 끼이지 않게 합니다
    covers.push({ ...spot, hp: RULES.coverHp, full: RULES.coverHp, size });
    if (!size) tween(covers.at(-1), { size: 1 }, 0.4, Ease.cubicOut, { delay: 0.2 });
  }
}

function addEnemy(type, spot, { def = ENEMIES[type], born = 0 } = {}) {
  const e = {
    type, def, x: spot.x, y: spot.y, vx: 0, vy: 0, kx: 0, ky: 0,
    angle: Math.atan2(player.y - spot.y, player.x - spot.x),
    hp: def.hp, full: def.hp, shown: def.hp,   // shown은 체력 막대가 뒤따라 줄어드는 값
    born, since: clock,                       // born이 1이 되어야 움직이고, 맞습니다
    wait: (def.fireEvery ?? 1) * random(0.5, 1), wind: 0, mode: '', clock: 0,
    stun: 0, daze: 0, dazeAngle: 0, open: 0, sway: 0, calm: 0, broken: 0, guard: 0, string: 0, poise: 0, hurt: 0, side: Math.random() < 0.5 ? -1 : 1,
    way: 0, step: random(0, TAU), gait: 0,
    jolt: spring(), t: random(0, 9),
  };
  enemies.push(e);
  return e;
}

/* ───────── 피해 ───────── */
// 적이 맞습니다. 체력을 3분의 1 잃을 때마다 잠깐 경직되고, stun이 있으면 그만큼 기절합니다. 어느 쪽이든 하던 일을 멈춥니다.
function wound(e, damage, angle, { knock = 0, mine = true, stun = 0, by = '', stopped = false } = {}) {
  if (e.dead || e.born < 1) return;
  e.hp -= damage;
  e.hurt = 1;
  if (e.def.move !== 'still' || e.type === 'dummy') {
    const weight = (e.def.radius / 22) ** 2;
    e.kx += Math.cos(angle) * knock / weight;
    e.ky += Math.sin(angle) * knock / weight;
  }
  if (mine) tally.log.push({ t: clock, damage });
  if (e.hp <= 0) { kill(e, angle, by, stopped); return; }
  sound.wound();
  if (e.mode === 'held') return;              // 붙잡힌 적은 휘청여도 놓여나지 않습니다
  e.poise += damage;
  const flinch = e.poise >= e.full / 3 && e.def.stagger;
  if (!flinch && !stun) return;
  if (flinch) e.poise = 0;
  if (stun > e.stun) Object.assign(e, { daze: stun, dazeAngle: angle });
  e.stun = Math.max(e.stun, stun, flinch ? e.def.stagger : 0);
  e.mode = '';
  e.wind = 0;
}

// by는 쓰러뜨린 무기, stopped는 날아온 것이 몸에 박혀 멈췄는지입니다. 시체의 모습이 달라집니다(js/corpses.js).
function kill(e, angle, by, stopped) {
  if (e.dead) return;
  e.dead = true;
  e.robbed = player.grab?.e === e && player.grab.kind === 'bare';   // 무기는 내 손에 남습니다
  enemies = enemies.filter(other => other !== e);
  sound.kill();
  if (e.type === 'dummy') scatter(e.x, e.y, e.def.radius); else layCorpse(e, angle, by, stopped);
  tally.kills++;
  tally.lives.push(clock - e.since);
  room.killed?.(e);
}

// 폭발. 가운데는 온전히, 가장자리는 절반만 아픕니다.
function explode(x, y, { r, damage, knock }) {
  let hurtAny = false;
  sound.boom(r);
  blastAt(x, y, r, COLOR.orange);
  for (const e of [...enemies]) {
    const gap = dist(e, { x, y }) - e.def.radius;
    if (gap > r) continue;
    const near = 1 - clamp(gap / r, 0, 1);
    hurtAny = true;
    wound(e, Math.round(damage * mix(0.5, 1, near)), Math.atan2(e.y - y, e.x - x), { knock: knock * mix(0.4, 1, near) });
  }
  for (const o of [...covers]) if (dist(o, { x, y }) - COVER_RADIUS < r) hitCover(o, damage);
  return hurtAny;
}

function hitCover(o, damage) {
  o.hp -= damage;
  if (o.hp > 0) return;
  covers = covers.filter(other => other !== o);
  sound.crack();
  scatter(o.x, o.y, COVER_RADIUS, { n: 8, color: COLOR.grey });
}

// 다쳤는지 돌려줍니다. 방금 맞아서 무적이면 다치지 않습니다.
function hurtPlayer(angle, damage = 1, knock = 260, by = '') {
  if (over || player.mercy > 0) return false;
  tally.hurt++;
  if (!room.immortal?.()) player.hp = Math.max(0, player.hp - damage);
  player.mercy = RULES.mercy;
  player.kx += Math.cos(angle) * knock;
  player.ky += Math.sin(angle) * knock;
  if (player.hp <= 0) { fall(angle, by); return true; }
  sound.hurt();
  scatter(player.x, player.y, BODY, { n: 8, color: COLOR.red, angle, wide: 1.2 });
  return true;
}

function fall(angle, by) {                    // 적과 똑같이 맞은 무기에 따라 쓰러져 남습니다. 색만 주황입니다
  over = 'lost';
  tally.time = clock;
  sound.fall();
  layCorpse({ x: player.x, y: player.y, type: 'player', def: { radius: BODY } }, angle, by, false);
  room.fell?.();
}

// 움직인 만큼 팔다리를 젓습니다. 멈추면 곧 모읍니다.
function stride(o, dt) {
  const speed = Math.hypot(o.vx, o.vy), walking = speed > 12;
  if (walking) o.way = Math.atan2(o.vy, o.vx);
  o.step = (o.step + speed * 0.07 * dt) % TAU;
  o.gait = mix(o.gait, walking ? Math.min(1, 0.45 + speed / 250) : 0, easeTo(dt, 14));
}

/* ───────── 한 걸음 ───────── */
function update(dt) {
  if (scene !== 'game' || !battle.standing) clock += dt;   // 계획하는 시간은 기록에 넣지 않습니다
  runTweens('game', dt);
  movePlayer(dt);
  shootPlayer(dt);
  for (const e of enemies) moveEnemy(e, dt);
  moveBullets(dt);
  updateEffects(dt);
  room.tick?.(dt);
}

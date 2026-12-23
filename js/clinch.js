// 근접 제압: 팔이 닿는 적을 붙잡아, 놓을 때까지 방패로 쓰다가 손에 든 것으로 끝냅니다. 빈손이면 적의 무기를 빼앗습니다

/* 붙잡은 뒤의 마무리 (동작 하나하나는 js/moves.js)
     shoot 총을 바짝 대고 쏨        stab 찌르거나 그음 (화살과 표창만 하나씩 줄어듦)
     bare  무기를 든 적이면 빼앗고, 맨손인 적이면 목을 꺾음. 공격하려던 순간에 붙잡았거나 눕혔으면 그 무기로 끝냄
   몽둥이와 일본도, 의자는 붙잡지 않고 그냥 휘두르거나 던집니다. */
function closeKind() {
  const w = armed();
  return w.kind === 'bare' ? 'bare' : w.kind === 'gun' ? 'shoot' : w.kind === 'swung' || w.breaks ? '' : 'stab';
}

// 지금 클릭하면 붙잡힐 적. 겨눈 쪽으로 팔이 닿는 적 가운데 가장 가까운 하나입니다.
function clinchTarget() {
  const kind = closeKind();
  if (!kind || over || player.grab || player.swing || player.roll || player.box || player.hold || player.load || player.born < 1 || (kind !== 'bare' && player.ammo <= 0)) return null;
  let best = null, least = RULES.reach + BODY + 30;
  for (const e of enemies) {
    let gap = dist(e, player) - e.def.radius;
    if (gap > RULES.reach + BODY + (e.mode === 'dash' ? 30 : 0)) continue;   // 달려드는 적은 조금 먼저 손을 뻗어도 잡힙니다
    if (handsOn()) gap += lying(e) ? 40 : attacking(e) ? -30 : 0;   // 서서 덤비는 적부터 잡습니다
    if (e.born < 1 || e.type === 'dummy' || gap >= least) continue;
    if (Math.abs(wrap(Math.atan2(e.y - player.y, e.x - player.x) - player.angle)) > 1.1 || !canSee(player, e)) continue;
    least = gap;
    best = e;
  }
  return best;
}

// 붙잡습니다. 막 공격하려던 순간이었으면 받아치는 것(counter)이고, 쓰러져 있던 적은 그 자리에서 끝냅니다.
const lying = e => e.daze > 0 && e.stun > 0.15;
const attacking = e => ['coil', 'dash', 'aim'].includes(e.mode) || e.open > clock;   // 공격하려는 순간이거나, 헛쳐서 빈틈이 생겼거나
const GRIP = 0.14;                            // 붙잡는 데 걸리는 시간. 이때까지 누르고 있으면 방패가 됩니다
function clinch(e) {
  const at = Math.atan2(e.y - player.y, e.x - player.x), down = lying(e);
  player.grab = { e, kind: closeKind(), t: 0, at, counter: attacking(e), beats: null };
  player.draw = 0;
  trigger.tap = false;
  if (down) e.angle = e.dazeAngle;
  Object.assign(e, { mode: 'held', wind: 0, stun: 0, daze: 0, flung: null });
  sound.grip();
  if (down) choreograph(player.grab, 'ground');
}

// 상황에 맞는 동작을 고릅니다. 받아치기, 탁자, 벽, 등 뒤 차례로 보고, 아무것도 아니면 정면에서 겨루는 동작을 돌아가며 씁니다.
let lastMove = null;
function choreograph(g, where) {
  const { e } = g, r = e.def.radius, near = r + BODY - 8;
  const at = g.at = Math.atan2(e.y - player.y, e.x - player.x), cos = Math.cos(at), sin = Math.sin(at);
  const set = g.kind === 'bare' && FOE_TOOLS[e.type] ? 'take' : g.kind, room = Math.max(0, sightLine(e.x, e.y, at) - r);
  const edge = Math.min(...tables.map(t => toBox(e.x, e.y, cos, sin, t)?.d ?? Infinity));   // 등 뒤의 탁자까지
  const twist = (wrap(e.angle - at) + TAU) % TAU, away = Math.min(twist, TAU - twist) < 1;
  where ??= g.counter ? 'counter' : edge < r + 45 ? 'table' : room < 72 ? 'wall' : away ? 'behind' : 'front';
  g.where = where;
  const c = { near, room, twist, step: Math.max(0, dist(e, player) + edge - BODY - 2) };
  const bar = where === 'ground' && !player.gun && lastMove !== ARMBAR;   // 빈손이면 바닥에서 암바와 짓밟기를 번갈아 씁니다
  if (bar) g.beats = (lastMove = ARMBAR)(c);
  else if (AROUND[where]) { g.beats = AROUND[where](c, set); if (where === 'ground') lastMove = null; }
  else {
    const list = MOVES[set][where], fresh = list.filter(m => m !== lastMove);
    g.beats = (lastMove = shuffle(fresh.length ? fresh : list)[0])(c);
  }
  g.flip = where === 'front' && Math.random() < 0.5 ? -1 : 1;   // 좌우를 뒤집어, 같은 동작도 달라 보입니다
  g.me = { ...MY_POSE };
  g.foe = { gap: dist(e, player), side: 0, twist: where === 'ground' ? twist : g.flip < 0 ? TAU - twist : twist, bend: 0, low: where === 'ground' ? 1 : 0, turn: 0.9 };
  g.pose = g.beats.pose;
  g.beat = 0;
  g.clock = 0;
  g.from = { me: g.me, foe: g.foe };
}

// 톡 누르면 바로 끝내고, 누르고 있으면 그동안 방패로 앞세웁니다.
function runClinch(dt) {
  const g = player.grab, { e } = g;
  g.t += dt;
  if (over || (!e.dead && !enemies.includes(e))) { e.mode = ''; player.grab = null; return; }
  if (e.dead) { endClinch(g); return; }       // 방패가 되어 먼저 쓰러졌습니다
  if (!g.beats) {
    if (g.t >= GRIP && (!trigger.held || g.t >= RULES.shield)) choreograph(g);
    return;
  }
  for (g.clock += dt; g.beats; ) {
    const [time, me, foe, what, step = 0] = g.beats[g.beat], before = g.done ?? 0, t = Math.min(1, g.clock / time), k = Ease.quadOut(t);
    g.me = ease(g.from.me, { ...MY_POSE, ...me }, k);
    g.foe = ease(g.from.foe, foe, k);
    player.x += Math.cos(g.at) * step * (k - before);
    player.y += Math.sin(g.at) * step * (k - before);
    player.angle = g.at + g.me.twist * g.flip;
    g.done = k;
    if (t < 1) return;
    g.clock -= time;
    g.from = { me: g.me, foe: g.foe };
    g.done = 0;
    g.beat++;
    if (what === 'end' || what === 'break') { g.broke ||= what === 'break'; drag(e, dt); finishClinch(g); return; }
    if (!what) continue;
    e.hurt = 1;
    if (what === 'crack') { g.broke = true; sound.snap(); continue; }
    sound.thud(what === 'slam' ? 'slam' : 'fist');
  }
}

function endClinch({ e, kind, me }) {
  player.grab = null;
  player.wait = 0.12;
  Object.assign(player.act, me, { twist: 0 });            // 취하던 자세는 서서히 풉니다
  trigger.held = trigger.tap = false;
  e.mode = '';
  if (e.dead && kind === 'bare' && FOE_TOOLS[e.type]) arm(FOE_TOOLS[e.type]);
}

function finishClinch(g) {
  const { e, kind, where } = g, id = player.gun, w = armed(), angle = Math.atan2(e.y - player.y, e.x - player.x), tool = FOE_TOOLS[e.type];
  e.down = g.foe.low > 0.5;                   // 누운 채 끝났으면 시체도 그 자리에 그대로 남습니다
  endClinch(g);
  if (g.pose) {                               // 암바: 팔을 꺾인 채 늘어집니다
    e.pose = g.pose;
    e.robbed = !!tool;
    if (tool) arm(tool);
    sound.snap();
    wound(e, e.hp, angle, { by: 'bat' });
  } else if (kind === 'bare' && tool && (where === 'front' || where === 'behind' || where === 'wall')) {
    arm(tool);
    e.down = false;
    disarm(e, angle, g.broke ? 4 : 2.5);      // 팔이 꺾였으면 더 오래 못 일어납니다
  } else if (kind === 'bare') {
    e.robbed = !!tool;
    if (tool) arm(tool);
    if (armed().kind === 'gun') { shootClose(e, angle); return; }
    tool || e.down ? sound.thud(tool ?? 'slam') : sound.snap();
    wound(e, e.hp, angle, { knock: 60, by: tool ?? 'bat' });
  } else if (kind === 'shoot') shootClose(e, angle);
  else {
    const spent = id === 'bow' || id === 'shuriken';
    tally.fired++;
    tally.hit++;
    sound.thud('knife');
    wound(e, e.hp, angle, { knock: 60, by: id, stopped: spent });
    if (spent && !room.endless?.() && --player.ammo <= 0) room.dry();
  }
}
function shootClose(e, angle) {
  const id = player.gun, { knock } = armed();
  player.angle = angle;
  fire();
  if (!e.dead) wound(e, e.hp, angle, { knock, by: id });
}

/* F: 붙잡은 적을 겨눈 쪽으로 내던집니다. 부딪힌 적도 함께 나뒹굴고, 벽이나 가구에 처박히면 더 오래 못 일어납니다. */
function shove() {
  const g = player.grab, { e } = g;
  if (g.beats || e.dead) return;
  endClinch({ ...g, me: { hands: 1, bend: 0.8 } });
  sound.swing();
  wound(e, 0, player.angle, { knock: 1000, stun: 2 });
  e.flung = new Set([e]);
}
function tumbleInto(e, bumped) {              // 내던져진 e가 날아가는 동안
  const speed = Math.hypot(e.kx, e.ky);
  if (bumped && speed > 200) {
    sound.thud('slam');
    e.stun += 1;
    e.daze += 1;
    e.kx = e.ky = 0;
  }
  if (bumped || speed < 160) { e.flung = null; return; }
  for (const o of enemies) {
    if (e.flung.has(o) || o.born < 1 || dist(o, e) > o.def.radius + e.def.radius + 4) continue;
    e.flung.add(o);
    sound.thud('fist');
    wound(o, 0, Math.atan2(o.y - e.y, o.x - e.x), { knock: 380, stun: 2 });
  }
}

// 무기를 빼앗긴 적은 나가떨어졌다가, 일어나면 맨주먹으로 덤빕니다.
function disarm(e, angle, stun) {
  Object.assign(e, { type: 'rusher', def: ENEMIES.rusher });
  e.full = e.def.hp;
  e.hp = e.shown = Math.min(e.hp, e.full);
  wound(e, 0, angle, { knock: 260, stun });
}

// 붙잡힌 적은 내가 겨누는 쪽의 코앞에 끌려다닙니다. 등을 돌려세워 앞을 막게 합니다.
function drag(e, dt) {
  const g = player.grab;
  if (g?.beats) {                             // 동작을 하는 동안에는 정해진 자리와 자세를 따릅니다
    const { gap, side, twist, low } = g.foe, a = g.at + side * g.flip, rim = WALL + e.def.radius;
    e.x = clamp(player.x + Math.cos(a) * gap, rim, world.w - rim);
    e.y = clamp(player.y + Math.sin(a) * gap, rim, world.h - rim);
    if (low < 0.3) keepOut(e, e.def.radius); else keepOut(e, 12, walls);   // 눕힐 때는 탁자 위로도 넘어갑니다
    e.angle = g.at + twist * g.flip;
    e.vx = e.vy = e.kx = e.ky = 0;
    return;
  }
  const at = Math.atan2(e.y - player.y, e.x - player.x), side = at + wrap(player.angle - at) * easeTo(dt, 16);
  const gap = mix(dist(e, player), e.def.radius + BODY - 8, easeTo(dt, 24)), edge = WALL + e.def.radius;
  e.x = clamp(player.x + Math.cos(side) * gap, edge, world.w - edge);
  e.y = clamp(player.y + Math.sin(side) * gap, edge, world.h - edge);
  keepOut(e, e.def.radius);
  if (g?.t >= GRIP) e.angle += wrap(side - e.angle) * easeTo(dt, 14);   // 방패로 앞세울 때만 등을 돌려세웁니다
  e.vx = e.vy = e.kx = e.ky = 0;
}

/* ───────── 방에 놓인 무기 ─────────
   본 게임의 탁자와 바닥에 주황색으로 놓여 있고, 빈손으로 지나가면 집습니다. 던져서 빗나간 것도 이렇게 놓입니다. 회색으로 떨어진 것은 다 쓴 것이라 집을 수 없습니다. */
let props = [];
function layProp(id, x, y, more) {
  const o = { id, x, y, angle: random(-0.5, 0.5), size: 0, ...more };
  props.push(o);
  tween(o, { size: 1 }, 0.35, Ease.cubicOut);
}
function layProps() {
  const free = shuffle(tables.filter(t => Math.min(t.w, t.h) <= 50 && !props.some(o => offBox(o, t) < 1)));   // 탁자 위부터 놓고, 모자라면 바닥에 놓습니다
  for (let n = props.length; n < RULES.props; n++) {
    let at = null;
    const t = free.pop();
    if (t) {
      const slide = random(-0.3, 0.3), wide = t.w > t.h;
      at = { x: t.x + t.w * (0.5 + (wide ? slide : 0)), y: t.y + t.h * (0.5 + (wide ? 0 : slide)) };
    } else for (let tries = 0; tries < 20; tries++) {
      at = freeSpot(18, 120);
      if (!props.some(o => dist(o, at) < 110)) break;
    }
    layProp(pullWeapon(props.at(-1)?.id), at.x, at.y);
  }
}
function pickUp() {
  for (const o of props) {
    const near = dist(o, player) < BODY + 30 && canSee(player, o);   // 탁자 너머로도 손이 닿습니다
    if (!near) o.mine = false;                // 방금 내려놓은 것은 한 걸음 떨어졌다 와야 다시 집습니다
    if (!near || o.mine || player.gun || player.grab || over || battle.standing) continue;
    props = props.filter(other => other !== o);
    arm(o.id, o.ammo);
    return;
  }
}

function arm(id, ammo) {
  equip(id);
  if (ammo) player.ammo = ammo;
  player.wait = 0.15;
  tally.guns++;
  sound.grab();
}
// 다 쓴 총은 회색으로 버려지고, 빈손이 됩니다.
function goBare() {
  const id = player.gun, { kind } = armed();
  if (kind === 'gun' || kind === 'shot') dropWeapon({ by: id, x: player.x, y: player.y, angle: player.angle, age: 0 }, player.angle + 2.2, 44);
  equip('');
}
// R: 아직 쓸 수 있는 무기를 내려놓습니다.
function setDown() {
  if (!player.gun || player.grab || player.swing) return;
  layProp(player.gun, player.x, player.y, { ammo: player.ammo, mine: true });
  equip('');
}

// 맨손 격투: 이어 치는 주먹과 발차기, 막기와 쳐내기, 숙여 피하기. 모두 상대의 '자세'를 무너뜨리는 일이고, 무너진 적만 제압할 수 있습니다(js/clinch.js)

/* ───────── 자세 ─────────
   맞거나 막힐 때마다 sway가 쌓여 1이 되면 자세가 무너집니다. 잠시 몰아붙이지 않으면 되찾습니다. 나도 똑같이 무너집니다. */
const POISE = {
  calm: 1.3, regain: 0.16,                    // 이만큼 가만두면 되찾기 시작하고, 1초에 이만큼 되찾음
  broken: 2.6,                                // 무너진 채로 있는 시간
  open: 1.6,                                  // 헛치거나 쳐내져 빈틈이 생긴 적에게 곱하는 배율
  parry: 0.45, slip: 0.12,                    // 쳐내기와 숙여 피하기가 쌓는 양
  dizzy: 0.9,                                 // 내 자세가 무너졌을 때 비틀거리는 시간
};
const lying = e => e.daze > 0 && e.stun > 0.15;
const broken = e => e.broken > clock;
const openTo = e => e.open > clock;           // 헛치거나 쳐내져 빈틈이 생긴 동안
const turnedAway = e => !e.mode && Math.abs(wrap(Math.atan2(e.y - player.y, e.x - player.x) - e.angle)) < 0.8;   // 나를 등지고 있는지
const ready = e => lying(e) || broken(e) || turnedAway(e);   // 지금 제압할 수 있는지

function shake(e, amount) {
  if (e.dead || broken(e) || lying(e) || !e.def.stance) return;
  e.sway += amount * (openTo(e) || e.mode === 'tired' ? POISE.open : 1) / e.def.stance;
  e.calm = clock + POISE.calm;
  if (e.sway < 1) return;
  Object.assign(e, { sway: 1, broken: clock + POISE.broken, mode: '', wind: 0, string: 0, guard: 0 });
  e.stun = Math.max(e.stun, POISE.broken);
  sound.broken();
}
function regain(e, dt) {
  if (e.sway >= 1 && !broken(e)) e.sway = 0.4;
  else if (!broken(e) && clock > e.calm) e.sway = Math.max(0, e.sway - POISE.regain * dt);
}

/* ───────── 주먹과 발 ─────────
   빈손으로 클릭하면 바로 나가고, 이어 누르면 잽, 스트레이트, 훅, 앞차기가 됩니다. 누르고 있으면 힘을 모은 강타입니다.
   잽만 두드리면 적이 팔을 올려 막고 바로 되받아칩니다. 강타와 앞차기는 막아도 뚫립니다. */
const PUNCHES = [
  { time: 0.19, pose: { left: 1.5, right: -0.5, twist: 0.2 }, shake: 0.13, stun: 0.3, knock: 30 },
  { time: 0.21, pose: { right: 1.5, left: -0.6, twist: -0.25, bend: 0.4 }, shake: 0.15, stun: 0.32, knock: 40 },
  { time: 0.25, pose: { left: 1.4, right: -0.7, twist: -0.9, bend: 0.5 }, shake: 0.2, stun: 0.4, knock: 60 },
  { time: 0.36, pose: { kick: 1, left: 0.5, right: -0.6, bend: -0.5 }, shake: 0.26, stun: 0.6, knock: 560, hard: true, flings: true },
];
const HEAVY = { time: 0.36, pose: { right: 1.7, left: -0.8, twist: -0.6, bend: 0.8 }, shake: 0.34, stun: 0.6, knock: 200, hard: true };
const LAND = 0.42;                            // 닿는 때(한 동작의 시간 가운데)
const COMBO = 0.7;                            // 이보다 오래 쉬면 다시 잽부터입니다
const CHARGE = 0.3;                           // 강타의 힘을 모으는 시간

// 지금 치면 맞을 적. 겨눈 쪽의, 한 발 내디디면 닿는 가장 가까운 하나입니다.
function strikeTarget(ok = () => true) {
  let best = null, least = RULES.reach + BODY;
  for (const e of enemies) {
    const gap = dist(e, player) - e.def.radius;
    if (e.born < 1 || e.type === 'dummy' || gap >= least || !ok(e)) continue;
    if (Math.abs(wrap(Math.atan2(e.y - player.y, e.x - player.x) - player.angle)) > 1.1 || !canSee(player, e)) continue;
    least = gap;
    best = e;
  }
  return best;
}
const canStrike = () => !player.gun && !over && !player.grab && !player.box && !player.roll && !player.dizzy && !player.guard && player.born >= 1;
function strikeAt(e, move) {
  player.box = { e, p: move ?? PUNCHES[clock < (player.combo?.until ?? 0) ? player.combo.n : 0], t: 0, landed: false };
  trigger.tap = false;
  player.charge = 0;
  if (e) {
    const at = Math.atan2(e.y - player.y, e.x - player.x), gap = Math.max(0, dist(e, player) - e.def.radius - BODY);
    player.kx += Math.cos(at) * gap * 18;     // 닿는 데까지 한 발 들어갑니다
    player.ky += Math.sin(at) * gap * 18;
  }
  sound.punch();
}
function runPunch(dt) {
  const b = player.box, { e, p } = b, t = Math.min(1, (b.t += dt) / p.time);
  const k = t < LAND ? Ease.cubicOut(t / LAND) : 1 - (t - LAND) / (1 - LAND);
  for (const key in p.pose) player.act[key] = p.pose[key] * k;
  if (!b.landed && t >= LAND) {
    b.landed = true;
    if (e && !e.dead && enemies.includes(e) && dist(e, player) < e.def.radius + BODY + 26 && canSee(player, e)) hitWith(p, e);
  }
  if (t >= 1) player.box = null;
}
function hitWith(p, e) {
  const at = Math.atan2(e.y - player.y, e.x - player.x);
  const i = PUNCHES.indexOf(p);
  player.combo = { n: (i + 1) % PUNCHES.length, until: clock + p.time + COMBO };
  if (e.guard > clock && !p.hard) {           // 막혔습니다. 곧 되받아칩니다
    shake(e, 0.05);
    e.kx += Math.cos(at) * 40;
    e.ky += Math.sin(at) * 40;
    e.wait = 0;
    e.guard = Math.min(e.guard, clock + 0.12);
    player.combo.n = 0;
    sound.block();
    return;
  }
  e.guard = 0;
  sound.thud(p.hard ? 'slam' : 'fist');
  const busy = e.mode === 'coil' && e.def.stance > 1.3 && !p.hard;   // 덩치는 가벼운 주먹에 멈추지 않습니다
  if (!busy) Object.assign(e, { mode: '', wind: 0, string: 0 });
  wound(e, 0, at, { knock: p.knock });
  if (!busy) e.stun = Math.max(e.stun, p.stun);
  shake(e, p.shake);
  if (p.flings && !broken(e)) e.flung = new Set([e]);   // 차인 적은 벽이나 다른 적에 부딪힙니다
  e.struck = clock < e.calm + 0.6 ? (e.struck ?? 0) + 1 : 1;
  if (!p.hard && e.struck >= 2 && !broken(e) && Math.random() < 0.55) {   // 두 대쯤 맞으면 팔을 올립니다
    e.guard = clock + e.stun + 0.7;
    e.struck = 0;
  }
}

/* ───────── 막기와 쳐내기 ─────────
   오른쪽 단추(또는 Shift)를 누르고 있으면 앞에서 오는 주먹과 몽둥이를 막습니다. 다치지 않는 대신 내 자세가 흔들립니다.
   닿기 직전에 누르면 쳐내어, 오히려 상대의 자세가 크게 무너집니다. 칼 돌진과 총알은 막을 수 없습니다. */
const PARRY = 0.2;                            // 누르고 나서 이 안에 닿으면 쳐냅니다
function guardUp() {
  if (player.guard || player.grab || over) return;
  player.fresh = clock - (player.guardAt ?? -9) > 0.35;   // 마구 두드려서는 쳐낼 수 없습니다
  player.guard = true;
  player.guardAt = clock;
  player.draw = player.charge = 0;
}
const guardDown = () => { player.guard = false; };
const guarding = () => player.guard && !player.dizzy && !player.roll && !player.grab && !player.box;

// 적 e의 공격이 닿는 순간 부릅니다. 피하거나 막거나 쳐냈으면 true입니다. sharp는 막을 수 없는 공격입니다.
function answered(e, sharp) {
  if (player.slip) {
    e.open = clock + SLIP.open;
    shake(e, POISE.slip);
    return true;
  }
  const at = Math.atan2(e.y - player.y, e.x - player.x);
  if (sharp || !guarding() || Math.abs(wrap(at - player.angle)) > 1.4) return false;
  if (player.fresh && clock - player.guardAt <= PARRY) {
    Object.assign(e, { mode: '', wind: 0, string: 0, open: clock + 1 });
    e.stun = Math.max(e.stun, 0.6);
    e.hurt = 1;
    e.kx += Math.cos(at) * 110;
    e.ky += Math.sin(at) * 110;
    player.act.hands = 1.4;
    player.guardAt = clock - PARRY + 0.12;    // 이어지는 주먹은 새로 눌러야 쳐냅니다
    shake(e, POISE.parry / POISE.open);
    sound.parry();
    return true;
  }
  player.sway += e.def.stance > 1.3 ? 0.55 : 0.28;
  player.calm = clock + POISE.calm;
  player.kx -= Math.cos(at) * 130;
  player.ky -= Math.sin(at) * 130;
  sound.block();
  if (player.sway >= 1) {
    Object.assign(player, { sway: 0, dizzy: POISE.dizzy, guard: false });
    sound.broken();
  }
  return true;
}
function runPoise(dt) {
  player.dizzy = Math.max(0, player.dizzy - dt);
  if (clock > player.calm) player.sway = Math.max(0, player.sway - POISE.regain * 2 * dt);
  if (player.dizzy) Object.assign(player.act, { bend: 0.9, lean: Math.sin(player.dizzy * 11) * 0.9 });
  else if (guarding()) Object.assign(player.act, { hands: Math.max(player.act.hands, 0.75), bend: 0.25 });
}

/* ───────── 숙여 피하기 ─────────
   가만히 선 채 스페이스: 머리를 옆으로 흘리며 숙입니다. 그동안 주먹, 몽둥이, 칼은 빗나가지만 총알은 맞습니다.
   헛친 적은 잠깐 빈틈이 생겨, 자세가 더 빨리 무너집니다. */
const SLIP = { time: 0.42, again: 0.6, open: 1 };
function slip() {
  player.slip = SLIP.time;
  player.winded = SLIP.again;
  player.lean = player.lean > 0 ? -1 : 1;     // 좌우로 번갈아 흘립니다
  player.draw = 0;
  sound.slip();
}
function runSlip(dt) {
  player.slip = Math.max(0, player.slip - dt);
  const k = Math.sin(Math.PI * (1 - player.slip / SLIP.time) ** 0.6);   // 빨리 숙이고 천천히 일어납니다
  Object.assign(player.act, { bend: 0.9 * Math.max(0, k), lean: player.lean * Math.max(0, k) });
}

/* ───────── F: 떠밀기 ─────────
   빈틈이 생겼거나 자세가 무너진 적을 겨눈 쪽으로 내던집니다. 부딪힌 적도 넘어지고, 벽에 처박히면 자세가 크게 무너집니다. */
function heave() {
  const e = strikeTarget(o => openTo(o) || broken(o) || o.mode === 'tired');
  if (!e || !canStrike()) return;
  Object.assign(e, { mode: '', wind: 0, string: 0, broken: 0, sway: Math.min(e.sway, 0.6) });
  player.act.hands = 1.3;
  player.act.bend = 0.8;
  sound.swing();
  wound(e, 0, player.angle, { knock: 950, stun: 1.6 });
  e.flung = new Set([e]);
}

/* ───────── 난전 ─────────
   한꺼번에 덤비는 것은 정해진 수까지입니다. 나머지는 둘레를 돌며 차례를 기다립니다. 총잡이는 세지 않습니다. */
const fights = e => e.def.attack === 'swing' || e.def.attack === 'charge';
function mayAttack(e) {
  if (!fights(e)) return true;
  const busy = o => o.mode === 'coil' || o.mode === 'dash' || o.mode === 'tired', cost = o => dist(o, player) - (busy(o) ? 1000 : 0) + (o.stun ? 80 : 0);
  return enemies.filter(o => o !== e && o.born >= 1 && fights(o) && o.mode !== 'held' && !lying(o) && cost(o) < cost(e)).length < RULES.crowd;
}
function circle(e, s) {
  const want = s.gap > 160 || !s.open ? 1 : s.gap < 120 ? -1 : 0, [x, y] = want > 0 ? [s.mx, s.my] : [s.nx, s.ny];
  return [x * want - s.ny * e.side * 0.5, y * want + s.nx * e.side * 0.5];
}

/* ───────── 그리기 ───────── */
// 몸 둘레의 고리: 쌓인 만큼 차오르고, 다 차면 주황색이 되어 제압할 수 있습니다. 나는 붉은색이고, 다 차면 비틀거립니다.
function drawSway(o, r, color) {
  if (o.sway < 0.02) return;
  const half = Math.PI * Math.min(1, o.sway), back = o.angle + Math.PI;   // 등 뒤에서 양옆으로 차올라 앞에서 만납니다
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(o.x, o.y, r, back - half, back + half);
  ctx.stroke();
}

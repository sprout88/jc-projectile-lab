// 맨손 격투: 톡톡 치는 주먹(잽, 스트레이트, 훅)과, 몸을 숙여 피하기

/* ───────── 주먹 ─────────
   빈손으로 맨손인 적을 클릭하면 바로 나갑니다. 이어서 누르면 다음 주먹이 되고, 세 번째 훅을 맞으면 쓰러집니다.
   누르고 있으면 첫 주먹이 닿은 뒤 그대로 붙잡습니다. 쓰러진 적을 클릭하면 바닥에서 끝냅니다(js/clinch.js). */
const PUNCHES = [
  { time: 0.19, pose: { left: 1.5, right: -0.5, twist: 0.2 }, stun: 0.45, knock: 30 },
  { time: 0.21, pose: { right: 1.5, left: -0.6, twist: -0.25, bend: 0.4 }, stun: 0.5, knock: 40 },
  { time: 0.27, pose: { left: 1.4, right: -0.7, twist: -0.9, bend: 0.5 }, stun: 2.4, knock: 260, down: true },
];
const LAND = 0.42;                            // 주먹이 닿는 때(한 주먹의 시간 가운데)
const COMBO = 0.7;                            // 이보다 오래 쉬면 다시 잽부터입니다

const boxes = e => !player.gun && !FOE_TOOLS[e.type] && !attacking(e) && !lying(e);
function punch(e) {
  const same = player.combo?.e === e && clock < player.combo.until;
  player.box = { e, n: same ? player.combo.n : 0, t: 0, landed: false };
  trigger.tap = false;
  const at = Math.atan2(e.y - player.y, e.x - player.x), gap = Math.max(0, dist(e, player) - e.def.radius - BODY);
  player.kx += Math.cos(at) * gap * 18;       // 닿는 데까지 한 발 들어갑니다
  player.ky += Math.sin(at) * gap * 18;
  sound.punch();
}
function runPunch(dt) {
  const b = player.box, { e, n } = b, p = PUNCHES[n], t = Math.min(1, (b.t += dt) / p.time), alive = !e.dead && enemies.includes(e);
  const k = t < LAND ? Ease.cubicOut(t / LAND) : 1 - (t - LAND) / (1 - LAND);
  for (const key in p.pose) player.act[key] = p.pose[key] * k;
  if (!b.landed && t >= LAND) {
    b.landed = true;
    const at = Math.atan2(e.y - player.y, e.x - player.x);
    if (alive && dist(e, player) < e.def.radius + BODY + 26 && canSee(player, e)) {
      sound.thud(p.down ? 'slam' : 'fist');
      wound(e, 0, at, { knock: p.knock, stun: p.down ? p.stun : 0 });
      e.rocked = clock + 0.7;
      if (!p.down) {                          // 휘청일 뿐, 아직 서 있습니다
        e.stun = Math.max(e.stun, p.stun);
        Object.assign(e, { mode: '', wind: 0 });
      }
      player.combo = { e, n: (n + 1) % PUNCHES.length, until: clock + COMBO };
      if (trigger.held && !p.down && !handsOn()) { player.box = null; clinch(e); return; }   // 누르고 있으면 그대로 붙잡습니다
    }
  }
  if (t >= 1) player.box = null;
}

/* ───────── 숙여 피하기 ─────────
   가만히 선 채 스페이스: 머리를 옆으로 흘리며 숙입니다. 그동안 주먹, 몽둥이, 칼은 빗나가지만 총알은 맞습니다.
   헛친 적은 잠깐 빈틈이 생겨, 그때 붙잡으면 받아치기가 됩니다. */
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
function slipped(e) {                         // 적 e의 공격이 닿는 순간, 피했는지
  if (shielded(e)) return true;
  if (!player.slip) return false;
  e.open = clock + SLIP.open;
  return true;
}

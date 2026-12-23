// 그리기. 크기와 위치는 트윈과 용수철이 정해 둔 값을 읽기만 합니다. 그림은 모두 무늬 없는 실루엣입니다

/* ───────── 바닥 ───────── */
// 탄이 날아갈 부채꼴: 두 변이 탄퍼짐, 호가 사거리입니다. 무기 연구실에서, 그리고 조준원이 없는 터치에서만 보입니다.
function drawAim() {
  const testing = room === ROOMS.weapons;
  if (!(testing || pointer.touch) || over) return;
  const w = armed(), half = w.arc ? w.arc * DEG / 2 : Math.min(spread(), TAU / 2), r = w.arc ? w.range : BODY + (testing ? w.range : 130);
  ctx.strokeStyle = COLOR.shade;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.arc(player.x, player.y, r, player.angle - half, player.angle + half);
  ctx.closePath();
  ctx.stroke();
}

function drawWalls() {                        // 뒤집어도 둘레의 띠와 같은 먹색이라, 싸움터만 눈에 들어옵니다
  ctx.strokeStyle = DAY.ink;
  ctx.lineWidth = WALL * 2;
  ctx.lineJoin = 'miter';
  ctx.strokeRect(0, 0, world.w, world.h);
}

/* ───────── 예고 ───────── */
// 곧 닥칠 공격을 바닥에 붉게 미리 그립니다
function drawTell(e) {
  if (e.born < 1 || e.wind <= 0) return;
  const d = e.def, cos = Math.cos(e.angle), sin = Math.sin(e.angle), p = Ease.cubicOut(clamp(e.wind, 0, 1));
  ctx.fillStyle = ctx.strokeStyle = COLOR.red;
  ctx.globalAlpha = 0.16;
  if (d.attack === 'shoot') {                 // 겨누는 선. 끊김 없이 점점 진해지고, 다 진해지는 순간 쏩니다. 여러 발이면 부채꼴입니다
    const k = clamp(e.wind, 0, 1) ** 1.6, tip = d.radius * 1.9;
    if (d.pellets > 1) {
      ctx.globalAlpha = mix(0.05, 0.45, k);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.arc(e.x, e.y, d.far, e.angle - d.fan * DEG / 2, e.angle + d.fan * DEG / 2);
      ctx.fill();
    } else {
      const far = Math.max(tip, Math.min(d.far, sightLine(e.x, e.y, e.angle)));
      ctx.globalAlpha = mix(0.12, 1, k);
      ctx.lineWidth = mix(1, 2.6, k);
      ctx.beginPath();
      ctx.moveTo(e.x + cos * tip, e.y + sin * tip);
      ctx.lineTo(e.x + cos * far, e.y + sin * far);
      ctx.stroke();
    }
  } else if (d.attack === 'charge') {         // 달려들 길
    const long = Math.min(d.charge * 1.35, sightLine(e.x, e.y, e.angle)) * p, half = d.radius * 0.9;
    ctx.beginPath();
    ctx.moveTo(e.x - sin * half, e.y + cos * half);
    ctx.lineTo(e.x + cos * long - sin * half, e.y + sin * long + cos * half);
    ctx.lineTo(e.x + cos * long + sin * half, e.y + sin * long - cos * half);
    ctx.lineTo(e.x + sin * half, e.y - cos * half);
    ctx.fill();
  } else if (d.attack === 'swing') {          // 주먹이나 몽둥이가 닿을 범위. 막을 수 있는 공격은 회색, 막을 수 없는 공격은 붉은색입니다
    ctx.fillStyle = COLOR.grey;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, (d.radius + d.reach) * p, e.angle - d.sweep * DEG / 2, e.angle + d.sweep * DEG / 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ───────── 엄폐물과 적 ───────── */
// 위에서 본 드럼통. 그려진 원이 곧 막는 범위이고, 진한 부분이 남은 체력입니다.
function drawCover(o) {
  const r = COVER_RADIUS * o.size;
  paint(ctx, disc(o.x, o.y, r), COLOR.shade, 0);
  ctx.beginPath();
  ctx.moveTo(o.x, o.y);
  ctx.arc(o.x, o.y, r * 0.8, -TAU / 4, -TAU / 4 + TAU * clamp(o.hp / o.full, 0, 1));
  ctx.fillStyle = COLOR.grey;
  ctx.fill();
}

// 지금 하는 일에 맞는 손의 자세: turn 무기를 옆으로 돌린 각도, thrust 앞으로 내민 거리, hands 맨손을 앞으로 뻗은 정도
function foePose(e) {
  if (e.mode === 'held' && player.grab?.beats) return { gait: 0, turn: player.grab.foe.turn, wind: 0, bend: player.grab.foe.bend, hands: 0.3 };   // 제압당하는 중
  if (e.mode === 'held') {                    // 버둥거림: 빠르기가 다른 두 흔들림을 겹쳐, 몸을 비틀고 발을 구르고 무기를 휘젓습니다
    const jerk = Math.sin(e.t * 15) * 0.6 + Math.sin(e.t * 23 + 1) * 0.4;
    return { angle: e.angle + jerk * 0.24, way: e.angle + Math.sin(e.t * 7) * 0.7, step: e.t * 19, gait: 0.75, turn: Math.sin(e.t * 12 + 2) * 0.55, wind: 0 };
  }
  if (broken(e)) return { gait: 0, bend: 1, lean: Math.sin(e.t * 5) * 0.6, turn: 1.3, wind: 0 };   // 자세가 무너져 비틀거림
  if (e.guard > clock) return { gait: e.gait, hands: 0.8, bend: 0.3, turn: 0.9, wind: 0 };   // 팔을 올려 막음
  if (e.def.attack === 'swing' && !FOE_TOOLS[e.type]) {   // 주먹: 당겼다가 쭉 뻗고, 천천히 거둡니다
    return { gait: e.mode ? 0 : e.gait, wind: e.mode === 'coil' ? Ease.cubicOut(e.wind) : 0, toss: e.mode === 'tired' ? Math.min(1, e.clock / e.def.rest * 1.4) : 0, thrust: 0 };
  }
  if (e.def.attack === 'swing') {
    const past = e.def.rest - e.clock;        // 뒤로 뺐던 몽둥이가 순식간에 반대쪽까지 돌고, 천천히 돌아옵니다
    return { turn: e.mode === 'coil' ? -1.5 * e.wind : e.mode === 'tired' ? (past < 0.1 ? mix(-1.5, 1.3, past / 0.1) : 1.3 * e.clock / e.def.rest) : 0, wind: 0 };
  }
  if (e.mode === 'dash') return { thrust: 9 };
  return {};
}

// 나오는 중이면 옅은 회색으로 자라고, 맞거나 경직되면 잠깐 회색, 그 밖에는 먹색입니다.
function drawEnemy(e) {
  const d = e.def, born = e.born >= 1;
  const k = d.radius / 20 * (born ? 1 : Ease.cubicOut(Math.max(0, e.born)));
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(k, k);
  const g = player.grab, low = g?.e === e && g.beats ? g.foe.low : 0;
  if (low > 0.3) {                            // 메다꽂혀 누웠습니다. 끝나면 이 모습 그대로 시체가 됩니다
    ctx.rotate(e.angle);
    withPen(e.hurt > 0 ? { ink: COLOR.grey } : {}, () => sprawl(g.pose ?? { ...FALLS[g.kind === 'bare' ? FOE_TOOLS[e.type] ?? 'bat' : player.gun] ?? FALLS.pistol, holes: [] }, low));
  } else if (e.daze && e.stun > 0 && e.type !== 'dummy') drawDazed(e);
  else withPen(!born ? { ink: COLOR.shade, danger: COLOR.shade } : e.hurt > 0 || e.stun > 0 ? { ink: COLOR.grey } : {},
    () => foeArt(ctx, e.type, { angle: e.angle, way: e.way, step: e.step, gait: e.gait, wind: e.wind, jolt: e.jolt.x, ...foePose(e) }));
  if (e.daze && e.stun > 0 && e.type === 'dummy') dizzy(0, 0, 27);
  ctx.restore();
  if (born && e.hp < e.full) gauge(e.x, e.y - d.radius - 12, d.radius * 2, 4, e.shown / e.full);
}

function gauge(x, y, w, h, now) {
  ctx.fillStyle = COLOR.shade;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(x - w / 2, y - h / 2, w * clamp(now, 0, 1), h);
}

// 지금 클릭하면 붙잡힐 적의 둘레에 두르는 고리
function drawInReach() {
  for (const e of enemies) if (e.born >= 1 && e.mode !== 'held' && !lying(e)) drawSway(e, e.def.radius + 7, broken(e) ? COLOR.orange : COLOR.grey);
  if (!over) drawSway(player, BODY + 7, COLOR.red);
  const e = !battle.standing || scene !== 'game' ? clinchTarget() : null;
  if (!e) return;
  ctx.strokeStyle = COLOR.orange;
  ctx.lineWidth = 2.4;
  ctx.stroke(disc(e.x, e.y, e.def.radius + 7));
}

/* ───────── 플레이어 ───────── */
/* 앞구르기를 위에서 본 모습. 네 자세 사이를 이어 갑니다: 몸을 던짐, 어깨로 닿으며 웅크림, 등으로 넘어감, 발을 디딤.
     at 진행(0~1)   head 머리의 앞뒤 자리   under 머리가 몸 밑에 있는지   back 몸통의 길이   arm, leg 오른쪽 [팔꿈치, 손], [무릎, 발]. 왼쪽은 거울처럼 같습니다 */
const TUMBLE = [
  { at: 0, head: 4, back: 4, arm: [[8, 13], [17, 10]], leg: [[-10, 7], [-18, 6]] },
  { at: 0.2, head: 9, back: 16, arm: [[15, 13], [27, 8]], leg: [[-20, 7], [-31, 8]] },
  { at: 0.45, head: 11, under: true, back: 8, arm: [[8, 14], [13, 8]], leg: [[-10, 9], [-14, 4]] },
  { at: 0.7, head: -8, under: true, back: 8, arm: [[4, 14], [9, 11]], leg: [[9, 9], [15, 6]] },
  { at: 1, head: 2, back: 2, arm: [[7, 14], [14, 11]], leg: [[5, 7], [9, 6]] },
];
function drawRoll(t) {
  const n = Math.max(1, TUMBLE.findIndex(p => p.at >= t)), a = TUMBLE[n - 1], b = TUMBLE[n], k = clamp((t - a.at) / (b.at - a.at), 0, 1);
  const limbs = new Path2D(), body = new Path2D(), back = mix(a.back, b.back, k);
  for (const [part, root] of [['arm', [0, 9]], ['leg', [-back, 5]]]) for (const side of [-1, 1]) {
    limbs.moveTo(root[0], root[1] * side);
    a[part].forEach(([x, y], i) => limbs.lineTo(mix(x, b[part][i][0], k), mix(y, b[part][i][1], k) * side));
  }
  body.moveTo(0, -6);
  body.lineTo(0, 6);
  body.lineTo(-back, 0);
  body.closePath();
  const head = disc(mix(a.head, b.head, k), 0, 7.5), under = (k < 0.5 ? a : b).under;
  ctx.rotate(player.rollTo);
  if (player.gun) { ctx.save(); ctx.translate(mix(a.arm[1][0], b.arm[1][0], k), -mix(a.arm[1][1], b.arm[1][1], k)); inHand(ctx, player.gun, player.ammo); ctx.restore(); }
  if (under) paint(ctx, head, COLOR.orange, 3.6);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [edge, color] of [[2.6, pen.paper], [0, COLOR.orange]]) {
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 6 + edge;
    ctx.stroke(limbs);
    ctx.lineWidth = 10 + edge;
    ctx.stroke(body);
    ctx.fill(body);
  }
  if (!under) paint(ctx, head, COLOR.orange, 3.6);
}
function drawPlayer() {
  if (over === 'lost') return;
  const k = BODY / 20 * player.born;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(k, k);
  if (player.mercy > 0) ctx.globalAlpha = 0.4;   // 무적인 동안에는 비쳐 보입니다
  if (player.roll) { drawRoll(player.roll); ctx.restore(); return; }
  if (player.grab?.beats && player.grab.me.low > 0.4) {   // 암바: 발을 상대 쪽으로 두고 드러눕습니다
    ctx.rotate(player.angle + TAU / 2);
    withPen({ ink: COLOR.orange }, () => sprawl(BAR_ME, player.grab.me.low));
    ctx.restore();
    return;
  }
  const stack = player.gun === 'shuriken', empty = !player.swing && (stack ? !player.ammo : player.toss);   // 표창은 던져도 남은 것을 계속 쥐고 있습니다
  const g = player.grab, hold = g ? Math.min(1, g.t / GRIP) : 0, act = g?.beats ? g.me : g ? { ...MY_POSE, hands: hold, thrust: hold * (g.kind === 'stab' ? -9 : g.kind === 'shoot' ? -5 : 0) } : player.act;   // 붙잡은 손은 앞으로, 무기 든 손은 뒤로
  heroArt(ctx, empty ? '' : player.gun, { angle: player.angle + (g ? 0 : player.act.twist), way: player.way, step: player.step, gait: player.gait, jolt: player.jolt.x, toss: Ease.cubicOut(player.toss), wind: player.draw * 0.9, ...act, turn: player.swing ? swingTurn(player.swing) : act.turn, thrust: g ? act.thrust : act.thrust + (player.swing ? 8 : stack ? 7 * player.toss : 5 * player.draw), count: player.ammo });
  ctx.restore();
  const ring = player.load ? 1 - player.load / 0.7 : player.draw;
  if (!ring) return;
  ctx.strokeStyle = COLOR.orange;             // 연구실에서 탄약을 채우거나, 활을 당기는 동안: 차오르는 고리
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(player.x, player.y, BODY + 11, -TAU / 4, -TAU / 4 + TAU * ring);
  ctx.stroke();
}

/* ───────── 날아가는 것 ─────────
   모두 주황 한 가지 색입니다. 손에서 나오며 제 크기로 늘어나고, 사거리 끝에서 줄어들어 사라집니다. */
const left = b => b.back ? 1e4 : Math.max(0, b.range - b.gone);   // 사거리 끝까지 남은 거리. 손으로 돌아오는 것은 끝이 없습니다
function figure(b, size, shape, fill) {       // size일 때 제 크기인 그림을 탄의 크기에 맞춰, 나아가는 쪽으로 돌려 놓습니다
  const k = b.size / size * Ease.cubicOut(Math.min(1, b.age / 0.12)) * Math.min(1, left(b) / 40);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.scale(k * (1 - b.pop * 0.4), k * (1 + b.pop * 0.4));   // 튕기면 납작해졌다가 펴집니다
  paint(ctx, shape, fill, 0);
  ctx.restore();
}
const ARROW = shapeOf('M-26-1.2H6V-5L17 0 6 5V1.2H-26zM-30-4.5h9l4 4.5-4 4.5h-9l3-4.5z');
const SHOTS = {                               // 무기의 look마다 다른 모양
  arrow: b => figure(b, 5, ARROW, COLOR.orange),
};

/* ───────── 조준원 ─────────
   마우스 자리에 그립니다. 네 눈금의 간격이 그 거리에서의 탄퍼짐이고, 둘레의 호가 남은 탄약입니다. */
let aimGap = 20;
function drawReticle(dt) {
  if (!pointer.inside || pointer.touch || over || paused) return;
  const { x, y } = pointer.at, load = player.load ? 0 : player.ammo / (armed().ammo || 1);
  aimGap = mix(aimGap, clamp(dist(pointer, player) * Math.tan(Math.min(1.2, spread())) * cam.k, 8, 64), easeTo(dt, 20));
  ctx.strokeStyle = ctx.fillStyle = load && load <= 0.25 ? COLOR.red : COLOR.orange;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.moveTo(x + sx * aimGap, y + sy * aimGap);
    ctx.lineTo(x + sx * (aimGap + 8), y + sy * (aimGap + 8));
  }
  if (load) {
    ctx.moveTo(x, y - aimGap - 14);
    ctx.arc(x, y, aimGap + 14, -TAU / 4, -TAU / 4 + TAU * load);
  }
  ctx.stroke();
  ctx.fill(disc(x, y, 1.8));
}

// 터치: 손가락을 댄 자리와 끌고 간 자리
function drawThumbs() {
  for (const t of Object.values(thumbs)) {
    if (!t) continue;
    const far = Math.hypot(t.x - t.x0, t.y - t.y0), k = far > 50 ? 50 / far : 1;
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLOR.grey;
    ctx.stroke(disc(t.x0, t.y0, 50));
    paint(ctx, disc(t.x0 + (t.x - t.x0) * k, t.y0 + (t.y - t.y0) * k, 22), t === thumbs.aim ? COLOR.orange : COLOR.grey, 0);
  }
}

/* ───────── 한 장면 ───────── */
function draw(dt = 0) {
  const goal = mood.night ? 1 : 0;
  if (goal !== mood.goal) {                   // 흑백이 뒤집힙니다
    mood.goal = goal;
    tween(mood, { k: goal }, 0.3, Ease.cubicOut, { line: 'ui' });
  }
  dye(mood.k);
  withPen({ ink: COLOR.ink, paper: COLOR.white }, () => drawWorld(dt));
}

function drawWorld(dt) {
  const k = world.scale * world.dpr;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = COLOR.white;
  ctx.fillRect(0, 0, world.w, world.h);
  ctx.translate(world.w / 2, world.h / 2);    // 여기부터는 카메라가 보는 방입니다
  ctx.scale(cam.k, cam.k);
  ctx.translate(-cam.x, -cam.y);
  drawHouse();
  drawAim();
  corpses.forEach(drawCorpse);
  for (const o of litter) drawTossed(o.id, o.x, o.y, o.angle, 1, o.alpha, COLOR.dead);
  for (const o of props) drawTossed(o.id, o.x, o.y, o.angle, 1.25 * o.size);
  drips.forEach(drawDrip);
  enemies.forEach(drawTell);
  blasts.forEach(drawBlast);                  // 바닥에서 퍼지므로, 적과 탄은 그 위로 그대로 보입니다
  traces.forEach(drawTrace);
  covers.forEach(drawCover);
  enemies.forEach(drawEnemy);
  drawInReach();
  drawPlayer();
  for (const b of bullets) b.thrown ? drawTossed(b.by, b.x, b.y, b.angle + b.age * SPIN[b.by], b.hurled ? 1.25 : b.size / BASE.weapon[b.by].size) : SHOTS[b.look](b);
  bits.forEach(drawBit);
  drawInnerWalls();
  drawWalls();
  ctx.setTransform(k, 0, 0, k, 0, 0);         // 조준원과 손가락 자리는 화면에 붙어 있습니다
  drawReticle(dt);
  drawThumbs();
}

// 그리기. 크기와 위치는 트윈과 용수철이 정해 둔 값을 읽기만 합니다. 그림은 모두 무늬 없는 실루엣입니다

/* ───────── 바닥 ───────── */
// 탄이 날아갈 부채꼴: 두 변이 탄퍼짐, 호가 사거리입니다. 휘두르는 무기는 닿는 범위입니다. 무기 연구실에서, 그리고 조준원이 없는 터치에서만 보입니다.
function drawAim() {
  const testing = room === ROOMS.weapons;
  if (!(testing || pointer.touch) || player.swap || over) return;
  const w = WEAPONS[player.gun], blade = w.kind === 'melee';
  const half = Math.min(blade ? w.arc * DEG / 2 : spread(), TAU / 2), r = BODY + (blade ? w.reach : testing ? w.range : 130);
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
  if (d.attack === 'shoot') {                 // 겨누는 선. 굵어지면 방향이 굳은 것입니다. 여러 발이면 부채꼴입니다
    const lock = e.wind > LOCK, tip = d.radius * 1.9;
    if (d.pellets > 1) {
      ctx.globalAlpha = lock ? 0.4 : 0.14;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.arc(e.x, e.y, d.far, e.angle - d.fan * DEG / 2, e.angle + d.fan * DEG / 2);
      ctx.fill();
    } else {
      const far = Math.max(tip, Math.min(d.far, sightLine(e.x, e.y, e.angle)));
      ctx.globalAlpha = lock ? 1 : 0.45;
      ctx.lineWidth = lock ? 2.6 : 1;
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
  } else if (d.attack === 'swing') {          // 몽둥이가 닿을 범위
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, (d.radius + d.reach) * p, e.angle - SWEEP, e.angle + SWEEP);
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
  if (e.def.attack === 'swing') {
    const past = e.def.rest - e.clock;        // 뒤로 뺐던 몽둥이가 순식간에 반대쪽까지 돌고, 천천히 돌아옵니다
    return { turn: e.mode === 'coil' ? -1.5 * e.wind : e.mode === 'tired' ? (past < 0.1 ? mix(-1.5, 1.3, past / 0.1) : 1.3 * e.clock / e.def.rest) : 0, wind: 0 };
  }
  if (e.mode === 'hold') return { hands: 1, gait: 0 };
  if (e.mode === 'dash') return e.def.hold ? { punch: 1 } : { thrust: 9 };
  return {};
}

// 나오는 중이면 옅은 회색으로 자라고, 맞거나 경직되면 잠깐 회색, 그 밖에는 먹색입니다.
function drawEnemy(e) {
  const d = e.def, born = e.born >= 1;
  const k = d.radius / 20 * (born ? 1 : Ease.cubicOut(Math.max(0, e.born)));
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(k, k);
  withPen(!born ? { ink: COLOR.shade, danger: COLOR.shade } : e.hurt > 0 || e.stun > 0 ? { ink: COLOR.grey } : {},
    () => foeArt(ctx, e.type, { angle: e.angle, way: e.way, step: e.step, gait: e.gait, wind: e.wind, jolt: e.jolt.x, ...foePose(e) }));
  ctx.restore();
  if (born && e.hp < e.full) gauge(e.x, e.y - d.radius - 12, d.radius * 2, 4, e.shown / e.full);
}

function gauge(x, y, w, h, now) {
  ctx.fillStyle = COLOR.shade;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(x - w / 2, y - h / 2, w * clamp(now, 0, 1), h);
}

/* ───────── 플레이어 ───────── */
function swingPose() {
  const s = player.swing;
  if (!s) return {};
  const w = WEAPONS[player.gun], p = Ease.cubicOut(clamp(s.t / s.time, 0, 1));
  return w.arc < 40 ? { thrust: w.reach * 0.5 * Math.sin(p * Math.PI) } : { turn: s.way * w.arc * DEG * (p - 0.5) };   // 좁으면 내지르고, 넓으면 가로지릅니다
}
function drawSwoosh() {                       // 휘두른 자리: 무기가 지나간 만큼만 칠합니다
  const s = player.swing, w = WEAPONS[player.gun];
  if (!s || w.arc < 40) return;
  const half = w.arc * DEG / 2, to = player.angle + swingPose().turn, from = player.angle - s.way * half, r = BODY + w.reach;
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = COLOR.orange;
  ctx.beginPath();
  ctx.arc(player.x, player.y, r, from, to, s.way < 0);
  ctx.arc(player.x, player.y, r * 0.6, to, from, s.way > 0);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPlayer() {
  if (over === 'lost') return;
  drawSwoosh();
  const k = BODY / 20 * player.born;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(k, k);
  if (player.mercy > 0) ctx.globalAlpha = 0.4;   // 무적인 동안에는 비쳐 보입니다
  heroArt(ctx, player.swap ? '' : player.gun, { angle: player.angle, way: player.way, step: player.step, gait: player.gait, jolt: player.jolt.x, ...swingPose() });
  ctx.restore();
  if (!player.load) return;
  ctx.strokeStyle = COLOR.orange;             // 연구실에서 탄약을 채우는 동안: 차오르는 고리
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(player.x, player.y, BODY + 11, -TAU / 4, -TAU / 4 + TAU * (1 - player.load / 0.7));
  ctx.stroke();
}

// 룰렛: 머리 위의 상자에서 무기들이 돌다가 하나에 멈추고, 이름을 보여 준 뒤 접힙니다. 무기가 바뀔 때의 효과는 이것 하나입니다
function drawReel() {
  const s = player.swap, open = s ? Ease.expoOut(Math.min(1, s.t / 0.2)) : 1 - Ease.expoIn(clamp((player.got - 0.8) / 0.2, 0, 1));
  if (open <= 0.01 || over === 'lost') return;
  const w = 104, h = 58;
  ctx.save();
  ctx.translate(clamp(player.x, WALL + w / 2 + 6, world.w - WALL - w / 2 - 6), player.y < 116 ? player.y + 70 : player.y - 70);
  ctx.scale(1, open);
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = COLOR.ink;
  ctx.fill();
  ctx.clip();
  const at = s ? reelAt(s) : 0;
  withPen({ ink: COLOR.white, paper: COLOR.ink }, () => (s ? s.reel : [player.gun]).forEach((id, i) => {
    const y = (i - at) * h;
    if (Math.abs(y) >= h) return;
    ctx.save();
    ctx.translate(0, y - 8);
    ctx.scale(0.52, 0.52);
    gunSide(ctx, id);
    ctx.restore();
    letters(WEAPONS[id].name, 0, y + 19, 14, COLOR.white);
  }));
  ctx.restore();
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
  star(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const k = b.size / 10 * Math.min(1, left(b) / 40);
    ctx.scale(k, k);
    ctx.rotate(b.age * 24);
    paint(ctx, STAR, COLOR.orange, 0);
    ctx.restore();
  },
};

/* ───────── 조준원 ─────────
   마우스 자리에 그립니다. 네 눈금의 간격이 그 거리에서의 탄퍼짐이고, 둘레의 호가 남은 탄약입니다. */
let aimGap = 20;
function drawReticle(dt) {
  if (!pointer.inside || pointer.touch || over || paused) return;
  const { x, y } = pointer, load = player.swap || player.load ? 0 : player.ammo / WEAPONS[player.gun].ammo;
  aimGap = mix(aimGap, clamp(dist(pointer, player) * Math.tan(Math.min(1.2, spread())), 8, 64), easeTo(dt, 20));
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
  drawAim();
  drips.forEach(drawDrip);
  enemies.forEach(drawTell);
  blasts.forEach(drawBlast);                  // 바닥에서 퍼지므로, 적과 탄은 그 위로 그대로 보입니다
  traces.forEach(drawTrace);
  covers.forEach(drawCover);
  enemies.forEach(drawEnemy);
  drawPlayer();
  for (const b of bullets) SHOTS[b.look](b);
  bits.forEach(drawBit);
  drawWalls();
  drawReel();
  drawReticle(dt);
  drawThumbs();
}

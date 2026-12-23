// 그리기. 크기와 위치는 트윈과 용수철이 정해 둔 값을 읽기만 합니다. 그림은 모두 무늬 없는 실루엣입니다

/* ───────── 바닥 ───────── */
// 탄이 날아갈 부채꼴: 두 변이 탄퍼짐, 호가 사거리입니다. 무기 연구실에서, 그리고 조준원이 없는 터치에서만 보입니다.
function drawAim() {
  const testing = room === ROOMS.weapons;
  if (!(testing || pointer.touch) || player.swap || over) return;
  const half = Math.min(spread(), TAU / 2), r = BODY + (testing ? WEAPONS[player.gun].range : 130);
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
// 이 각도로 곧게 나아가면 벽이나 엄폐물에 닿기까지의 거리
function sightLine(x, y, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  let far = Math.min(cos > 0 ? (world.w - WALL - x) / cos : cos < 0 ? (WALL - x) / cos : 1e4, sin > 0 ? (world.h - WALL - y) / sin : sin < 0 ? (WALL - y) / sin : 1e4);
  for (const o of covers) {
    const along = (o.x - x) * cos + (o.y - y) * sin, off = Math.abs((o.y - y) * cos - (o.x - x) * sin);
    if (along > 0 && off < COVER_RADIUS) far = Math.min(far, along - Math.sqrt(COVER_RADIUS ** 2 - off ** 2));
  }
  return Math.max(0, far);
}

// 곧 닥칠 공격을 바닥에 붉게 미리 그립니다. 총을 쏘는 적은 총구에 맺히는 점으로 알려 줍니다(js/art.js의 glint)
function drawTell(e) {
  if (e.born < 1 || e.wind <= 0) return;
  const d = e.def, cos = Math.cos(e.angle), sin = Math.sin(e.angle), p = Ease.cubicOut(clamp(e.wind, 0, 1));
  const wedge = (r, half) => {
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, r, e.angle - half, e.angle + half);
    ctx.fill();
  };
  ctx.fillStyle = ctx.strokeStyle = COLOR.red;
  ctx.globalAlpha = 0.16;
  if (d.attack === 'snipe') {                 // 겨누는 선. 굵어지면 방향이 굳은 것입니다
    const lock = e.wind > LOCK, tip = d.radius * 2.3, far = Math.max(tip, sightLine(e.x, e.y, e.angle));
    ctx.globalAlpha = lock ? 1 : 0.5;
    ctx.lineWidth = lock ? 3 : 1.2;
    ctx.beginPath();
    ctx.moveTo(e.x + cos * tip, e.y + sin * tip);
    ctx.lineTo(e.x + cos * far, e.y + sin * far);
    ctx.stroke();
  } else if (d.attack === 'lunge') {          // 덮칠 길
    const long = 40 + 150 * p, half = d.radius * 0.9;
    ctx.beginPath();
    ctx.moveTo(e.x - sin * half, e.y + cos * half);
    ctx.lineTo(e.x + cos * long - sin * half, e.y + sin * long + cos * half);
    ctx.lineTo(e.x + cos * (long + 20), e.y + sin * (long + 20));
    ctx.lineTo(e.x + cos * long + sin * half, e.y + sin * long - cos * half);
    ctx.lineTo(e.x + sin * half, e.y - cos * half);
    ctx.fill();
  } else if (d.attack === 'fuse') {           // 터질 범위. 안쪽이 바깥 테에 다 차면 터집니다
    paint(ctx, disc(e.x, e.y, d.blast * clamp(e.wind, 0, 1)), COLOR.red, 0);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5;
    ctx.stroke(disc(e.x, e.y, d.blast));
  } else if (d.attack === 'bash') wedge((d.radius * 1.4 + 50) * p, 0.9);
  else if (d.attack === 'barrage') wedge(d.radius + 90 * p, e.volleys % 3 === 2 ? TAU / 2 : d.fan * DEG / 2);   // 부채꼴이면 부채꼴을, 사방이면 원을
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

// 나오는 중이면 옅은 회색으로 자라고, 맞거나 경직되면 잠깐 회색, 그 밖에는 먹색입니다.
function drawEnemy(e) {
  const d = e.def, born = e.born >= 1;
  const k = d.radius / 20 * (born ? 1 : Ease.cubicOut(Math.max(0, e.born)));
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(k, k);
  withPen(!born ? { ink: COLOR.shade, danger: COLOR.shade } : e.hurt > 0 || e.stun > 0 ? { ink: COLOR.grey } : {},
    () => foeArt(ctx, e.type, { angle: e.angle, wind: e.wind, jolt: e.jolt.x, guard: (d.guard ?? 0) * DEG }));
  ctx.restore();
  if (born && e.hp < e.full && !d.boss) gauge(e.x, e.y - d.radius - 12, d.radius * 2, 4, e.shown / e.full);
}

function gauge(x, y, w, h, now) {
  ctx.fillStyle = COLOR.shade;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(x - w / 2, y - h / 2, w * clamp(now, 0, 1), h);
}

function drawBoss() {                         // 대장의 체력은 화면 위에 길게
  const bosses = enemies.filter(e => e.def.boss && e.born >= 1);
  if (!bosses.length || room !== ROOMS.game) return;
  const sum = key => bosses.reduce((n, e) => n + e[key], 0), w = Math.min(460, world.w * 0.5);
  const open = Ease.expoOut(clamp((clock - bosses[0].since - BIRTH) / 0.5, 0, 1));
  letters('대장', world.w / 2 - w / 2 - 8, WALL + 18, 17, COLOR.ink, 'right');
  gauge(world.w / 2, WALL + 17, w * open, 8, sum('shown') / sum('full'));
}

/* ───────── 플레이어 ───────── */
function drawPlayer() {
  if (over === 'lost') return;
  const k = BODY / 20 * player.born;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(k, k);
  if (player.mercy > 0) ctx.globalAlpha = 0.4;   // 무적인 동안에는 비쳐 보입니다
  heroArt(ctx, player.swap ? '' : player.gun, { angle: player.angle, back: player.jolt.x });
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

/* ───────── 탄 ─────────
   내 탄은 주황, 적의 탄은 빨강 한 가지 색입니다. 총구에서 나오며 제 크기로 늘어나고, 사거리 끝에서 줄어들어 사라집니다. */
const left = b => b.back ? 1e4 : Math.max(0, b.range - b.gone);   // 사거리 끝까지 남은 거리. 손으로 돌아오는 탄은 끝이 없습니다
function rod(b, long) {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle), back = Math.min(long, b.gone + 2, left(b) + 2);
  ctx.strokeStyle = COLOR.orange;
  ctx.lineWidth = b.r * 2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(b.x - cos * back, b.y - sin * back);
  ctx.lineTo(b.x + cos * b.r, b.y + sin * b.r);
  ctx.stroke();
}
function figure(b, size, shape, fill) {       // size일 때 제 크기인 그림을 탄의 크기에 맞춰, 나아가는 쪽으로 돌려 놓습니다
  const k = b.r / size * Ease.cubicOut(Math.min(1, b.age / 0.12)) * Math.min(1, left(b) / 40);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.scale(k * (1 - b.pop * 0.4), k * (1 + b.pop * 0.4));   // 튕기면 납작해졌다가 펴집니다
  paint(ctx, shape, fill, 0);
  ctx.restore();
}
const SHELL = { rocket: shapeOf('M-13-5H4q9 1 13 5-4 4-13 5h-17zM-17-10l9 5V5l-9 5z'), dart: shapeOf('M-9-6L10 0-9 6-5 0z'), ball: disc(0, 0, 1) };

const SHOTS = {                               // 무기의 look마다 다른 탄의 모양
  slug: b => rod(b, 14 + b.speed * 0.02),
  pellet: b => rod(b, 12),
  rail: b => rod(b, 300),
  rocket: b => figure(b, 8, SHELL.rocket, COLOR.orange),
  seeker: b => figure(b, 5, SHELL.dart, COLOR.orange),
  ball: b => figure(b, 1, SHELL.ball, COLOR.orange),
  flame: b => paint(ctx, disc(b.x, b.y, b.r * Math.min(1, left(b) / b.range * 4)), COLOR.orange, 0),   // 같은 색으로 이어져 한 덩이의 불길로 보입니다
  disc(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(b.r / 12, b.r / 12);
    saw(ctx, b.age * 26);
    ctx.restore();
  },
  bolt(b) {
    b.bends ??= [random(-8, 8), random(-8, 8), random(-8, 8)];
    const long = Math.min(b.gone, 46);
    ctx.lineWidth = b.r;
    crooked(b.x - Math.cos(b.angle) * long, b.y - Math.sin(b.angle) * long, b.x, b.y, b.bends);
  },
  shot: b => figure(b, 1, SHELL.ball, COLOR.red),
  missile: b => figure(b, 7, SHELL.dart, COLOR.red),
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
  if (room.backdrop) { drawBackdrop(); return; }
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
  enemies.forEach(drawTell);
  blasts.forEach(drawBlast);                  // 바닥에서 퍼지므로, 적과 탄은 그 위로 그대로 보입니다
  covers.forEach(drawCover);
  enemies.forEach(drawEnemy);
  drawPlayer();
  for (const b of bullets) SHOTS[b.look](b);
  arcs.forEach(drawArc);
  bits.forEach(drawBit);
  drawWalls();
  drawReel();
  drawBoss();
  drawReticle(dt);
  drawThumbs();
}

/* ───────── 타이틀의 선화 ─────────
   검은 바탕에 무기 한 자루가 선을 긋듯 나타났다가, 한참 뒤 지워지고 다음 무기가 나타납니다. 타이틀에서 움직이는 것은 이것뿐입니다. */
const show = { at: Math.floor(Math.random() * WEAPON_IDS.length), line: 0 };
function playShow() {
  timeline.ui = timeline.ui.filter(t => t.o !== show);
  if (room !== ROOMS.title) return;
  show.at = (show.at + 1) % WEAPON_IDS.length;
  show.line = 0;
  tween(show, { line: 1 }, 1.4, Ease.cubicOut, { line: 'ui', done: () => tween(show, { line: 0 }, 0.6, Ease.cubicOut, { line: 'ui', delay: 5, done: playShow }) });
}

function drawBackdrop() {
  const w = canvas.width, h = canvas.height, tall = h > w, k = 3.5 * Math.min(w / (tall ? 640 : 1300), h / 760);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLOR.black;
  ctx.fillRect(0, 0, w, h);
  if (room !== ROOMS.title) return;           // 지시서 뒤는 비워 둡니다
  const s = SIDE[WEAPON_IDS[show.at]], dash = 1100;   // 가장 긴 윤곽보다 긴 점선 하나를 밀어 넣으면, 선이 그어지는 것처럼 보입니다
  ctx.setTransform(k, 0, 0, k, w * (tall ? 0.5 : 0.29) - 80 * k, h * (tall ? 0.46 : 0.66) - 32 * k);
  ctx.setLineDash([dash, dash]);
  ctx.lineDashOffset = dash * (1 - show.line);
  ctx.lineWidth = 0.9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = DAY.white;
  ctx.stroke(s.body);
  if (s.hot) {
    ctx.strokeStyle = COLOR.orange;
    ctx.stroke(s.hot);
  }
  ctx.setLineDash([]);
}

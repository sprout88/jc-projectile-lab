// 그리기. 크기와 위치는 트윈과 용수철이 정해 둔 값을 읽기만 합니다

const GRID = 50;
const countPop = spring(260, 11);              // 바닥의 큰 숫자가 튀는 정도
const popCount = () => { countPop.v += 7; };

// angle 쪽으로 k만큼 늘이고, 옆으로는 그만큼 줄입니다. 부피가 그대로인 것처럼 보입니다.
function squeeze(g, angle, k) {
  k = clamp(k, -0.45, 0.6);
  g.rotate(angle);
  g.scale(1 + k, 1 - k * 0.8);
  g.rotate(-angle);
}

/* ───────── 바닥 ───────── */
function drawFloor(dt) {
  const { w, h } = world, open = stage.open, cx = w / 2, cy = h / 2;
  const pw = (w / 2 - WALL) * Math.min(1, open * 1.02), ph = (h / 2 - WALL) * open;
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(cx - pw, cy - ph, pw * 2, ph * 2);

  if (room === ROOMS.game && battle.left > 0) {   // 남은 적의 수. 어디를 보고 있든 눈에 들어오게 바닥에 크게 적습니다
    settle(countPop, dt);
    ctx.save();
    ctx.translate(cx, cy + 16);
    ctx.scale((1 + countPop.x) * open, (1 + countPop.x) * open);
    letters(String(battle.left), 0, 0, Math.min(h * 0.62, w * 0.48), COLOR.faint, null);
    ctx.restore();
  }

  ctx.strokeStyle = COLOR.line;               // 가운데에서 바깥으로 뻗어 나가는 격자
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = cx % GRID; x < w; x += GRID) if (Math.abs(x - cx) < pw) { ctx.moveTo(x, cy - ph); ctx.lineTo(x, cy + ph); }
  for (let y = cy % GRID; y < h; y += GRID) if (Math.abs(y - cy) < ph) { ctx.moveTo(cx - pw, y); ctx.lineTo(cx + pw, y); }
  ctx.stroke();

  ctx.save();                                 // 쌓인 흔적. 종이 밖으로는 번지지 않습니다
  ctx.beginPath();
  ctx.rect(cx - pw, cy - ph, pw * 2, ph * 2);
  ctx.clip();
  ctx.drawImage(ground, 0, 0, w, h);
  for (const s of stains) drawStain(ctx, s);
  ctx.restore();

  ctx.fillStyle = COLOR.ink;                  // 네 귀퉁이의 세모
  const t = 15 * open;
  for (const [x, y, sx, sy] of [[cx - pw, cy - ph, 1, 1], [cx + pw, cy - ph, -1, 1], [cx - pw, cy + ph, 1, -1], [cx + pw, cy + ph, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + t * sx, y);
    ctx.lineTo(x, y + t * sy);
    ctx.fill();
  }
}

// 무기 연구실에서만: 지금 무기의 사거리를 바닥에 호로 긋습니다.
function drawRange() {
  const r = WEAPONS[player.gun].range + BODY, half = Math.max(0.5, spread());
  ctx.strokeStyle = COLOR.grey;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(player.x, player.y, r, player.angle - half, player.angle + half);
  ctx.stroke();
  ctx.setLineDash([]);
  const x = player.x + Math.cos(player.angle) * (r + 22), y = player.y + Math.sin(player.angle) * (r + 22);
  if (x > WALL && y > WALL && x < world.w - WALL && y < world.h - WALL) letters(`${WEAPONS[player.gun].range}`, x, y, 14, COLOR.grey, null);
}

/* ───────── 그림자와 예고 ───────── */
function shadow(x, y, r, k = 1) {
  ctx.fillStyle = COLOR.grey;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 7, Math.max(0, r * k), Math.max(0, r * 0.94 * k), 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// 태어나는 동안의 진행: 앞의 절반은 자리만 보여 주고(mark), 뒤의 절반에 떨어집니다(fall)
const birthOf = e => ({ mark: Math.min(1, e.born / 0.5), fall: clamp((e.born - 0.5) / 0.5, 0, 1) });

function drawOmen(e) {
  const { mark, fall } = birthOf(e), r = e.def.radius;
  shadow(e.x, e.y, r, 0.3 * mark + 0.7 * fall * fall);
  if (fall > 0.7) return;
  const far = r * mix(2.8, 1.35, Ease.backOut(mark)), arm = r * 0.55;
  ctx.strokeStyle = COLOR.red;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'butt';
  ctx.globalAlpha = Math.min(1, mark * 3);
  ctx.beginPath();
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {   // 조여드는 네 귀퉁이
    ctx.moveTo(e.x + sx * far, e.y + sy * (far - arm));
    ctx.lineTo(e.x + sx * far, e.y + sy * far);
    ctx.lineTo(e.x + sx * (far - arm), e.y + sy * far);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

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

// 곧 닥칠 공격을 바닥에 붉게 미리 그립니다.
function drawTell(e) {
  if (e.born < 1 || e.wind <= 0) return;
  const d = e.def, cos = Math.cos(e.angle), sin = Math.sin(e.angle), p = Ease.cubicOut(clamp(e.wind, 0, 1));
  ctx.fillStyle = ctx.strokeStyle = COLOR.red;
  if (d.attack === 'snipe') {                 // 겨누는 선. 방향이 굳으면 굵어지며 깜빡입니다
    const lock = e.wind > LOCK, tip = d.radius * 2.3, far = Math.max(tip, sightLine(e.x, e.y, e.angle));
    ctx.globalAlpha = lock ? (Math.sin(e.wind * 90) > 0 ? 1 : 0.45) : 0.25 + 0.45 * p;
    ctx.lineWidth = lock ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(e.x + cos * tip, e.y + sin * tip);
    ctx.lineTo(e.x + cos * far, e.y + sin * far);
    ctx.stroke();
  } else if (d.attack === 'lunge') {          // 덮칠 길
    const long = 40 + 150 * p, half = d.radius * 0.9;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.moveTo(e.x - sin * half, e.y + cos * half);
    ctx.lineTo(e.x + cos * long - sin * half, e.y + sin * long + cos * half);
    ctx.lineTo(e.x + cos * (long + 20), e.y + sin * (long + 20));
    ctx.lineTo(e.x + cos * long + sin * half, e.y + sin * long - cos * half);
    ctx.lineTo(e.x + sin * half, e.y - cos * half);
    ctx.fill();
  } else if (d.attack === 'fuse') {           // 터질 범위. 안쪽 원이 바깥 원에 닿으면 터집니다
    ctx.globalAlpha = 0.12;
    paint(ctx, disc(e.x, e.y, d.blast * clamp(e.wind, 0, 1)), COLOR.red, 0);
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2.5;
    ctx.stroke(disc(e.x, e.y, d.blast * Ease.backOut(Math.min(1, e.wind * 4))));
  } else if (d.attack === 'bash') {
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, (d.radius * 1.4 + 50) * p, e.angle - 0.9, e.angle + 0.9);
    ctx.fill();
  } else if (d.attack === 'barrage') {        // 부채꼴이면 부채꼴을, 사방이면 고리를
    const wide = e.volleys % 3 === 2 ? TAU / 2 : d.fan * DEG / 2;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, d.radius + 90 * p, e.angle - wide, e.angle + wide);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ───────── 엄폐물 ─────────
   위에서 본 드럼통. 그려진 원이 곧 막는 범위입니다. 뚜껑은 남은 체력만큼만 채워져 있습니다. */
function drawCover(o) {
  const r = COVER_RADIUS * o.size * (1 + o.wobble.x);
  if (r <= 0) return;
  paint(ctx, disc(o.x, o.y, r), o.hurt > 0.5 ? COLOR.orange : COLOR.ink, 4);
  paint(ctx, disc(o.x, o.y, r * 0.76), COLOR.white, 0);
  ctx.beginPath();
  ctx.moveTo(o.x, o.y);
  ctx.arc(o.x, o.y, r * 0.66, -TAU / 4, -TAU / 4 + TAU * clamp(o.hp / o.full, 0, 1));
  ctx.fillStyle = COLOR.grey;
  ctx.fill();
  paint(ctx, disc(o.x, o.y, r * 0.2), COLOR.ink, 0);
}

/* ───────── 적 ───────── */
function drawEnemy(e) {
  const d = e.def, k = d.radius / 20, { fall } = birthOf(e);
  if (e.born <= 0.5) return;
  const lift = e.born < 1 ? 300 * (1 - fall * fall) : 0;   // 위에서 점점 빠르게 떨어집니다
  const shiver = e.stun > 0 ? Math.sin(e.t * 70) * 1.6 : e.mode === 'coil' || e.mode === 'lit' ? Math.sin(e.t * 90) * e.wind * 1.8 : 0;
  ctx.save();
  ctx.translate(e.x + shiver, e.y - lift);
  squeeze(ctx, e.hitAngle, e.squash.x);
  const speed = Math.hypot(e.vx, e.vy);
  if (speed > 5) squeeze(ctx, Math.atan2(e.vy, e.vx), Math.min(0.2, speed / 3200));   // 빠를수록 가는 쪽으로 늘어납니다
  if (d.attack === 'lunge') squeeze(ctx, e.angle, -0.28 * e.wind);                     // 덮치기 전에는 움츠립니다
  const breath = 1 + Math.sin(e.t * 4) * 0.015 + (e.mode === 'lit' ? e.wind * 0.22 : 0);
  ctx.scale(k * breath, k * breath);
  ctx.rotate(Math.sin(e.step) * 0.05);
  withPen(e.hurt > 0.45 ? { ink: COLOR.orange } : {}, () => foeArt(ctx, e.type, { angle: e.angle, wind: e.wind, jolt: e.jolt.x, step: e.step, t: e.t, guard: (d.guard ?? 0) * DEG }));
  ctx.restore();
  if (e.born < 1) return;
  if (e.stun > 0) {                           // 경직: 남은 시간만큼 줄어드는 고리
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(e.x, e.y, d.radius * (d.guard ? 1.7 : 1) + 9, -TAU / 4, -TAU / 4 + TAU * Math.min(1, e.stun / d.stagger));
    ctx.stroke();
  }
  if (e.hp < e.full && !d.boss) gauge(e.x, e.y - d.radius - 15, clamp(d.radius * 2, 34, 90), 7, e.hp / e.full, e.shown / e.full);
}

// 체력 막대. 깎인 만큼은 주황으로 남았다가 뒤따라 줄어듭니다.
function gauge(x, y, w, h, now, lag) {
  ctx.fillStyle = COLOR.white;
  ctx.fillRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(x - w / 2 - 0.8, y - h / 2 - 0.8, w + 1.6, h + 1.6);
  ctx.fillStyle = COLOR.white;
  ctx.fillRect(x - w / 2 + 0.6, y - h / 2 + 0.6, w - 1.2, h - 1.2);
  ctx.fillStyle = COLOR.orange;
  ctx.fillRect(x - w / 2, y - h / 2, w * clamp(lag, 0, 1), h);
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(x - w / 2, y - h / 2, w * clamp(now, 0, 1), h);
}

function drawBoss() {                         // 대장의 체력은 화면 위에 길게
  const bosses = enemies.filter(e => e.def.boss && e.born >= 1);
  if (!bosses.length || room !== ROOMS.game) return;
  const sum = key => bosses.reduce((n, e) => n + Math.max(0, e[key]), 0), full = sum('full'), w = Math.min(460, world.w * 0.5);
  const y = mix(-30, WALL + 26, Ease.backOut(clamp((clock - bosses[0].since - BIRTH) / 0.6, 0, 1)));   // 대장이 내려앉으면 위에서 내려옵니다
  gauge(world.w / 2 + 26, y, w, 14, sum('hp') / full, sum('shown') / full);
  letters('대장', world.w / 2 - w / 2 - 2, y, 22, COLOR.light);
}

/* ───────── 플레이어 ───────── */
function flowScarf() {                        // 목도리: 마디들이 앞 마디를 따라오며 나부낍니다
  const s = player.scarf, n = 8;
  while (s.length < n) s.push({ x: player.x, y: player.y });
  s[0] = { x: player.x - Math.cos(player.angle) * 7, y: player.y - Math.sin(player.angle) * 7 };
  for (let i = 1; i < n; i++) {
    const dx = s[i].x - s[i - 1].x, dy = s[i].y - s[i - 1].y, d = Math.hypot(dx, dy) || 1, wave = Math.sin(cam.t * 9 - i * 0.9) * 0.28 * i;
    const x = s[i].x - dy / d * wave, y = s[i].y + dx / d * wave, d2 = Math.hypot(x - s[i - 1].x, y - s[i - 1].y) || 1, keep = Math.min(d2, 6.2);
    s[i] = { x: s[i - 1].x + (x - s[i - 1].x) / d2 * keep, y: s[i - 1].y + (y - s[i - 1].y) / d2 * keep };
  }
}
function drawScarf() {
  const s = player.scarf, left = [], right = [];
  s.forEach((p, i) => {
    const q = s[Math.min(s.length - 1, i + 1)], o = s[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, half = 4.6 - i * 0.28;
    left.push([p.x - dy / d * half, p.y + dx / d * half]);
    right.unshift([p.x + dy / d * half, p.y - dx / d * half]);
  });
  ctx.beginPath();
  for (const [x, y] of [...left, ...right]) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLOR.white;
  ctx.stroke();
  ctx.fillStyle = COLOR.orange;
  ctx.fill();
}

// 연사 중 감속: 네 토막의 호가 몸으로 조여들고, 떼면 풀리며 사라집니다. 호가 길수록 많이 느려진 것입니다.
function drawBrace() {
  const slowed = 1 - WEAPONS[player.gun].firePace, k = player.brace;
  if (k < 0.03 || slowed <= 0) return;
  const r = BODY + 8 + (1 - Ease.backOut(k)) * 16, half = slowed * TAU / 8;
  ctx.globalAlpha = k;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = TAU / 8 + i * TAU / 4;
    ctx.moveTo(player.x + Math.cos(a - half) * r, player.y + Math.sin(a - half) * r);
    ctx.arc(player.x, player.y, r, a - half, a + half);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// 탄퍼짐: 총구에서 뻗어 나가며 사라지는 부채꼴과, 그 양 끝의 짧은 선. 총알은 이 사이로 나갑니다.
// 조준이 모일수록 부채꼴은 옅어지고 선은 또렷해집니다. 쏘면 선이 앞으로 튀었다 돌아옵니다.
function drawSpread() {
  if (player.swap || player.load) return;
  const w = WEAPONS[player.gun], a = player.angle, half = Math.min(spread(), TAU / 4), reach = Math.min(w.range, 210);
  const { x, y } = player, close = 66 + player.jolt.x * 1.6, far = close + 16;
  const wash = ctx.createRadialGradient(x, y, 20, x, y, reach + BODY);
  wash.addColorStop(0, 'rgba(255,140,0,.5)');
  wash.addColorStop(1, 'rgba(255,140,0,0)');
  ctx.globalAlpha = (0.25 + 0.5 * player.loose) * player.out;
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, reach + BODY, a - half, a + half);
  ctx.fill();
  ctx.globalAlpha = (0.95 - 0.35 * player.loose) * clamp(player.out, 0, 1);
  ctx.strokeStyle = COLOR.deep;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const side of [a - half, a + half]) {
    ctx.moveTo(x + Math.cos(side) * close, y + Math.sin(side) * close);
    ctx.lineTo(x + Math.cos(side) * far, y + Math.sin(side) * far);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawPlayer() {
  if (over === 'lost') return;
  const born = Math.max(0, player.born), lift = 220 * (1 - born), k = BODY / 20;
  ctx.save();
  ctx.translate(player.x, player.y - lift);
  if (player.mercy > 0 && player.hurt < 0.3 && Math.sin(clock * 38) > 0.2) ctx.globalAlpha = 0.25;   // 무적인 동안에는 깜빡입니다
  squeeze(ctx, player.angle, player.squash.x);
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 5) squeeze(ctx, Math.atan2(player.vy, player.vx), Math.min(0.12, speed / 3000));
  ctx.scale(k, k);
  ctx.rotate(Math.sin(player.step) * 0.045);
  const w = WEAPONS[player.gun], armed = !player.swap;
  withPen(player.hurt > 0.5 ? { ink: COLOR.red } : {}, () => heroArt(ctx, armed ? player.gun : '', {
    angle: player.angle, out: Math.max(0, player.out), back: player.jolt.x, spin: cam.t * 9,
    ready: player.ammo > 0 && player.wait < w.fireEvery * 0.45,
  }));
  if (armed && player.flash < 0.07 && !/flame|disc|seeker/.test(w.look) && !calm.matches) {   // 총구의 불꽃
    ctx.rotate(player.angle);
    ctx.translate(TOP[player.gun].tip + 3, 0);
    const size = (7 + Math.min(14, w.damage * w.pellets * 0.3)) * (1.25 - player.flash / 0.07);
    for (const [grow, fill] of [[1.35, COLOR.ink], [1, COLOR.orange], [0.55, COLOR.light]]) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8, far = size * grow * (i % 2 ? 0.45 : i ? 0.8 : 1.9);
        ctx.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      }
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }
  ctx.restore();
  if (player.load) {                          // 연구실에서 탄약을 채우는 동안: 차오르는 고리
    ctx.strokeStyle = COLOR.orange;
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(player.x, player.y, BODY + 13, -TAU / 4, -TAU / 4 + TAU * (1 - player.load / 0.7));
    ctx.stroke();
  }
}

// 룰렛: 머리 위의 상자 안에서 무기들이 돌다가 하나에 멈춥니다. 멈추면 상자가 번쩍이고 잠시 뒤 접힙니다.
function drawReel() {
  const s = player.swap, shut = clamp((player.got - 0.65) / 0.25, 0, 1);
  if ((!s && shut >= 1) || over === 'lost') return;
  const open = s ? Ease.backOut(Math.min(1, s.t / 0.18)) : (1 + 0.3 * (1 - Ease.elasticOut(Math.min(1, player.got / 0.5)))) * (1 - Ease.backIn(shut));
  if (open <= 0.01) return;
  const w = 104, h = 48, c = 9, landed = !s && player.got < 0.12;
  ctx.save();
  ctx.translate(clamp(player.x, WALL + w / 2 + 6, world.w - WALL - w / 2 - 6), player.y < 110 ? player.y + 66 : player.y - 66);
  ctx.scale(open, open);
  const box = shapeOf(`M${-w / 2 + c} ${-h / 2}H${w / 2 - c}L${w / 2} ${-h / 2 + c}V${h / 2 - c}L${w / 2 - c} ${h / 2}H${-w / 2 + c}L${-w / 2} ${h / 2 - c}V${-h / 2 + c}z`);
  ctx.lineWidth = 6;
  ctx.strokeStyle = COLOR.ink;
  ctx.stroke(box);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = COLOR.white;
  ctx.fillStyle = landed ? COLOR.orange : COLOR.black;
  ctx.fill(box);
  ctx.stroke(box);
  ctx.clip(box);
  const at = s ? reelAt(s) : 0, reel = s ? s.reel : [player.gun];
  withPen({ ink: COLOR.white, paper: landed ? COLOR.orange : COLOR.black }, () => reel.forEach((id, i) => {
    const y = (i - at) * h;
    if (Math.abs(y) > h) return;
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(0.58, 0.58);
    gunSide(ctx, id);
    ctx.restore();
  }));
  ctx.restore();
}

/* ───────── 탄 ───────── */
// 머리는 둥글고 꼬리는 뾰족한 줄기
function streak(b, long, wide, fill) {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle);
  ctx.beginPath();
  ctx.moveTo(b.x - cos * long, b.y - sin * long);
  ctx.arc(b.x, b.y, wide, b.angle + TAU / 4, b.angle - TAU / 4, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function trail(b, wide, fill) {               // 지나온 길을 따라 휘는 꼬리
  const n = b.trail.length / 2;
  ctx.strokeStyle = fill;
  ctx.lineCap = 'round';
  for (let i = 1; i < n; i++) {
    ctx.lineWidth = wide * i / n;
    ctx.beginPath();
    ctx.moveTo(b.trail[i * 2 - 2], b.trail[i * 2 - 1]);
    ctx.lineTo(b.trail[i * 2], b.trail[i * 2 + 1]);
    ctx.stroke();
  }
}
function turned(b, draw) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  draw();
  ctx.restore();
}
const ROCKET = {
  body: shapeOf('M-13-5H4L10-3V3L4 5h-17zM-17-10l9 5V5l-9 5z'), nose: shapeOf('M6-5q8 1 11 5-3 4-11 5z'), dart: shapeOf('M-9-6L10 0-9 6-5 0z'),
};
function flameTail(size) {
  const long = size * random(1.2, 2.2);
  for (const [k, fill] of [[1, COLOR.orange], [0.55, COLOR.yellow]]) {
    ctx.beginPath();
    ctx.moveTo(-15, -size * 0.45 * k);
    ctx.lineTo(-15 - long * k, 0);
    ctx.lineTo(-15, size * 0.45 * k);
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

const spent = b => b.back ? 0.5 : Math.min(1, b.gone / b.range);   // 사거리를 쓴 비율. 되돌아오는 탄은 한창때의 모습으로 둡니다
const SHOTS = {                               // 무기의 look마다 다른 탄의 모양
  slug(b) {
    const long = Math.min(b.gone + 4, 14 + b.speed * 0.028);
    streak(b, long + 5, b.r + 2, COLOR.ink);
    streak(b, long, b.r, COLOR.orange);
  },
  pellet(b) {
    const fade = 1 - Ease.expoIn(spent(b)), long = Math.min(b.gone + 3, 22) * fade;
    streak(b, long + 4, (b.r + 1.6) * fade, COLOR.ink);
    streak(b, long, b.r * fade, COLOR.orange);
  },
  rail(b) {
    const long = Math.min(b.gone, 340);
    streak(b, long, b.r + 3, COLOR.ink);
    streak(b, long * 0.9, b.r + 0.5, COLOR.orange);
    streak(b, long * 0.5, b.r * 0.5, COLOR.light);
  },
  rocket(b) {
    turned(b, () => {
      const k = b.r / 8 * Ease.backOut(Math.min(1, b.age / 0.15));
      ctx.scale(k, k);
      flameTail(16);
      paint(ctx, ROCKET.body, COLOR.ink, 3);
      paint(ctx, ROCKET.nose, COLOR.orange, 3);
    });
  },
  seeker(b) {
    trail(b, b.r * 1.5, COLOR.orange);
    turned(b, () => { ctx.scale(b.r / 5, b.r / 5); paint(ctx, ROCKET.dart, COLOR.ink, 2.6); });
  },
  ball(b) {
    turned(b, () => {
      const k = Ease.elasticOut(1 - b.pop * 0.7);   // 튕기면 납작해졌다가 출렁이며 펴집니다
      ctx.scale(b.pop ? k : 1.1, b.pop ? 2 - k : 0.95);
      paint(ctx, disc(0, 0, b.r + 2), COLOR.ink, 0);
      paint(ctx, disc(0, 0, b.r), COLOR.orange, 0);
      paint(ctx, disc(-b.r * 0.2, -b.r * 0.3, b.r * 0.32), COLOR.light, 0);
    });
  },
  flame(b) {
    const p = spent(b), fill = p < 0.12 ? COLOR.light : p < 0.38 ? COLOR.yellow : p < 0.68 ? COLOR.orange : p < 0.86 ? COLOR.deep : COLOR.ink;
    paint(ctx, disc(b.x, b.y, b.r * (p > 0.8 ? Ease.quadOut((1 - p) / 0.2) : 1)), fill, 0);
  },
  disc(b) {
    trail(b, b.r * 1.1, COLOR.orange);
    turned(b, () => { ctx.scale(b.r / 12, b.r / 12); saw(ctx, b.age * 26); });
  },
  bolt(b) {
    const cos = Math.cos(b.angle), sin = Math.sin(b.angle), long = Math.min(b.gone, 46);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    for (let i = 1; i <= 4; i++) {
      const off = i < 4 ? random(-8, 8) : 0;
      ctx.lineTo(b.x - cos * long * i / 4 - sin * off, b.y - sin * long * i / 4 + cos * off);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [width, fill] of [[b.r + 4, COLOR.ink], [b.r, COLOR.orange], [b.r * 0.35, COLOR.light]]) { ctx.lineWidth = width; ctx.strokeStyle = fill; ctx.stroke(); }
  },
  shot(b) {                                   // 적의 총알. 언제나 붉고 둥급니다
    const k = Ease.backOut(Math.min(1, b.age / 0.16)), r = b.r * k;
    ctx.globalAlpha = 0.3;
    streak(b, Math.min(b.gone, r * 5), r, COLOR.red);
    ctx.globalAlpha = 1;
    paint(ctx, disc(b.x, b.y, r + 1), COLOR.red, 3);
    paint(ctx, disc(b.x, b.y, r * 0.45), COLOR.light, 0);
  },
  missile(b) {
    turned(b, () => {
      const k = b.r / 8 * Ease.backOut(Math.min(1, b.age / 0.2));
      ctx.scale(k, k);
      flameTail(13);
      paint(ctx, ROCKET.body, COLOR.ink, 3);
      paint(ctx, ROCKET.nose, COLOR.red, 3);
    });
  },
};

/* ───────── 조준원 ─────────
   마우스 자리에 그립니다. 크기는 그 거리에서의 탄퍼짐, 바깥 호는 남은 탄약입니다. */
const reticle = { r: 20, turn: 0 };
function drawReticle(dt) {
  if (!pointer.inside || pointer.touch || over || paused) return;
  const { x, y } = pointer, w = WEAPONS[player.gun], busy = player.swap || player.load, full = w.ammo;
  const goal = busy ? 13 : clamp(dist(pointer, player) * Math.tan(Math.min(1.2, spread())), 9, 64) + player.jolt.x * 0.6;
  reticle.r = mix(reticle.r, goal, easeTo(dt, 20));
  reticle.turn += dt * (busy ? 14 : 0.6);
  const r = reticle.r, left = player.ammo / full, low = left <= 0.25 && !busy;
  const lines = (width, fill) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = reticle.turn * (busy ? 1 : 0) + i * TAU / 4;
      ctx.moveTo(x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1));
      ctx.lineTo(x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9));
    }
    ctx.stroke();
  };
  ctx.lineCap = 'butt';
  lines(5.5, COLOR.white);
  lines(2.8, COLOR.ink);
  paint(ctx, disc(x, y, 2.2), COLOR.ink, 2);
  ctx.lineWidth = 7;
  ctx.strokeStyle = COLOR.white;
  ctx.beginPath();
  ctx.arc(x, y, r + 15, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLOR.shade;
  ctx.stroke();
  const share = player.swap ? player.swap.t / player.swap.time : player.load ? 1 - player.load / 0.7 : left;
  ctx.strokeStyle = low && Math.sin(cam.t * 16) > 0 ? COLOR.red : COLOR.orange;
  ctx.beginPath();
  ctx.arc(x, y, r + 15, -TAU / 4, -TAU / 4 + TAU * clamp(share, 0, 1));
  ctx.stroke();
}

// 터치: 손가락을 댄 자리와 끌고 간 자리
function drawThumbs() {
  for (const t of Object.values(thumbs)) {
    if (!t) continue;
    const far = Math.hypot(t.x - t.x0, t.y - t.y0), k = far > 50 ? 50 / far : 1;
    ctx.lineWidth = 4;
    ctx.strokeStyle = COLOR.grey;
    ctx.stroke(disc(t.x0, t.y0, 50));
    paint(ctx, disc(t.x0 + (t.x - t.x0) * k, t.y0 + (t.y - t.y0) * k, 22), t === thumbs.aim ? COLOR.orange : COLOR.ink, 4);
  }
}

/* ───────── 한 장면 ───────── */
function draw(dt = 0) {
  if (room.backdrop) { drawBackdrop(dt); return; }
  const goal = mood.night !== mood.boss ? 1 : 0;
  if (goal !== mood.goal) {                   // 흑백이 뒤집힙니다
    mood.goal = goal;
    tween(mood, { k: goal }, 0.5, Ease.expoOut, { line: 'ui' });
    remark((goal ? NIGHT : DAY).mark);
  }
  dye(mood.k);
  withPen({ ink: COLOR.ink, paper: COLOR.white }, () => drawWorld(dt));
}

function drawWorld(dt) {
  const k = world.scale * world.dpr, sx = Math.sin(cam.t * 71) * cam.shake * k, sy = Math.cos(cam.t * 59) * cam.shake * k;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLOR.ink;                  // 벽 바깥은 먹색 띠
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(k, 0, 0, k, sx, sy);
  drawFloor(dt);
  if (room === ROOMS.weapons) drawRange();
  for (const o of covers) shadow(o.x, o.y, COVER_RADIUS * o.size);
  for (const e of enemies) if (e.born >= 1) shadow(e.x, e.y, e.def.radius); else drawOmen(e);
  if (over !== 'lost') shadow(player.x, player.y, BODY, 0.3 + 0.7 * clamp(player.born, 0, 1));
  enemies.forEach(drawTell);
  if (over !== 'lost' && player.born >= 1) drawSpread();
  covers.forEach(drawCover);
  for (const b of bits) if (b.shape === 'gun' || b.shape === 'shell') drawBit(ctx, b);
  enemies.forEach(drawEnemy);
  if (over !== 'lost') {
    flowScarf();
    if (player.born >= 1) drawScarf();
    drawBrace();
  }
  drawPlayer();
  for (const b of bullets) SHOTS[b.look](b);
  arcs.forEach(drawArc);
  blasts.forEach(drawBlast);
  for (const b of bits) if (b.shape !== 'gun' && b.shape !== 'shell') drawBit(ctx, b);
  rings.forEach(drawRing);
  drawReel();
  drawBoss();
  floats.forEach(drawFloat);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  if (player.hurt > 0) {                      // 맞으면 화면 둘레가 붉게 조여들었다가 풀립니다
    ctx.strokeStyle = COLOR.red;
    ctx.lineWidth = 44 * Ease.quadOut(player.hurt);
    ctx.strokeRect(0, 0, world.w, world.h);
  }
  drawReticle(dt);
  drawThumbs();
}

/* ───────── 타이틀의 선화 ─────────
   검은 바탕에 무기가 한 자루씩, 선이 그어지듯 나타났다가 화면 앞으로 다가오며 사라집니다. 뒤에는 적들이 줄지어 섭니다. */
const show = { at: Math.floor(Math.random() * WEAPON_IDS.length), line: 0, zoom: 0, hot: 0, x: 0, y: 0 };
function playShow() {
  timeline.ui = timeline.ui.filter(t => t.o !== show);
  if (room !== ROOMS.title) return;
  show.at = (show.at + 1) % WEAPON_IDS.length;
  Object.assign(show, { line: 0, zoom: 0, hot: 0 });
  tween(show, { line: 1 }, 1.5, Ease.cubicOut, { line: 'ui' });
  tween(show, { hot: 1 }, 0.6, Ease.elasticOut, { line: 'ui', delay: 1.1 });
  tween(show, { zoom: 1 }, 0.6, Ease.expoIn, { line: 'ui', delay: 3.6, done: playShow });
}

function drawBackdrop(dt) {
  const w = canvas.width, h = canvas.height, tall = h > w, unit = Math.min(w / (tall ? 640 : 1300), h / 760);
  show.x = mix(show.x, pointer.seen ? pointer.x / world.w - 0.5 : 0, easeTo(dt, 4));   // 마우스를 따라 앞뒤 층이 다르게 밀립니다
  show.y = mix(show.y, pointer.seen ? pointer.y / world.h - 0.5 : 0, easeTo(dt, 4));
  cam.t += dt;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = DAY.black;
  ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = 'round';

  const row = ['boss', 'sentry', 'gunner', 'shield', 'sniper', 'homer', 'flanker', 'splitter'], gap = 200 * unit, span = gap * row.length;
  withPen({ ink: DAY.black, paper: '#3d3d3d', danger: '#3d3d3d' }, () => row.forEach((type, i) => {
    const x = ((i * gap - cam.t * 14 * unit) % span + span) % span - gap / 2, k = (type === 'boss' ? 4.4 : 2.6) * unit;
    ctx.save();
    ctx.translate(x - show.x * 30 * unit, h * 0.86 - show.y * 16 * unit);
    ctx.scale(k, k);
    foeArt(ctx, type, { angle: -TAU / 4 + Math.sin(cam.t * 0.7 + i) * 0.5, t: cam.t, step: cam.t * 3, guard: 150 * DEG });
    ctx.restore();
  }));

  if (room !== ROOMS.title) return;           // 지시서 뒤에는 적들만 서 있습니다
  const s = SIDE[WEAPON_IDS[show.at]], k = 3.5 * unit * (1 + show.zoom * 2.2), dash = 1100;   // 가장 긴 윤곽보다 긴 점선 하나를 밀어 넣으면, 선이 그어지는 것처럼 보입니다
  ctx.save();
  ctx.translate(w * (tall ? 0.5 : 0.29) - show.x * 80 * unit, h * (tall ? 0.46 : 0.62) - show.y * 44 * unit);
  ctx.scale(k, k);
  ctx.translate(-80, -32);
  ctx.globalAlpha = 1 - show.zoom;
  ctx.setLineDash([dash, dash]);
  ctx.lineDashOffset = dash * (1 - show.line);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = DAY.white;
  ctx.stroke(s.body);
  ctx.strokeStyle = DAY.grey;
  ctx.stroke(s.slit);
  ctx.setLineDash([]);
  if (s.hot && show.hot > 0) {
    ctx.globalAlpha = clamp(show.hot, 0, 1) * (1 - show.zoom);
    ctx.fillStyle = COLOR.orange;
    ctx.fill(s.hot);
  }
  ctx.restore();
}

// 효과: 사건 하나에 효과 하나. 흩어지는 네모, 퍼지는 원, 옮겨붙는 번개가 전부입니다. 모두 무늬 없는 한 가지 색이고, 출발과 도착과 곡선을 가진 작은 트윈입니다

let bits = [], blasts = [], arcs = [];
const BIT_LIMIT = 300;
function clearEffects() {
  bits = []; blasts = []; arcs = [];
}

// 쓰러지거나, 부서지거나, 다쳤을 때: 반지름 body인 몸이 작은 네모 n개로 갈라져, angle에서 좌우로 wide까지 흩어집니다.
function scatter(x, y, body, { n = 10, color = COLOR.ink, angle = 0, wide = TAU / 2 } = {}) {
  if (calm.matches) n = Math.ceil(n / 3);
  for (let i = 0; i < n && bits.length < BIT_LIMIT; i++) {
    const to = angle + random(-wide, wide), cos = Math.cos(to), sin = Math.sin(to), from = body * random(0, 0.8), far = body * random(1, 4);
    bits.push({ x: x + cos * from, y: y + sin * from, tx: x + cos * far, ty: y + sin * far, r: body * random(0.14, 0.28), color, age: 0, life: random(0.4, 0.7) });
  }
}

// 폭발: 피해가 닿는 범위까지 원이 퍼지고, 가운데부터 비어 사라집니다.
const blastAt = (x, y, r, color) => blasts.push({ x, y, r, color, age: 0, life: 0.4 });

// 연쇄: 두 점을 잇는 꺾은선
function arcTo(a, b) {
  const bends = Array.from({ length: Math.max(1, Math.round(dist(a, b) / 26)) }, () => random(-9, 9));
  arcs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, bends, age: 0, life: 0.2 });
}

function updateEffects(dt) {
  for (const list of [bits, blasts, arcs]) for (const o of list) o.age += dt;
  const alive = o => o.age < o.life;
  bits = bits.filter(alive);
  blasts = blasts.filter(alive);
  arcs = arcs.filter(alive);
}

/* ───────── 그리기 ───────── */
function drawBit(b) {
  const t = b.age / b.life, p = Ease.expoOut(t), r = b.r * (1 - t);
  ctx.fillStyle = b.color;
  ctx.fillRect(mix(b.x, b.tx, p) - r, mix(b.y, b.ty, p) - r, r * 2, r * 2);
}

function drawBlast(b) {
  const t = b.age / b.life, size = b.r * Ease.expoOut(t), hole = size * Ease.quadOut(clamp((t - 0.1) / 0.9, 0, 1));
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(b.x, b.y, size, 0, TAU);
  ctx.moveTo(b.x + hole, b.y);
  ctx.arc(b.x, b.y, hole, 0, TAU, true);
  ctx.fill();
}

// 옆으로 bends만큼 꺾이며 가는 선
function crooked(x1, y1, x2, y2, bends) {
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  bends.forEach((off, i) => {
    const t = (i + 1) / (bends.length + 1);
    ctx.lineTo(x1 + dx * t - dy / d * off, y1 + dy * t + dx / d * off);
  });
  ctx.lineTo(x2, y2);
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = COLOR.orange;
  ctx.stroke();
}
function drawArc(a) {
  ctx.lineWidth = 5 * (1 - Ease.expoIn(a.age / a.life));
  crooked(a.x1, a.y1, a.x2, a.y2, a.bends);
}

// 굵은 글꼴을 받지 못했으면(인터넷이 없을 때) 기본 글꼴을 가장 굵게 씁니다
const hasDisplay = () => document.fonts.size > 0;
function letters(text, x, y, size, fill, align = 'center') {
  ctx.font = `${hasDisplay() ? '' : '900 '}${size}px ${DISPLAY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

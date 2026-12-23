// 효과: 사건 하나에 효과 하나. 흩어지는 네모, 퍼지는 원, 총알이 지나간 선, 바닥의 핏방울이 전부입니다. 모두 무늬 없는 한 가지 색이고, 출발과 도착과 곡선을 가진 작은 트윈입니다

let bits = [], blasts = [], traces = [], drips = [];
const BIT_LIMIT = 300;
function clearEffects() {
  bits = []; blasts = []; traces = []; drips = [];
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

// 총알이 지나간 길. 쏘는 순간 끝까지 그어지고 곧 가늘어져 사라집니다.
const traceShot = (points, color, width) => traces.push({ points, color, width, age: 0, life: 0.11 });

// 피가 나는 동안 바닥에 떨어지는 방울
const dripAt = (x, y) => drips.push({ x: x + random(-8, 8), y: y + random(-8, 8), r: random(2, 4), age: 0, life: 2.5 });

function updateEffects(dt) {
  for (const list of [bits, blasts, traces, drips]) for (const o of list) o.age += dt;
  const alive = o => o.age < o.life;
  bits = bits.filter(alive);
  blasts = blasts.filter(alive);
  traces = traces.filter(alive);
  drips = drips.filter(alive);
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

function drawTrace(t) {
  ctx.strokeStyle = t.color;
  ctx.lineWidth = t.width * (1 - Ease.quadOut(t.age / t.life));
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  t.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}
const drawDrip = d => paint(ctx, disc(d.x, d.y, d.r * Math.min(1, (d.life - d.age) * 2)), COLOR.red, 0);

// 굵은 글꼴을 받지 못했으면(인터넷이 없을 때) 기본 글꼴을 가장 굵게 씁니다
const hasDisplay = () => document.fonts.size > 0;
function letters(text, x, y, size, fill, align = 'center') {
  ctx.font = `${hasDisplay() ? '' : '900 '}${size}px ${DISPLAY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

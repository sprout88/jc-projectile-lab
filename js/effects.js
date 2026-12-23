// 효과: 파편, 고리, 폭발, 튀어 오르는 글자, 바닥의 흔적, 화면 흔들림. 하나하나가 출발점과 도착점과 곡선을 가진 작은 트윈입니다

let bits = [], rings = [], blasts = [], floats = [], arcs = [], stains = [];
const cam = { shake: 0, t: 0 };
const BIT_LIMIT = 500;

/* ───────── 바닥 ─────────
   흔적은 따로 둔 그림판에 한 번 찍고 잊습니다. 아무리 쌓여도 느려지지 않습니다. */
const ground = document.createElement('canvas'), gctx = ground.getContext('2d');
function clearEffects() {
  bits = []; rings = []; blasts = []; floats = []; arcs = []; stains = [];
  cam.shake = 0;
  gctx.setTransform(1, 0, 0, 1, 0, 0);
  gctx.clearRect(0, 0, ground.width, ground.height);
}
function resizeGround(w, h) {
  const old = document.createElement('canvas');
  old.width = Math.max(1, ground.width);
  old.height = Math.max(1, ground.height);
  old.getContext('2d').drawImage(ground, 0, 0);
  ground.width = w;
  ground.height = h;
  gctx.drawImage(old, 0, 0, w, h);
}
function remark(color) {                       // 지금까지의 흔적을 한 가지 색으로 다시 칠합니다
  gctx.save();
  gctx.setTransform(1, 0, 0, 1, 0, 0);
  gctx.globalCompositeOperation = 'source-in';
  gctx.fillStyle = color;
  gctx.fillRect(0, 0, ground.width, ground.height);
  gctx.restore();
}
function onGround(draw) {
  const k = world.scale * world.dpr;
  gctx.setTransform(k, 0, 0, k, 0, 0);
  draw(gctx);
}

/* ───────── 만들기 ───────── */
// 조각 하나. to 방향으로 far만큼, curve를 따라 날아갑니다. lift는 떠오르는 높이이고, bake면 끝난 뒤 바닥에 흔적으로 남습니다.
function bit(o) {
  if (bits.length >= BIT_LIMIT) return;
  bits.push({
    shape: 'shard', color: COLOR.ink, r: 5, life: 0.5, age: 0, angle: random(0, TAU), spin: 0, lift: 0, curve: Ease.expoOut,
    form: [random(0.7, 1.2), random(0.7, 1.2), random(0.7, 1.2)],
    ...o,
    tx: o.x + Math.cos(o.to) * o.far, ty: o.y + Math.sin(o.to) * o.far,
  });
}

// 여러 조각을 angle 쪽으로 wide만큼 벌려 터뜨립니다. far, r, life는 [가장 작게, 가장 크게]입니다.
function burst(x, y, { n = 8, angle = 0, wide = TAU / 2, far = [30, 90], r = [3, 7], life = [0.3, 0.6], colors = [COLOR.ink], shape = 'shard', spin = 6, bake } = {}) {
  if (calm.matches) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) bit({
    x, y, shape, bake, to: angle + random(-wide, wide), far: random(...far), r: random(...r), life: random(...life),
    color: colors[i % colors.length], spin: random(-spin, spin),
  });
}
const ring = (x, y, o) => rings.push({ x, y, from: 0, to: 60, width: 5, life: 0.4, color: COLOR.ink, age: 0, ...o });

// 톡 튀어나왔다가 사라지는 글자
const say = (x, y, text, o) => floats.push({ x, y, text, size: 22, color: COLOR.orange, life: 0.8, rise: 34, tilt: random(-0.12, 0.12), age: 0, ...o });

// 바닥의 얼룩. 퍽 하고 번진 다음 바닥에 찍힙니다.
function stain(x, y, r, { angle = 0, wide = TAU / 2, n = 7 } = {}) {
  const blobs = [[0, 0, r * 0.5]];
  for (let i = 0; i < n; i++) {
    const a = angle + random(-wide, wide), far = random(0.5, 1.5) * r;
    blobs.push([Math.cos(a) * far, Math.sin(a) * far, random(0.08, 0.3) * r]);
  }
  stains.push({ x, y, blobs, age: 0, life: 0.4 });
}

function blastAt(x, y, r) {
  const spikes = Array.from({ length: 18 }, () => random(0.72, 1.12));
  blasts.push({ x, y, r, spikes, spin: random(0, TAU), age: 0, life: 0.55 });
  burst(x, y, { n: 10, far: [r * 0.5, r * 1.3], r: [r * 0.08, r * 0.2], life: [0.4, 0.9], shape: 'puff', colors: [COLOR.grey, COLOR.shade, COLOR.ink] });
  burst(x, y, { n: 12, far: [r * 0.8, r * 1.7], r: [3, 8], life: [0.25, 0.55], shape: 'spark', colors: [COLOR.orange, COLOR.yellow] });
  stain(x, y, r * 0.55, { n: 12 });
  shake(clamp(r / 9, 4, 16));
}

function shake(power) {
  if (!calm.matches) cam.shake = Math.max(cam.shake, power);
}

/* ───────── 진행 ───────── */
function updateEffects(dt) {
  cam.t += dt;
  cam.shake *= Math.exp(-8 * dt);
  for (const list of [bits, rings, blasts, floats, arcs, stains]) for (const o of list) o.age += dt;
  for (const b of bits) if (b.age >= b.life && b.bake) onGround(g => drawBit(g, { ...b, age: b.life * 0.999, color: COLOR.mark, final: true }));
  for (const s of stains) if (s.age >= s.life) onGround(g => drawStain(g, { ...s, age: s.life }));
  const alive = o => o.age < o.life;
  bits = bits.filter(alive);
  rings = rings.filter(alive);
  blasts = blasts.filter(alive);
  floats = floats.filter(alive);
  arcs = arcs.filter(alive);
  stains = stains.filter(alive);
}

/* ───────── 그리기 ───────── */
function drawBit(g, b) {
  const t = b.age / b.life, p = b.curve(t), x = mix(b.x, b.tx, p), y = mix(b.y, b.ty, p);
  const h = b.lift * 4 * t * (1 - t);         // 포물선으로 떴다가 떨어집니다
  const size = b.final || b.shape === 'gun' || b.shape === 'shell' ? 1 : 1 - Ease.expoIn(t);
  g.save();
  g.translate(x, y - h);
  if (b.shape === 'spark') {                  // 날아가는 방향으로 길쭉한 불티
    g.rotate(Math.atan2(b.ty - b.y, b.tx - b.x));
    g.fillStyle = b.color;
    g.fillRect(-b.r * 2.5 * (1 - p), -b.r * 0.22, b.r * 2.5 * (1 - p) + b.r, b.r * 0.44);
  } else if (b.shape === 'puff') {            // 부풀었다가 스러지는 연기
    paint(g, disc(0, 0, b.r * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) ** 0.6), b.color, 0);
  } else if (b.shape === 'dot') {
    paint(g, disc(0, 0, b.r * size), b.color, 0);
  } else {
    g.rotate(b.angle + b.spin * p);
    if (b.shape === 'shell') {
      g.fillStyle = b.color;
      g.fillRect(-b.r, -b.r * 0.4, b.r * 2, b.r * 0.8);
    } else if (b.shape === 'gun') {
      g.scale(b.r, b.r);
      withPen({ ink: b.color, paper: b.final ? COLOR.paper : COLOR.white, hot: b.final ? b.color : COLOR.orange }, () => gunSide(g, b.gun, b.final ? 0 : 6));
    } else {
      g.fillStyle = b.color;
      g.beginPath();
      b.form.forEach((far, i) => {
        const a = i * TAU / 3;
        g.lineTo(Math.cos(a) * far * b.r * size, Math.sin(a) * far * b.r * size);
      });
      g.fill();
    }
  }
  g.restore();
}

function drawStain(g, s) {
  const k = Ease.backOut(Math.min(1, s.age / s.life));
  g.fillStyle = COLOR.mark;
  g.beginPath();
  for (const [x, y, r] of s.blobs) {
    g.moveTo(s.x + x * k + r * k, s.y + y * k);
    g.arc(s.x + x * k, s.y + y * k, Math.max(0, r * k), 0, TAU);
  }
  g.fill();
}

function drawRing(r) {
  const t = r.age / r.life;
  ctx.strokeStyle = r.color;
  ctx.lineWidth = r.width * (1 - t);
  ctx.beginPath();
  ctx.arc(r.x, r.y, mix(r.from, r.to, Ease.expoOut(t)), 0, TAU);
  ctx.stroke();
}

// 뾰족한 불꽃 두 겹이 확 퍼지고, 가운데부터 비어 가며 고리만 남았다가 사라집니다.
function drawBlast(b) {
  const t = b.age / b.life, grow = Ease.expoOut(Math.min(1, t * 1.5));
  if (!calm.matches) {                        // 둘레의 실루엣을 하얗게 날려 버리는 빛
    const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 1.7);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.45, 'rgba(255,255,255,.75)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = (1 - t) ** 1.5;
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - b.r * 1.7, b.y - b.r * 1.7, b.r * 3.4, b.r * 3.4);
    ctx.globalAlpha = 1;
  }
  const star = (size, hole, spin, fill) => {
    if (hole >= size * 1.1) return;
    ctx.beginPath();
    b.spikes.forEach((far, i) => {
      const a = b.spin + spin + i * TAU / b.spikes.length, half = TAU / b.spikes.length / 2;
      ctx.lineTo(b.x + Math.cos(a) * size * far, b.y + Math.sin(a) * size * far);
      ctx.lineTo(b.x + Math.cos(a + half) * size * 0.7, b.y + Math.sin(a + half) * size * 0.7);
    });
    ctx.closePath();
    if (hole > 0) { ctx.moveTo(b.x + hole, b.y); ctx.arc(b.x, b.y, hole, 0, TAU, true); }
    ctx.fillStyle = fill;
    ctx.fill('evenodd');
  };
  const open = from => Ease.cubicOut(clamp((t - from) / (1 - from), 0, 1));
  star(b.r * grow, b.r * 1.12 * open(0.22), t * 0.5, COLOR.ink);
  star(b.r * 0.8 * grow, b.r * 0.9 * open(0.12), -t * 0.6, COLOR.orange);
  if (t < 0.4) paint(ctx, disc(b.x, b.y, b.r * 0.55 * (1 - t / 0.4)), COLOR.light, 0);
}

// 번개: 그릴 때마다 꺾이는 자리가 바뀌어 지직거립니다.
function drawArc(a) {
  const t = a.age / a.life, dx = a.x2 - a.x1, dy = a.y2 - a.y1, d = Math.hypot(dx, dy) || 1, n = Math.max(2, Math.round(d / 22));
  ctx.beginPath();
  ctx.moveTo(a.x1, a.y1);
  for (let i = 1; i < n; i++) {
    const off = random(-9, 9);
    ctx.lineTo(a.x1 + dx * i / n - dy / d * off, a.y1 + dy * i / n + dx / d * off);
  }
  ctx.lineTo(a.x2, a.y2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [width, fill] of [[9, COLOR.ink], [5, COLOR.orange], [2, COLOR.light]]) {
    ctx.lineWidth = width * (1 - Ease.expoIn(t));
    ctx.strokeStyle = fill;
    ctx.stroke();
  }
}

function drawFloat(f) {
  const out = clamp((f.age - f.life * 0.7) / (f.life * 0.3), 0, 1);
  const size = Ease.backOut(Math.min(1, f.age / 0.2)) * (1 - Ease.backIn(out));
  if (size <= 0.01) return;
  ctx.save();
  ctx.translate(f.x, f.y - f.rise * Ease.expoOut(f.age / f.life));
  ctx.rotate(f.tilt);
  ctx.scale(size, size);
  letters(f.text, 0, 0, f.size, f.color);
  ctx.restore();
}

// 굵은 글꼴을 받지 못했으면(인터넷이 없을 때) 기본 글꼴을 가장 굵게 씁니다
const hasDisplay = () => document.fonts.size > 0;
// 먹색 테를 두른 굵은 글자. 테는 흑백이 뒤집혀도 어둡게 둡니다
function letters(text, x, y, size, fill, edge = DAY.ink) {
  ctx.font = `${hasDisplay() ? '' : '900 '}${size}px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (edge) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.24;
    ctx.strokeStyle = edge;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// 실내: 벽과 가구, 그리고 적이 벽을 돌아 나를 찾아오는 길. 본 게임에서만 쓰입니다

/* 평면도. 자리는 모두 방 안쪽의 가로세로를 0~1로 본 비율이라, 화면의 비율이 달라도 그대로 맞습니다.
     start  내가 서는 자리
     walls  [x1, y1, x2, y2] 곧은 벽. 끊어진 곳이 문입니다. 총알도 시야도 막습니다
     tables [x, y, 가로, 세로, 종류] 가운데 자리와 크기(게임 단위). 걸음은 막지만, 낮아서 총알과 던진 것은 넘어갑니다 */
const PLANS = [
  { name: '사무실', start: [0.5, 0.5],         // 긴 복도 양쪽으로 방 다섯
    walls: [
      [0, 0.37, 0.08, 0.37], [0.21, 0.37, 0.43, 0.37], [0.57, 0.37, 0.79, 0.37], [0.92, 0.37, 1, 0.37],
      [0, 0.63, 0.17, 0.63], [0.31, 0.63, 0.69, 0.63], [0.83, 0.63, 1, 0.63],
      [0.34, 0, 0.34, 0.37], [0.66, 0, 0.66, 0.37], [0.5, 0.63, 0.5, 1],
    ],
    tables: [[0.17, 0.045, 96, 38, 'desk'], [0.5, 0.045, 104, 38, 'desk'], [0.83, 0.045, 96, 38, 'desk'], [0.25, 0.955, 120, 38, 'desk'], [0.75, 0.955, 120, 38, 'desk']] },
  { name: '술집', start: [0.52, 0.55],         // 홀과 긴 바, 안쪽의 창고와 주방
    walls: [[0.68, 0, 0.68, 0.14], [0.68, 0.33, 0.68, 0.66], [0.68, 0.85, 0.68, 1], [0.68, 0.5, 1, 0.5]],
    tables: [[0.31, 0.17, 230, 28, 'bar'], [0.13, 0.52, 44, 44, 'dine'], [0.34, 0.52, 44, 44, 'dine'], [0.13, 0.82, 44, 44, 'dine'], [0.34, 0.82, 44, 44, 'dine'], [0.5, 0.82, 44, 44, 'dine'], [0.965, 0.24, 40, 96, 'bar'], [0.85, 0.955, 110, 38, 'dine']] },
  { name: '아파트', start: [0.5, 0.5],         // 거실을 가운데 두고 침실 둘과 큰 방
    walls: [[0.33, 0, 0.33, 0.14], [0.33, 0.32, 0.33, 0.68], [0.33, 0.86, 0.33, 1], [0, 0.5, 0.33, 0.5], [0.67, 0, 0.67, 0.39], [0.67, 0.61, 0.67, 1]],
    tables: [[0.06, 0.25, 68, 100, 'bed'], [0.06, 0.75, 68, 100, 'bed'], [0.5, 0.045, 110, 38, 'dine'], [0.5, 0.955, 100, 38, 'desk'], [0.84, 0.28, 44, 44, 'dine'], [0.84, 0.74, 44, 44, 'dine']] },
];
const THICK = 12;                             // 벽의 두께
let plan = null, walls = [], tables = [];     // 지금의 평면도와, 화면 크기에 맞춰 놓은 네모들 {x, y, w, h}

function buildHouse(next) {
  plan = next;
  walls = [];
  tables = [];
  field = null;
  if (!plan) return;
  const tall = world.h > world.w, iw = world.w - WALL * 2, ih = world.h - WALL * 2;   // 세로로 긴 화면에서는 평면도를 돌려 놓습니다
  const at = (x, y) => tall ? [WALL + y * iw, WALL + x * ih] : [WALL + x * iw, WALL + y * ih];
  for (const [x1, y1, x2, y2] of plan.walls) {
    const [ax, ay] = at(x1, y1), [bx, by] = at(x2, y2);
    walls.push({ x: Math.min(ax, bx) - THICK / 2, y: Math.min(ay, by) - THICK / 2, w: Math.abs(bx - ax) + THICK, h: Math.abs(by - ay) + THICK });
  }
  for (const [x, y, a, b, kind] of plan.tables) {
    const [cx, cy] = at(x, y), w = tall ? b : a, h = tall ? a : b;
    tables.push({ x: cx - w / 2, y: cy - h / 2, w, h, kind });
  }
}
function enterHouse() {                       // 앞 판과 다른 곳을 고릅니다
  const others = PLANS.filter(p => p !== plan);
  buildHouse(RULES.indoor ? others[Math.floor(Math.random() * others.length)] : null);
  if (!plan) return;
  const [x, y] = world.h > world.w ? [...plan.start].reverse() : plan.start;
  player.x = WALL + x * (world.w - WALL * 2);
  player.y = WALL + y * (world.h - WALL * 2);
}

/* ───────── 부딪힘 ───────── */
// (x, y)에서 (cos, sin) 쪽으로 가다가 네모 b에 닿기까지의 거리와, 닿은 면이 보는 쪽. grow만큼 부풀려 볼 수 있습니다.
function toBox(x, y, cos, sin, b, grow = 0) {
  const side = (p, v, lo, hi) => Math.abs(v) < 1e-9 ? (p > lo && p < hi ? [-Infinity, Infinity] : [Infinity, -Infinity]) : v > 0 ? [(lo - p) / v, (hi - p) / v] : [(hi - p) / v, (lo - p) / v];
  const [x0, x1] = side(x, cos, b.x - grow, b.x + b.w + grow), [y0, y1] = side(y, sin, b.y - grow, b.y + b.h + grow);
  const near = Math.max(x0, y0), far = Math.min(x1, y1);
  if (near > far || far <= 0) return null;
  return x0 > y0 ? { d: Math.max(0, near), nx: -Math.sign(cos), ny: 0 } : { d: Math.max(0, near), nx: 0, ny: -Math.sign(sin) };
}
const offBox = (p, b) => Math.hypot(p.x - clamp(p.x, b.x, b.x + b.w), p.y - clamp(p.y, b.y, b.y + b.h));   // 네모까지의 거리. 안에 있으면 0입니다

// 반지름 r인 o를 벽과 가구 밖으로 밀어냅니다. 부딪혔는지 돌려줍니다.
function keepOut(o, r, boxes = [...tables, ...walls]) {
  let bumped = false;
  for (const b of boxes) {
    const px = clamp(o.x, b.x, b.x + b.w), py = clamp(o.y, b.y, b.y + b.h), dx = o.x - px, dy = o.y - py, gap = Math.hypot(dx, dy);
    if (gap >= r) continue;
    bumped = true;
    if (gap > 0) { o.x = px + dx / gap * r; o.y = py + dy / gap * r; continue; }
    const out = [[o.x - b.x, -1, 0], [b.x + b.w - o.x, 1, 0], [o.y - b.y, 0, -1], [b.y + b.h - o.y, 0, 1]].sort((p, q) => p[0] - q[0])[0];   // 속에 들어갔으면 가까운 면으로 나옵니다
    o.x += out[1] * (out[0] + r);
    o.y += out[2] * (out[0] + r);
  }
  return bumped;
}

// 반지름 r인 몸이 a에서 b까지 곧장 걸어갈 수 있는지
function canWalk(a, b, r) {
  const far = dist(a, b), cos = (b.x - a.x) / (far || 1), sin = (b.y - a.y) / (far || 1);
  for (const list of [walls, tables]) for (const box of list) {
    const hit = toBox(a.x, a.y, cos, sin, box, r);
    if (hit && hit.d < far) return false;
  }
  return true;
}

/* ───────── 길 찾기 ─────────
   바닥을 작은 칸으로 나누고, 나에게서부터 물이 번지듯 걸음 수를 매깁니다. 적은 수가 줄어드는 쪽으로 걸어옵니다. */
const CELL = 16, ROOMY = 25;                  // 칸의 크기, 벽에서 떨어져 걷는 거리
let field = null;
const tight = (p, b) => p.x > b.x - ROOMY && p.x < b.x + b.w + ROOMY && p.y > b.y - ROOMY && p.y < b.y + b.h + ROOMY;   // canWalk처럼 모서리까지 네모로 부풀려 봅니다. 기준이 다르면 문 모서리에서 멈춥니다
function flood(goal) {
  const cols = Math.ceil(world.w / CELL), rows = Math.ceil(world.h / CELL), steps = new Int16Array(cols * rows).fill(-1);
  for (let i = 0; i < steps.length; i++) {
    const p = { x: (i % cols + 0.5) * CELL, y: (Math.floor(i / cols) + 0.5) * CELL };
    if (p.x < WALL + ROOMY || p.y < WALL + ROOMY || p.x > world.w - WALL - ROOMY || p.y > world.h - WALL - ROOMY || walls.some(b => tight(p, b)) || tables.some(b => tight(p, b))) steps[i] = -2;   // 걸을 수 없는 칸
  }
  const f = { cols, rows, steps, x: goal.x, y: goal.y }, first = cellNear(f, goal, s => s !== -2);
  if (first < 0) return f;
  steps[first] = 0;
  for (let queue = [first], n = 0; n < queue.length; n++) for (const next of around(f, queue[n])) if (steps[next] === -1) { steps[next] = steps[queue[n]] + 1; queue.push(next); }
  return f;
}
function around({ cols, rows }, i) {
  const x = i % cols, y = Math.floor(i / cols), out = [];
  if (x > 0) out.push(i - 1);
  if (x < cols - 1) out.push(i + 1);
  if (y > 0) out.push(i - cols);
  if (y < rows - 1) out.push(i + cols);
  return out;
}
const middle = ({ cols }, i) => ({ x: (i % cols + 0.5) * CELL, y: (Math.floor(i / cols) + 0.5) * CELL });
function cellNear(f, p, good) {               // p에서 가장 가까운 쓸 만한 칸
  const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
  let best = -1, least = Infinity;
  for (let y = Math.max(0, cy - 3); y <= Math.min(f.rows - 1, cy + 3); y++) for (let x = Math.max(0, cx - 3); x <= Math.min(f.cols - 1, cx + 3); x++) {
    const i = y * f.cols + x, far = dist(middle(f, i), p) + (canSee(p, middle(f, i)) ? 0 : 200);   // 벽 너머의 칸은 마지막에 고릅니다
    if (good(f.steps[i]) && far < least) { least = far; best = i; }
  }
  return best;
}
// f를 따라갈 때 o가 지금 향할 자리. 곧장 걸어갈 수 있는 가장 먼 칸입니다.
function follow(f, o, r) {
  let i = cellNear(f, o, s => s >= 0);
  if (i < 0) return { x: f.x, y: f.y };
  let to = middle(f, i);
  for (let n = 0; n < 40 && f.steps[i] > 0; n++) {
    i = around(f, i).find(next => f.steps[next] >= 0 && f.steps[next] < f.steps[i]);
    const p = middle(f, i);
    if (n && !canWalk(o, p, r)) break;        // 바로 다음 칸으로는 언제나 갑니다
    to = p;
  }
  return to;
}
// 적 e가 나에게 오려면 지금 어느 쪽으로 걸어야 하는지. 자주 바뀌지 않으므로 잠깐씩만 다시 생각합니다.
function wayToMe(e, dt) {
  if (!field || dist(field, player) > CELL) field = flood(player);
  if (!e.goal || (e.think -= dt) <= 0 || dist(e, e.goal) < 10) {
    e.goal = follow(field, e, e.def.radius - 1);
    e.think = random(0.1, 0.16);
  }
  const far = dist(e, e.goal) || 1;
  return [(e.goal.x - e.x) / far, (e.goal.y - e.y) / far];
}

/* ───────── 그리기 ───────── */
function drawHouse() {
  for (const t of tables) {
    ctx.fillStyle = COLOR.shade;
    ctx.beginPath();
    ctx.roundRect(t.x, t.y, t.w, t.h, t.kind === 'dine' && t.w === t.h ? t.w / 2 : 5);
    ctx.fill();
    ctx.save();
    ctx.translate(t.x + t.w / 2, t.y + t.h / 2);
    const long = Math.max(t.w, t.h) / 2, thin = Math.min(t.w, t.h) / 2;
    if (t.h > t.w) ctx.rotate(-TAU / 4);
    ctx.fillStyle = COLOR.white;
    ctx.beginPath();
    if (t.kind === 'desk') {                  // 모니터와 서류
      ctx.rect(-long + 14, -thin + 6, 30, 5);
      ctx.rect(long - 34, -8, 14, 18);
    } else if (t.kind === 'bar') {            // 늘어놓은 잔
      for (let x = -long + 24; x < long - 12; x += 48) { ctx.moveTo(x + 4, 0); ctx.arc(x, 0, 4, 0, TAU); }
    } else if (t.kind === 'bed') ctx.roundRect(long - 28, -thin + 8, 20, thin * 2 - 16, 5);   // 베개
    else if (t.w === t.h) ctx.arc(0, 0, 11, 0, TAU);   // 접시
    else for (const x of [-long / 2, long / 2]) { ctx.moveTo(x + 10, 0); ctx.arc(x, 0, 10, 0, TAU); }
    ctx.fill();
    ctx.restore();
  }
}
function drawInnerWalls() {
  ctx.fillStyle = DAY.ink;
  for (const b of walls) ctx.fillRect(b.x, b.y, b.w, b.h);
}

// 그림: 무기와 플레이어와 적의 실루엣. 게임 화면과 목록의 아이콘이 모두 같은 그림을 씁니다

const shapeOf = d => new Path2D(d);
const disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
const pen = { ink: DAY.ink, paper: DAY.white, hot: COLOR.orange, danger: COLOR.red };   // 지금 쓰는 색. 어두운 목록이나 뒤집힌 싸움터에서는 바꿔 끼웁니다
function withPen(colors, draw) {
  const kept = { ...pen };
  Object.assign(pen, colors);
  draw();
  Object.assign(pen, kept);
}

// 종이를 오려 붙인 것처럼 둘레에 흰 테를 먼저 두르고 안을 칠합니다. 겹쳐 있어도 윤곽이 갈립니다.
function paint(g, shape, fill = pen.ink, edge = 2.6) {
  if (edge) {
    g.lineWidth = edge;
    g.lineJoin = 'round';
    g.strokeStyle = pen.paper;
    g.stroke(shape);
  }
  g.fillStyle = fill;
  g.fill(shape);
}

/* ───────── 무기의 옆모습 ─────────
   160×64 칸에 총구가 오른쪽을 보게 그립니다. body는 실루엣, slit은 바탕색으로 파낸 곳, hot은 포인트 색입니다. */
const SIDE = {
  pistol: {                                   // 각진 슬라이드, 공이치기 없는 뒤, 비스듬한 손잡이와 튀어나온 탄창 밑판
    body: 'M42 10H114L117 13V25H114V32H96V43Q96 47 92 47H68L64.500 58H66V63H32V58H34.500L44 34Q45 31 43 29L39 26V24H42zM44 6.500h7V10h-7zM109 7h4v3h-4z',
    slit: 'M42 24.300H117v1.500H42zM71 35h6q-1 5 .8 8.500H68.300zM80.500 35H92v7q0 1.500-1.500 1.500H81.300q-1.800-4-.8-8.500zM46 12.500h2v9h-2zM50 12.500h2v9h-2zM54 12.500h2v9h-2zM58 12.500h2v9h-2zM78 13h17v3.500H78zM102 29h4v3h-4z',
  },
  revolver: {                                 // 긴 총열, 불룩한 탄창, 젖혀진 공이치기, 둥글게 휜 손잡이
    body: 'M56 12H148V22H140Q138 28 131 28H90V36H86Q86 49 74 49Q65 49 62 41Q56 45 53 54L50 62H26Q27 48 38 36Q44 29 44 23L36 13L40 8L50 14zM134 12L143 7.500H146V12zM65 8.500H83q3 0 3 3V33q0 3-3 3H65q-3 0-3-3V11.500q0-3 3-3z',
    slit: 'M66 13h15v2.500H66zM66 20.500h15v2.500H66zM66 28h15v2.500H66zM60 12h1.800v23H60zM86.200 10h1.800v25h-1.800zM92 21.500h44v1.400H92zM67 39h15q0 6.500-7.500 6.500T67 39zM36 48a2.500 2.500 0 1 0 .1 0z',
  },
  machinegun: {
    body: 'M46 20h56v3h26v3h18v-2h8v9h-8v-2h-18v3h-26v6H94l3 18-13 4q-7-11-7-22h-9l-5 16H51l4-16h-9l-10 2-14 11h-9V25l5-4h28zM64 14h26v3h-4v3H68v-3h-4zM100 16h4v5h-4z',
    slit: 'M104 27.5h4v3h-4zM111 27.5h4v3h-4zM118 27.5h4v3h-4zM52 25h26v2H52z',
  },
  shotgun: {
    body: 'M46 20h108v6H72v3h76v6H72v4H58l-4 3-12-1-22 8-6 8H4V34l30-10zM96 27h32v11H96zM150 17h3v3h-3zM48 40h16q0 9-8 9t-8-9z',
    slit: 'M101 29h2v7h-2zM107 29h2v7h-2zM113 29h2v7h-2zM119 29h2v7h-2zM51.5 41h9q0 5-4.5 5t-4.5-5z',
  },
  sniper: {
    body: 'M36 24h58v2h50v-3h12v9h-12v-3H94v5H74v8H62v-8H54l-4 14H40l3-14h-7l-14 4-4 11H8V29zM52 11h28v-2h11v12H80v-2h-4v5h-5v-5H61v5h-5v-5h-4v2H42V9h10zM104 29h3l-9 26h-4zM107 29h3l9 26h-4z',
    slit: 'M147 24.5h2v6h-2zM151 24.5h2v6h-2zM18 33l14-3-10 6z',
  },
  knife: {
    body: 'M20 25h38v13H20q-6-6.500 0-13zM60 20h62q24 3 32 22H60z',
    slit: 'M27 30h4v3h-4zM38 30h4v3h-4zM49 30h4v3h-4z',
  },
  spear: {
    body: 'M2 30h118v4H2zM118 32l9-9 31 9-31 9z',
    slit: 'M127 31h20v2h-20z',
    hot: 'M108 27h7v10h-7z',
  },
  bow: {
    body: 'M62 1Q112 32 62 63l-3-3Q92 32 59 4zM60 4h1.800v56H60zM34 30.500h82V24l18 8-18 8v-6.500H34zM28 25h13l5 7-5 7H28l4-7z',
  },
  shuriken: {
    body: 'M80 2l7 19q3 4 7 5l19 6-19 6q-4 1-7 5l-7 19-7-19q-3-4-7-5l-19-6 19-6q4-1 7-5z',
    slit: 'M80 27a5 5 0 1 0 .1 0z',
  },
  bat: {
    body: 'M8 26h5v3h45Q100 21 142 22q12 1 12 10t-12 10Q100 43 58 35H13v3H8z',
    slit: 'M20 29h2.500v6H20zM28 29h2.500v6h-2.500zM36 29h2.500v6h-2.500z',
  },
  katana: {                                   // 길게 휜 날, 둥근 코등이, 끈을 감은 손잡이
    body: 'M5 38Q22 36 38 32.500V39.500Q22 43 6 45zM38 26h4.500v20H38zM42.500 32Q100 29 146 13L158 8Q154 17 146 21.500Q100 38.500 42.500 39z',
    slit: 'M9 41l3.500-2.500 3.500 1.500-3.500 2.500zM18 39.500l3.500-2.500 3.500 1.500-3.500 2.500zM27 37.500l3.500-2.500 3.500 1.500-3.500 2.500zM47 35.500Q100 32.500 147 17Q100 34.800 47 36.900z',
  },
  chair: {
    body: 'M52 2h7v32h46v7h-4v21h-7V41H59v21h-7zM59 6h5v22h-5zM69 6h5v28h-5zM79 6h5v28h-5zM89 6h5v28h-5zM59 4h40v6H59zM94 4h6v30h-6z',
  },
};
for (const s of Object.values(SIDE)) for (const part of ['body', 'slit', 'hot']) if (s[part]) s[part] = shapeOf(s[part]);

// 옆모습. (0, 0)이 그림의 가운데입니다.
function gunSide(g, id, edge = 0) {
  const s = SIDE[id];
  g.save();
  g.translate(-80, -32);
  paint(g, s.body, pen.ink, edge);
  if (s.slit) paint(g, s.slit, pen.paper, 0);
  if (s.hot) paint(g, s.hot, pen.hot, 0);
  g.restore();
}

/* ───────── 위에서 본 비상구 사람 ─────────
   비상구 표지의 달리는 사람을 위에서 본 모습입니다. 둥근 머리, 굵고 끝이 둥근 팔다리가 전부입니다.
   반지름 20인 칸에 그리고, 앞은 +x입니다. 그 원이 곧 맞는 범위입니다.
   모두 현실의 사람이라, 누구인지는 손에 든 것으로 구별합니다. 저격만 챙 있는 모자를 썼습니다. */
const HEAD = disc(2, 0, 7.5);
const CAP = shapeOf('M4-7.400Q16-6 16 0 16 6 4 7.400z');   // 모자의 챙
const STAR = shapeOf('M0-11Q1.500-3 3-3 3-1.500 11 0 3 1.500 3 3 1.500 3 0 11-1.500 3-3 3-3 1.500-11 0-3-1.500-3-3-1.500-3z');

/* 손에 든 모습: 목록과 같은 옆모습을 눕혀서 작게 쥡니다. 위에서 봐도 무엇인지 알아볼 수 있습니다.
   k 크기, x·y 옆모습에서 손이 쥐는 자리, turn 눕힌 각도 */
const HELD = {
  knife: { k: 0.2, x: 40, y: 31 }, spear: { k: 0.42, x: 52, y: 32 }, bat: { k: 0.25, x: 26, y: 32 }, katana: { k: 0.36, x: 26, y: 38 }, chair: { k: 0.42, x: 76, y: 4, turn: -TAU / 4 },
  bow: { k: 0.42, x: 74, y: 32 },
  pistol: { k: 0.27, x: 52, y: 24 }, revolver: { k: 0.29, x: 46, y: 26 }, machinegun: { k: 0.25, x: 66, y: 25 }, shotgun: { k: 0.25, x: 62, y: 23 }, sniper: { k: 0.3, x: 62, y: 28 },
};
function inHand(g, id, count = 1) {           // (0, 0)이 손입니다
  if (id === 'shuriken') {                    // 남은 만큼 앞으로 나란히 겹쳐 쥡니다
    const n = Math.min(count, 5);
    for (let i = 0; i < n; i++) {
      g.save();
      g.translate(4 + i * 8.5, 0);
      g.scale(0.9, 0.9);
      paint(g, STAR, pen.ink, 3.6);
      g.restore();
    }
    return;
  }
  const h = HELD[id];
  g.save();
  g.rotate(h.turn ?? 0);
  g.scale(h.k, h.k);
  g.translate(80 - h.x, 32 - h.y);
  if ((id === 'bat' || id === 'katana') && !count) { g.beginPath(); g.moveTo(-80, -32); g.lineTo(-8, -32); g.lineTo(2, -4); g.lineTo(-6, 2); g.lineTo(4, 32); g.lineTo(-80, 32); g.clip(); }   // 부러져 손잡이 쪽만 남음
  gunSide(g, id, 2.4 / h.k);
  g.restore();
}

/* s: angle 바라보는 각도, way 걷는 방향, step 걸음의 위상, gait 걷는 정도(0 서 있음 ~ 1 달림)
      wind 공격 준비(0~1), jolt 총이 뒤로 밀린 거리
      turn 무기를 옆으로 돌린 각도, thrust 앞으로 내민 거리, hands 맨손을 앞으로 뻗은 정도(0~1), toss 방금 던진 팔을 뻗은 정도, count 겹쳐 쥔 개수
   서 있을 때는 그림도 가만히 있습니다. 아무것도 주지 않으면 표지판처럼 달리는 자세로 멈춰 있습니다. */
const POSE = { angle: 0, way: 0, step: TAU / 4, gait: 1, wind: 0, jolt: 0, turn: 0, thrust: 0, hands: 0, toss: 0, count: 1 };
const pulled = s => s.wind * 5 + s.jolt;      // 쏘기 전에는 총을 뒤로 당겼다가, 쏘는 순간 튕겨 나갑니다

function person(g, s, { fill = pen.ink, hat, tool }) {
  const swing = Math.sin(s.step) * s.gait, back = pulled(s), limbs = new Path2D();
  const line = (...points) => points.forEach(([x, y], i) => i ? limbs.lineTo(x, y) : limbs.moveTo(x, y));
  const arm = (side, w) => line([0, side * 10], [w * 8, side * 15], [w * 17 + (1 - Math.abs(w)) * 4, side * (15 - 4 * Math.abs(w))]);
  g.rotate(s.angle);

  const turn = s.way - s.angle, cos = Math.cos(turn), sin = Math.sin(turn);   // 다리는 겨누는 쪽이 아니라 걷는 쪽으로 뻗습니다
  for (const side of [-1, 1]) line([0, side * 5], [side * swing * 19 * cos - side * 5 * sin * s.gait, side * swing * 19 * sin + side * mix(5, 5 * cos, s.gait)]);
  const reach = 15 - back + s.thrust, hand = [Math.cos(s.turn) * reach, Math.sin(s.turn) * reach];
  const free = (side, w) => arm(side, mix(mix(w, side < 0 ? -1 : 0.4, s.wind), 1, s.hands));   // 때리기 전에는 한 손을 앞에 세우고, 때릴 주먹을 뒤로 당깁니다
  free(1, -swing);
  if (tool) line([0, -10], [Math.max(6, hand[0] * 0.55), hand[1] * 0.55 - 10], hand);
  else free(-1, mix(swing, 1, s.toss));

  const shoulders = new Path2D('M0-9V9');
  g.lineCap = g.lineJoin = 'round';
  for (const [edge, color] of [[2.6, pen.paper], [0, fill]]) {   // 테를 먼저 모두 두르고 안을 칠해, 몸이 한 덩이로 이어집니다
    g.strokeStyle = color;
    g.lineWidth = 6 + edge;
    g.stroke(limbs);
    g.lineWidth = 10 + edge;
    g.stroke(shoulders);
  }
  if (tool) { g.save(); g.translate(...hand); g.rotate(s.turn); inHand(g, tool, s.count); g.restore(); }
  if (hat) { paint(g, HEAD, fill, 3.6); paint(g, hat, fill); }
  paint(g, HEAD, fill, hat ? 0 : 3.6);        // 표지판처럼 머리가 몸에서 떨어져 보입니다
}

const FOE_TOOLS = { stabber: 'knife', batter: 'bat', gunner: 'pistol', scatter: 'shotgun', sniper: 'sniper' };   // 적이 손에 든 것. 주먹은 맨손입니다
const FOE_ART = {
  dummy(g) {                                  // 무기 연구실의 표적
    paint(g, disc(0, 0, 20));
    paint(g, disc(0, 0, 11), pen.paper, 0);
    paint(g, disc(0, 0, 5), pen.ink, 0);
  },
};

function foeArt(g, type, s) {
  g.save();
  if (FOE_ART[type]) FOE_ART[type](g); else person(g, { ...POSE, ...s }, { tool: FOE_TOOLS[type], hat: type === 'sniper' && CAP });
  g.restore();
}

// 플레이어: 온몸이 주황색이라, 먹색 적들 사이에서 바로 찾을 수 있습니다.
function heroArt(g, id, s) {
  g.save();
  person(g, { ...POSE, ...s }, { fill: pen.hot, tool: id });
  g.restore();
}

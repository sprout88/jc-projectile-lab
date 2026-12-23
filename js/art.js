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
  pistol: {
    body: 'M46 15h62l6 4v10h-14v6H84l-2 8q-1 4-6 4H64l-5 14H38l7-24-5-6v-9zM52 11h6v4h-6zM103 11h5v4h-5zM114 20h6v6h-6z',
    slit: 'M66 36h14l-2 6q-.6 1.6-3 1.6H64zM52 18h2.4v8H52zM57 18h2.4v8H57zM62 18h2.4v8H62z',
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
  tesla: {
    body: 'M38 21h44v-7h6v7h5v-9h6v9h5v-7h6v7h6v2h12l12-13h16v5h-13L128 28.5 143 42h13v5h-16l-12-13h-12v2h-6v7h-6v-7h-5v9h-6v-9h-5v7h-6v-7H66l-4 18H51l3-18H38l-10 3-10 8h-8V24z',
    slit: 'M46 25.5h28v2H46z',
    hot: 'M147 17l6 7h-4l5 7h-4l3 8-9-10h4l-4-6h4z',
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
   저마다 머리의 특징이 하나씩 있습니다: 돌격은 뿔, 저격은 뾰족한 두건, 총잡이와 플레이어는 맨머리. */
const HEAD = disc(2, 0, 7.5);
const HATS = {
  rusher: shapeOf('M1-6Q5-12 14-10 9-7 8-2zM1 6Q5 12 14 10 9 7 8 2z'),
  sniper: shapeOf('M4-7.5Q-5-8-17 0-5 8 4 7.5z'),
};
const bar = (long, half) => shapeOf(`M12 ${-half}H${long}V${half}H12z`);
const RIFLE = bar(34, 3.5), LONG_GUN = bar(48, 2.5);
const TOP = {                                 // 무기마다 길이와 굵기가 다릅니다
  pistol: bar(31, 3), machinegun: bar(38, 4), shotgun: bar(36, 5.5), sniper: bar(50, 2.5),
  tesla: shapeOf('M12-3H28V-8H38V-4H32V4H38V8H28V3H12z'),
};

/* s: angle 바라보는 각도, way 걷는 방향, step 걸음의 위상, gait 걷는 정도(0 서 있음 ~ 1 달림)
      wind 공격 준비(0~1), jolt 총이 뒤로 밀린 거리
   서 있을 때는 그림도 가만히 있습니다. 아무것도 주지 않으면 표지판처럼 달리는 자세로 멈춰 있습니다. */
const POSE = { angle: 0, way: 0, step: TAU / 4, gait: 1, wind: 0, jolt: 0 };
const pulled = s => s.wind * 5 + s.jolt;      // 쏘기 전에는 총을 뒤로 당겼다가, 쏘는 순간 튕겨 나갑니다

function person(g, s, { fill = pen.ink, hat, gun }) {
  const swing = Math.sin(s.step) * s.gait, back = pulled(s), limbs = new Path2D();
  const line = (...points) => points.forEach(([x, y], i) => i ? limbs.lineTo(x, y) : limbs.moveTo(x, y));
  const arm = (side, w) => line([0, side * 10], [w * 8, side * 15], [w * 17 + (1 - Math.abs(w)) * 4, side * (15 - 4 * Math.abs(w))]);
  g.rotate(s.angle);

  const turn = s.way - s.angle, cos = Math.cos(turn), sin = Math.sin(turn);   // 다리는 겨누는 쪽이 아니라 걷는 쪽으로 뻗습니다
  for (const side of [-1, 1]) line([0, side * 5], [side * swing * 19 * cos - side * 5 * sin * s.gait, side * swing * 19 * sin + side * mix(5, 5 * cos, s.gait)]);
  arm(1, mix(-swing, -1, s.wind));            // 덮치기 전에는 주먹을 뒤로 당깁니다
  if (gun) line([0, -10], [9, -12], [17 - back, -2]);
  else arm(-1, mix(swing, -1, s.wind));

  const shoulders = new Path2D('M0-9V9');
  g.lineCap = g.lineJoin = 'round';
  for (const [edge, color] of [[2.6, pen.paper], [0, fill]]) {   // 테를 먼저 모두 두르고 안을 칠해, 몸이 한 덩이로 이어집니다
    g.strokeStyle = color;
    g.lineWidth = 6 + edge;
    g.stroke(limbs);
    g.lineWidth = 10 + edge;
    g.stroke(shoulders);
  }
  if (gun) { g.save(); g.translate(-back, 0); paint(g, gun); g.restore(); }
  if (hat) { paint(g, HEAD, fill, 3.6); paint(g, hat, fill); }
  paint(g, HEAD, fill, hat ? 0 : 3.6);        // 표지판처럼 머리가 몸에서 떨어져 보입니다
}

const FOE_ART = {
  gunner(g, s) {
    person(g, s, { gun: RIFLE });
    glint(g, 34 - pulled(s), s.wind);
  },
  rusher: (g, s) => person(g, s, { hat: HATS.rusher }),
  sniper: (g, s) => person(g, s, { hat: HATS.sniper, gun: LONG_GUN }),
  dummy(g) {                                  // 무기 연구실의 표적
    paint(g, disc(0, 0, 20));
    paint(g, disc(0, 0, 11), pen.paper, 0);
    paint(g, disc(0, 0, 5), pen.ink, 0);
  },
};

// 곧 쏜다는 표시: 총구에 붉은 점이 맺힙니다.
function glint(g, x, wind) {
  if (wind <= 0.02) return;
  paint(g, disc(x, 0, 1.5 + wind * 4), pen.danger, 1.5);
}

function foeArt(g, type, s) {
  g.save();
  FOE_ART[type](g, { ...POSE, ...s });
  g.restore();
}

// 플레이어: 온몸이 주황색이라, 먹색 적들 사이에서 바로 찾을 수 있습니다.
function heroArt(g, id, s) {
  g.save();
  person(g, { ...POSE, ...s }, { fill: pen.hot, gun: TOP[id] });
  g.restore();
}

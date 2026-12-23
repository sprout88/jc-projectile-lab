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

/* ───────── 위에서 본 모습 ─────────
   아래 그림들은 모두 반지름 20인 칸에 그리고, 앞은 +x입니다. 그 원이 곧 맞는 범위입니다.
   몸은 도형 하나, 총은 막대 하나입니다. 누구인지는 몸의 모양과 총의 길이로만 구별합니다. */
const BODY_ART = disc(0, 0, 20);
const DART = shapeOf('M23 0L-15 19-8 0-15-19z');
const KITE = shapeOf('M20 0L0 17-20 0 0-17z');
const bar = (long, half) => shapeOf(`M18 ${-half}H${long}V${half}H18z`);
const RIFLE = bar(34, 4), LONG_GUN = bar(48, 2.5);
const TOP = {                                 // 무기마다 길이와 굵기가 다릅니다
  pistol: bar(31, 3.5), machinegun: bar(38, 4.5), shotgun: bar(36, 6.5), sniper: bar(50, 2.5),
  tesla: shapeOf('M18-3H28V-8H38V-4H32V4H38V8H28V3H18z'),
};

/* s: angle 바라보는 각도, wind 공격 준비(0~1), jolt 총이 뒤로 밀린 거리
   가만히 있을 때는 그림도 가만히 있습니다. 쏘기 전에는 총을 뒤로 당겼다가, 쏘는 순간 튕겨 나갑니다. */
const pulled = s => s.wind * 5 + s.jolt;
function armed(g, s, body, gun) {
  g.rotate(s.angle);
  g.save(); g.translate(-pulled(s), 0); paint(g, gun); g.restore();
  paint(g, body);
}
const FOE_ART = {
  gunner(g, s) {
    armed(g, s, BODY_ART, RIFLE);
    glint(g, 34 - pulled(s), s.wind);
  },
  rusher(g, s) {                              // 총이 없습니다. 덮치기 전에 몸을 뒤로 움츠립니다
    g.rotate(s.angle);
    g.translate(s.jolt - s.wind * 7, 0);
    paint(g, DART);
  },
  sniper: (g, s) => armed(g, s, KITE, LONG_GUN),
  dummy(g) {                                  // 무기 연구실의 표적
    paint(g, BODY_ART);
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
  FOE_ART[type](g, { angle: 0, wind: 0, jolt: 0, ...s });
  g.restore();
}

// 플레이어: 주황색 원 하나와 손에 든 총. 먹색 적들 사이에서 바로 찾을 수 있습니다.
function heroArt(g, id, { angle = 0, back = 0 } = {}) {
  g.save();
  g.rotate(angle);
  if (id) { g.save(); g.translate(-back, 0); paint(g, TOP[id]); g.restore(); }
  paint(g, BODY_ART, pen.hot);
  g.restore();
}

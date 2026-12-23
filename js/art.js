// 그림: 무기와 플레이어와 적의 실루엣. 게임 화면, 목록의 아이콘, 타이틀의 선화가 모두 같은 그림을 씁니다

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
  rocket: {
    body: 'M20 21h98v-3h8v21h-8v-3H98v11h-9V36H72l-3 17H59l3-17H50v5H30v-5H20L6 43V14zM64 9h16v12H64z',
    slit: 'M68 12h8v5h-8zM30 25h22v2H30z',
    hot: 'M128 19h9q14 4 16 9.5-2 5.5-16 9.5h-9z',
  },
  seeker: {
    body: 'M44 10h66v37H70l-3 11H56l2-11H44v-8H28v3H10V22h18v3h16zM50 2h2.4v8H50zM44.5 0h13v3h-13z',
    slit: 'M52 18.5h52v2H52zM52 27.5h52v2H52zM52 36.5h52v2H52z',
    hot: 'M112 13l12 4.5-12 4.5zM112 24l12 4.5-12 4.5zM112 35l12 4.5-12 4.5z',
  },
  bouncer: {
    body: 'M38 24Q64 6 90 22h6v-6h5v6h5v-4h5v4h5v-2h5v16h-5v-2h-5v4h-5v-4h-5v6h-5v-6h-6q-10 7-22 9l-6 17H52l5-17q-11-1-19-7L22 45V13z',
    slit: 'M52 27q12-9 26-3l-2 2.5q-12-5-22 3z',
    hot: 'M121 28a10 10 0 1 0 20 0 10 10 0 1 0-20 0z',
  },
  flamer: {
    body: 'M40 13h78l20-3v18l-20-3H98v10h-9V25H70l-3 13H57l2-13H40zM16 31h48a10 10 0 0 1 0 20H16a10 10 0 0 1 0-20zM36 13h6v18h-6z',
    slit: 'M16 36h44v2.6H16zM46 17.5h60v2H46z',
    hot: 'M141 19q5-9 15-10-4 5-1 8 4 3-2 7-7 3-12-5z',
  },
  disc: {
    body: 'M80 4l5 5 7-4 3 6 8-1 1 7 8 2-1 7 7 4-4 6 5 6-6 4 2 8-7 1-1 8-7-1-4 7-6-3-6 5-5-5-7 4-3-6-8 1-1-7-8-2 1-7-7-4 4-6-5-6 6-4-2-8 7-1 1-8 7 1 4-7 6 3z',
    slit: 'M80 22a11 11 0 1 0 .1 0zM62 33a18 18 0 0 1 12-17l1 3a15 15 0 0 0-10 14zM98 33a18 18 0 0 1-12 17l-1-3a15 15 0 0 0 10-14z',
    hot: 'M80 28a5 5 0 1 0 .1 0z',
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

/* ───────── 손에 쥔 모습 ─────────
   위에서 본 총입니다. 몸의 반지름이 20인 칸에 그리고, 앞은 +x입니다. tip은 총구까지의 거리입니다. */
const TOP = {
  pistol: { tip: 30, body: 'M10-3.5h18v7H10z' },
  machinegun: { tip: 36, body: 'M6-4h24v2h6v4h-6v2H22v8h-6V4H6z' },
  shotgun: { tip: 38, body: 'M6-5.5h31v4.8H28v1.4h9v4.8H28V7H18V5.5H6z' },
  sniper: { tip: 50, body: 'M4-2.5h7v-3h10v3h23v-1.5h6v8h-6V2.5H21v3H11v-3H4z' },
  rocket: { tip: 40, body: 'M-4-8h38v16H-4z', hot: 'M35-6q8 2 9 6-1 4-9 6z' },
  seeker: { tip: 32, body: 'M6-11h22v22H6z', hot: 'M28-9l7 2.5-7 2.5zM28-2.5l7 2.5-7 2.5zM28 4l7 2.5-7 2.5z' },
  bouncer: { tip: 36, body: 'M6-5h12v-2h3v2h3v10h-3v2h-3V5H6z', hot: 'M24 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0z' },
  flamer: { tip: 36, body: 'M4-4h22l8-3V7l-8-3H4z' },
  disc: { tip: 26, body: '' },
  tesla: { tip: 36, body: 'M6-4h12v-3h3v3h3v-2l6-4h7v3h-5l-5 4v6l5 4h5v3h-7l-6-4V4h-3v3h-3V4H6z' },
};
for (const s of Object.values(TOP)) for (const part of ['body', 'hot']) if (s[part]) s[part] = shapeOf(s[part]);
const SAW = shapeOf(Array.from({ length: 20 }, (_, i) => {   // 원반의 톱니
  const a = i * TAU / 20, r = i % 2 ? 10 : 13;
  return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
}).join('') + 'z');

function saw(g, spin, fill = pen.ink) {
  g.save();
  g.rotate(spin);
  paint(g, SAW, fill);
  paint(g, disc(0, 0, 5.5), pen.hot, 0);
  paint(g, disc(0, 0, 2), pen.paper, 0);
  g.restore();
}

function gunTop(g, id, { out = 1, back = 0, ready = true, spin = 0 } = {}) {   // out은 꺼내 든 정도, back은 뒤로 밀린 거리
  const s = TOP[id];
  g.save();
  g.translate(8 - back, 0);
  g.scale(out, out);
  g.translate(-8, 0);
  if (id === 'disc') {
    if (ready) { g.translate(22, 0); saw(g, spin); }
  } else {
    paint(g, s.body);
    if (s.hot && ready) paint(g, s.hot, pen.hot, 1.5);
  }
  g.restore();
}

/* ───────── 사람 ─────────
   아래 그림들은 모두 반지름 20인 칸에 그립니다. 몸통이 그 원을 거의 채우고, 그 원이 곧 맞는 범위입니다. */
const PART = {
  shoulders: shapeOf('M-3-20C7-20 12-11 12 0S7 20-3 20-17 11-17 0-13-20-3-20z'),
  arms: shapeOf('M-2-18L18-6.5 17-1-8-9zM-2 18L18 6.5 17 1-8 9z'),
  head: disc(-2, 0, 9.5),
  visor: shapeOf('M3.5-6.5Q8.5 0 3.5 6.5L.8 5Q4.3 0 .8-5z'),
  rifle: shapeOf('M8-3h20v-1.5h5v9h-5V3H8z'),
  horns: shapeOf('M9 0L5-8l7-9-13 2-13-5-1 11-5 9 5 9 1 11 13-5 13 2-7-9z'),
  wing: shapeOf('M22 0L4-9-13-21-10-7-15 0l5 7-3 14L4 9z'),
  stub: shapeOf('M12-2.5h15v5H12z'),
  plate: shapeOf('M-8-20H8L20-8V8L8 20H-8L-20 8V-8z'),
  bolts: shapeOf('M-14-3h3v6h-3zM11-3h3v6h-3zM-3-14h6v3h-6zM-3 11h6v3h-6z'),
  cannon: shapeOf('M4-5h20v-2h7V7h-7V5H4z'),
  tripod: shapeOf('M0-6L15-20l6 6L8 0l13 14-6 6L0 6l-15 14-6-6L-8 0l-13-14 6-6z'),
  pod: shapeOf('M-11-11.5H12v23H-11z'),
  podSlits: shapeOf('M-7-7.5H9v2.4H-7zM-7 5H9v2.4H-7z'),
  cap: shapeOf('M-24-6h8V6h-8z'),
  cloak: shapeOf('M16 0L4-12-19-19-11-6-14 0l3 6-8 13L4 12z'),
  longGun: shapeOf('M4-2.2h9v-3h9v3h24v-1.8h7v8h-7V2.2H22v3h-9v-3H4z'),
  hull: shapeOf('M-17-11h27l8 6V5l-8 6h-27z'),
  barrels: shapeOf('M4-2.6h23v5.2H4zM4-7.5h15v3H4zM4 4.5h15v3H4z'),
  star: shapeOf(Array.from({ length: 10 }, (_, i) => {
    const a = i * TAU / 10, r = i % 2 ? 2.3 : 5.6;
    return `${i ? 'L' : 'M'}${(Math.cos(a) * r - 3).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  }).join('') + 'z'),
};

// 조준과 발사: 쏘기 전에는 총을 뒤로 당겼다가(wind), 쏘는 순간 튕겨 나갑니다(jolt).
const pulled = s => s.wind * 5 + s.jolt;

/* s: angle 바라보는 각도, wind 공격 준비(0~1), jolt 총이 뒤로 밀린 거리, step 걸음의 위상, t 시간, guard 방패 너비(라디안) */
const FOE_ART = {
  gunner(g, s) {
    g.rotate(s.angle);
    paint(g, PART.shoulders);
    paint(g, PART.arms);
    g.save(); g.translate(-pulled(s), 0); paint(g, PART.rifle); g.restore();
    paint(g, PART.head);
    paint(g, PART.visor, pen.paper, 0);
    glint(g, 34 - pulled(s), s.wind);
  },
  rusher(g, s) {
    g.rotate(s.angle);
    const swing = Math.sin(s.step) * 4 * (1 - s.wind), cock = s.wind * 9 - s.jolt;
    paint(g, PART.horns);
    paint(g, disc(-4, 0, 8));
    paint(g, disc(14 + swing - cock, -12.5, 6.5));
    paint(g, disc(14 - swing - cock, 12.5, 6.5));
    paint(g, PART.visor, s.wind > 0.05 ? pen.danger : pen.paper, 0);
  },
  flanker(g, s) {
    g.rotate(s.angle);
    g.save(); g.translate(-pulled(s), 0); paint(g, PART.stub); g.restore();
    g.save(); g.scale(1, 1 + Math.sin(s.step) * 0.05); paint(g, PART.wing); g.restore();
    paint(g, disc(-1, 0, 6.5));
    g.save(); g.scale(0.75, 0.75); paint(g, PART.visor, pen.paper, 0); g.restore();
    glint(g, 28 - pulled(s), s.wind);
  },
  sentry(g, s) {
    paint(g, PART.plate);
    paint(g, PART.bolts, pen.paper, 0);
    g.rotate(s.angle);
    g.save(); g.translate(-pulled(s), 0); paint(g, PART.cannon); g.restore();
    paint(g, disc(0, 0, 10));
    paint(g, disc(0, 0, 3.5), pen.paper, 0);
    glint(g, 32 - pulled(s), s.wind);
  },
  homer(g, s) {
    paint(g, PART.tripod);
    g.rotate(s.angle);
    g.translate(-pulled(s) * 0.6, 0);
    const out = 13 + s.wind * 5;              // 쏘기 직전에 미사일 머리가 밀려 나옵니다
    for (const y of [-6.3, 6.3]) paint(g, shapeOf(`M${out - 6} ${y - 4}h6l7 4-7 4h-6z`), pen.danger, 1.5);
    paint(g, PART.pod);
    paint(g, PART.podSlits, pen.paper, 0);
  },
  shield(g, s) {
    g.rotate(s.angle);
    paint(g, PART.shoulders);
    paint(g, PART.arms);
    paint(g, PART.head);
    paint(g, PART.visor, s.wind > 0.05 ? pen.danger : pen.paper, 0);
    if (!s.guard) return;
    g.save();
    g.translate(-s.wind * 6 - s.jolt, 0);     // 방패를 당겼다가 내지릅니다
    g.beginPath();
    g.arc(0, 0, 25, -s.guard / 2, s.guard / 2);
    for (const [width, fill, dash] of [[10.5, pen.paper, []], [7.5, pen.ink, []], [1.8, pen.paper, [3, 7]]]) {
      g.setLineDash(dash);
      g.lineWidth = width;
      g.strokeStyle = fill;
      g.stroke();
    }
    g.restore();
  },
  bomber(g, s) {
    g.rotate(s.angle);
    paint(g, PART.cap);
    paint(g, disc(0, 0, 19));
    const beat = s.wind > 0 ? 0.5 + 0.5 * Math.sin(s.wind * s.wind * 60) : 0.5 + 0.5 * Math.sin(s.t * 5);   // 터질 때가 가까울수록 빨리 깜빡입니다
    g.lineWidth = 2;
    g.strokeStyle = pen.paper;
    g.stroke(disc(0, 0, 13));
    paint(g, disc(0, 0, 5 + beat * 2 + s.wind * 6), pen.danger, 0);
  },
  splitter(g, s) {
    g.rotate(s.angle * 0.5 + s.t * 0.4);
    const lobes = [0, 1, 2].map(i => {        // 세 덩이가 젤리처럼 따로 출렁입니다
      const a = i * TAU / 3, far = 9 + Math.sin(s.t * 4 + i * 2) * 1.2;
      return [Math.cos(a) * far, Math.sin(a) * far, 11 + Math.sin(s.t * 4 + i * 2 + 1) * 0.8, a];
    });
    for (const [x, y, r] of lobes) paint(g, disc(x, y, r), pen.ink, 5);
    for (const [x, y, r] of lobes) paint(g, disc(x, y, r), pen.ink, 0);
    paint(g, disc(0, 0, 9), pen.ink, 0);
    for (const [x, y] of lobes) {
      paint(g, disc(x, y, 4), pen.paper, 0);
      paint(g, disc(x, y, 1.8), s.wind > 0.05 ? pen.danger : pen.ink, 0);
    }
  },
  mini(g, s) {
    g.rotate(s.angle);
    paint(g, disc(0, 0, 19), pen.ink, 5);
    paint(g, disc(5, 0, 8.5), pen.paper, 0);
    paint(g, disc(7, 0, 4), s.wind > 0.05 ? pen.danger : pen.ink, 0);
  },
  sniper(g, s) {
    g.rotate(s.angle);
    paint(g, PART.cloak);
    g.save(); g.translate(-pulled(s), 0); paint(g, PART.longGun); g.restore();
    paint(g, disc(-1, 0, 7.5));
    g.save(); g.translate(0.5, 0); g.scale(0.8, 0.8); paint(g, PART.visor, pen.paper, 0); g.restore();
  },
  boss(g, s) {
    g.rotate(s.angle);
    for (const y of [-14.5, 14.5]) {      // 무한궤도: 흰 마디가 걸음에 맞춰 흐릅니다
      paint(g, shapeOf(`M-17 ${y - 5}h31q4 5 0 10h-31q-4-5 0-10z`), pen.ink, 1.4);
      g.strokeStyle = pen.paper;
      g.lineWidth = 1;
      g.beginPath();
      for (let x = -15 + (s.step * 1.5 % 4 + 4) % 4; x < 14; x += 4) { g.moveTo(x, y - 3); g.lineTo(x, y + 3); }
      g.stroke();
    }
    paint(g, PART.hull, pen.ink, 1.4);
    g.save(); g.translate(-pulled(s) * 0.7, 0); paint(g, PART.barrels, pen.ink, 1.4); g.restore();
    paint(g, disc(-3, 0, 9.5), pen.ink, 1.4);
    paint(g, PART.star, s.wind > 0.05 ? pen.danger : pen.paper, 0);
    glint(g, 28 - pulled(s), s.wind * 0.7);
  },
  dummy(g, s) {                               // 무기 연구실의 표적
    g.rotate(Math.sin(s.t * 1.5) * 0.06);
    paint(g, disc(0, 0, 20));
    for (const [r, width] of [[14.5, 2.4], [8.5, 2.4]]) {
      g.lineWidth = width;
      g.strokeStyle = pen.paper;
      g.stroke(disc(0, 0, r));
    }
    paint(g, disc(0, 0, 3), pen.paper, 0);
  },
};

// 곧 쏜다는 표시: 총구에 붉은 점이 맺힙니다.
function glint(g, x, wind) {
  if (wind <= 0.02) return;
  paint(g, disc(x, 0, 1.5 + wind * 4), pen.danger, 1.5);
}

const STILL = { angle: 0, wind: 0, jolt: 0, step: 0, t: 0, guard: 0 };
function foeArt(g, type, s = {}) {
  g.save();
  FOE_ART[type](g, { ...STILL, ...s });
  g.restore();
}

// 플레이어: 먹색 적들 사이에서 바로 찾을 수 있게 머리가 희고, 주황색 띠를 둘렀습니다.
function heroArt(g, id, s = {}) {
  g.save();
  g.rotate(s.angle ?? 0);
  if (id === 'flamer') for (const y of [-7, 7]) paint(g, disc(-15, y, 7));   // 등에 멘 연료통
  paint(g, PART.shoulders);
  paint(g, PART.arms);
  if (id) gunTop(g, id, s);
  paint(g, PART.head, pen.paper, 0);
  g.lineWidth = 3.2;
  g.strokeStyle = pen.ink;
  g.stroke(PART.head);
  paint(g, PART.visor, pen.hot, 0);
  g.restore();
}

// 시체: 쓰러진 적은 맞은 쪽으로 밀려나 바닥에 널브러진 채 남습니다. 무엇에 맞았는지에 따라 자세와 흔적이 다릅니다

/* 누운 몸을 위에서 본 그림입니다. 몸통은 (-10, 0)에서 (8, 0)까지, 머리는 +x 쪽이고, 맞은 방향으로 넘어갑니다.
     arms, legs   왼쪽과 오른쪽 팔다리의 [팔꿈치, 손], [무릎, 발]
     head         머리의 자리        slide  밀려나는 거리        spin  밀려나며 도는 각도
     holes        뚫린 자리들        stuck  몸에 박힌 무기의 자리와 각도 (무기가 거기서 멈췄을 때만) */
const FALLS = {
  knife: {                                    // 가슴의 칼을 움켜쥠
    arms: [[[6, -17], [-3, -7]], [[14, 15], [22, 20]]], legs: [[[-20, -10], [-29, -5]], [[-22, 5], [-32, 9]]],
    head: [18, 2], slide: 26, spin: 0.2, stuck: { x: 2, y: 0, angle: 2.5 },
  },
  spear: {                                    // 창이 박힌 채 곧게 뻗음
    arms: [[[-1, -13], [-11, -15]], [[-1, 13], [-11, 15]]], legs: [[[-21, -5], [-33, -5]], [[-21, 5], [-33, 6]]],
    head: [19, 0], slide: 70, spin: 0, holes: [[1, 0, 3.4]], stuck: { x: 6, y: 0, angle: 0.3 },
  },
  bow: {                                      // 화살이 꽂힌 채 옆으로 무너짐
    arms: [[[14, -13], [25, -14]], [[8, 14], [17, 11]]], legs: [[[-19, -11], [-22, -22]], [[-20, -2], [-26, -13]]],
    head: [18, -3], slide: 36, spin: -0.3, stuck: { x: 1, y: 0, angle: 0.25 },
  },
  shuriken: {                                 // 두 손으로 목을 감쌈
    arms: [[[13, -15], [17, -6]], [[13, 15], [18, 7]]], legs: [[[-18, -10], [-27, -14]], [[-19, 8], [-24, 18]]],
    head: [19, 0], slide: 16, spin: 0.4, stuck: { x: 4, y: 3, angle: 0.5 },
  },
  bat: {                                      // 고개가 꺾이고 몸이 돌아감
    arms: [[[1, -17], [-9, -22]], [[15, 11], [12, 22]]], legs: [[[-16, -13], [-7, -21]], [[-21, 3], [-27, 14]]],
    head: [14, -9], slide: 80, spin: 2.2, stuck: { x: -6, y: 30, angle: 0.6 },
  },
  katana: {                                   // 비스듬히 베여 무릎부터 무너짐
    arms: [[[10, -16], [3, -24]], [[14, 13], [24, 9]]], legs: [[[-15, -14], [-25, -8]], [[-16, 13], [-27, 11]]],
    head: [17, 5], slide: 22, spin: 0.6, holes: [[-7, -5, 1.2], [-4, -3, 1.5], [-1, -0.500, 1.7], [2, 2, 1.7], [5, 4.500, 1.4]],
  },
  pistol: {                                   // 그 자리에서 뒤로 넘어감
    arms: [[[11, -17], [19, -23]], [[3, 17], [-5, 23]]], legs: [[[-21, -8], [-31, -11]], [[-18, 9], [-28, 4]]],
    head: [18, 0], slide: 30, spin: 0.15, holes: [[3, 1, 2.2]],
  },
  revolver: {                                 // 배를 움켜쥐고 쓰러짐
    arms: [[[5, -17], [-5, -6]], [[13, 16], [24, 18]]], legs: [[[-19, -11], [-24, -21]], [[-22, 5], [-33, 8]]],
    head: [18, -3], slide: 30, spin: 0.35, holes: [[-2, -1, 2.2]],
  },
  machinegun: {                               // 벌집이 되어 비틀림
    arms: [[[14, -14], [8, -24]], [[-2, 16], [-12, 12]]], legs: [[[-19, -12], [-30, -8]], [[-17, 10], [-20, 21]]],
    head: [17, 5], slide: 48, spin: -0.7, holes: [[5, -3, 1.9], [0, 3, 1.9], [-5, -2, 1.9], [-9, 2, 1.9], [2, -5, 1.6]],
  },
  shotgun: {                                  // 큰대자로 멀리 날아감
    arms: [[[14, -16], [23, -24]], [[14, 16], [23, 24]]], legs: [[[-19, -12], [-29, -19]], [[-19, 12], [-29, 19]]],
    head: [19, 0], slide: 130, spin: 0.3, holes: [[4, -4, 1.7], [5, 3, 1.7], [0, 0, 2.4], [-4, 4, 1.7], [-3, -5, 1.7], [1, 6, 1.5], [-8, 0, 1.7]],
  },
  sniper: {                                   // 두 팔이 머리 위로 끌려간 채 길게 미끄러짐
    arms: [[[17, -13], [30, -11]], [[17, 13], [29, 14]]], legs: [[[-22, -4], [-34, -3]], [[-22, 4], [-33, 7]]],
    head: [19, 1], slide: 170, spin: 0, holes: [[2, 0, 3]],
  },
};
let corpses = [];

function layCorpse(e, angle, by, stopped) {
  const me = e.type === 'player';
  const fall = FALLS[by] ?? FALLS.shotgun, r = e.def.radius;
  const far = Math.max(0, Math.min(fall.slide * random(0.8, 1.2), sightLine(e.x, e.y, angle) - r));   // 벽이나 엄폐물 앞에서 멈춥니다
  const c = {
    x: e.x, y: e.y, k: r / 20, fall, by, angle: angle + random(-0.2, 0.2), side: Math.random() < 0.5 ? -1 : 1, open: 0, alpha: 1,
    me, stuck: stopped && fall.stuck, tool: me ? player.gun : e.robbed ? '' : FOE_TOOLS[e.type], toolAt: [random(-14, 10), random(26, 34) * (Math.random() < 0.5 ? -1 : 1), random(0, TAU)],
  };
  corpses.push(c);
  tween(c, { x: e.x + Math.cos(angle) * far, y: e.y + Math.sin(angle) * far, angle: c.angle + fall.spin * c.side }, 0.25 + far / 400, Ease.expoOut);
  tween(c, { open: 1 }, 0.22, Ease.cubicOut);
  const limit = room === ROOMS.game ? 80 : 12;   // 연구실에서는 끝없이 쌓이지 않게, 오래된 것부터 치웁니다
  const old = corpses.filter(o => !o.leaving);
  if (old.length > limit) {
    old[0].leaving = true;
    tween(old[0], { alpha: 0 }, 0.6, Ease.linear, { done: () => { corpses = corpses.filter(o => o !== old[0]); } });
  }
}

// 누운 몸 하나. open은 서 있던 몸이 넘어가며 길어진 정도(0~1)입니다.
function sprawl(fall, open) {
  const limbs = new Path2D(), body = new Path2D('M-10 0H8'), grow = mix(0.55, 1, open);
  for (const [from, pair] of [[[7, 6], fall.arms], [[-10, 4], fall.legs]]) pair.forEach((points, i) => {
    limbs.moveTo(from[0], from[1] * (i ? 1 : -1));
    for (const [x, y] of points) limbs.lineTo(x, y);
  });
  ctx.save();
  ctx.scale(grow, grow);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [edge, color] of [[2.4, pen.paper], [0, pen.ink]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6 + edge;
    ctx.stroke(limbs);
    ctx.lineWidth = 15 + edge;
    ctx.stroke(body);
  }
  paint(ctx, disc(...fall.head, 7.5), pen.ink, 3.4);
  for (const [x, y, r] of fall.holes ?? []) paint(ctx, disc(x, y, r), pen.paper, 0);
  ctx.restore();
}

function drawCorpse(c) {
  ctx.save();
  ctx.globalAlpha = c.alpha;
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  ctx.scale(c.k, c.k * c.side);
  withPen({ ink: COLOR.dead, hot: COLOR.dead }, () => {
    if (c.tool) {                             // 놓친 무기
      ctx.save();
      ctx.translate(c.toolAt[0], c.toolAt[1] * c.open);
      ctx.rotate(c.toolAt[2]);
      inHand(ctx, c.tool);
      ctx.restore();
    }
    if (c.me) pen.ink = COLOR.orange;         // 나는 쓰러져도 주황입니다
    sprawl(c.fall, c.open);
  });
  if (c.stuck) withPen({ ink: COLOR.grey, hot: COLOR.grey }, () => {   // 박힌 무기는 조금 더 진하게
    ctx.translate(c.stuck.x, c.stuck.y);
    ctx.rotate(c.stuck.angle);
    if (c.by === 'bow') { ctx.translate(-9, 0); paint(ctx, ARROW, pen.ink, 2); }
    else if (c.by === 'shuriken') paint(ctx, STAR, pen.ink, 2);
    else { ctx.translate({ knife: -22, spear: -40 }[c.by] ?? 0, 0); inHand(ctx, c.by); }
  });
  ctx.restore();
}

/* ───────── 기절 ─────────
   의자에 맞은 적은 빙글빙글 돌며 쓰러져 누워 있다가(머리 둘레로 점이 돕니다), 기절이 풀릴 때쯤 몸을 추스르고 일어납니다. */
const DAZED = { arms: [[[9, -17], [0, -24]], [[14, 15], [22, 21]]], legs: [[[-21, -8], [-30, -14]], [[-19, 9], [-30, 7]]], head: [18, 0] };
function drawDazed(e) {                       // 적의 자리를 (0, 0)으로, 반지름 20인 칸에 그립니다
  const past = e.daze - e.stun, down = Math.min(0.7, e.daze * 0.4), up = Math.min(0.5, e.daze * 0.3);
  const fell = clamp(past / down, 0, 1), rise = clamp(1 - e.stun / up, 0, 1);
  ctx.rotate(e.dazeAngle + e.side * TAU * 2 * (Ease.cubicOut(fell) - 1));   // 두 바퀴를 돌며 점점 느려집니다
  withPen({ ink: COLOR.grey }, () => {
    if (rise < 0.6) sprawl(DAZED, Ease.cubicOut(fell) * (1 - rise / 0.6));   // 몸을 웅크렸다가
    else {                                    // 일어섭니다
      const k = mix(0.75, 1, (rise - 0.6) / 0.4);
      ctx.scale(k, k);
      foeArt(ctx, e.type, { gait: 0 });
    }
  });
  if (rise < 0.6) dizzy(DAZED.head[0] * mix(0.55, 1, 1 - rise / 0.6), 0, 13);
}
function dizzy(x, y, r) {
  for (let i = 0; i < 3; i++) {
    const a = clock * 6 + i * TAU / 3;
    paint(ctx, disc(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.3), pen.ink, 2);
  }
}

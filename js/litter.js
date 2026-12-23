// 바닥에 떨어진 무기. 본 게임에서 던져 빗나간 것은 주황색으로 남아 다시 주울 수 있고(land), 다 쓴 것은 회색 흔적으로만 남습니다(dropWeapon)

const SPIN = { knife: 24, spear: 0, shuriken: 24, chair: 10, bow: 10, bat: 16, katana: 16, pistol: 18, revolver: 18 };   // 날아가며 도는 빠르기
let litter = [];

// b가 있던 자리에서 angle 쪽으로 far만큼 미끄러지다 멈춥니다.
function dropWeapon(b, angle = b.angle, far = 22) {
  const spin = SPIN[b.by] ?? 5;
  const o = { id: b.by, x: b.x, y: b.y, angle: b.angle + b.age * spin, alpha: 1 };
  litter.push(o);
  far = Math.max(0, Math.min(far, sightLine(b.x, b.y, angle) - 10));
  tween(o, { x: b.x + Math.cos(angle) * far, y: b.y + Math.sin(angle) * far, angle: o.angle + Math.sign(spin) * 0.9 }, 0.3, Ease.cubicOut);
  const limit = room === ROOMS.game ? 60 : 12, old = litter.filter(l => !l.leaving);   // 연구실에서는 끝없이 쌓이지 않게 치웁니다
  if (old.length <= limit) return;
  old[0].leaving = true;
  tween(old[0], { alpha: 0 }, 0.5, Ease.linear, { done: () => { litter = litter.filter(l => l !== old[0]); } });
}

// 던진 것이 빗나가 떨어집니다. 손이 닿지 않을 자리(깊은 책상 너머 따위)면 던진 쪽으로 당겨 놓습니다.
function land(b, angle = b.angle, far = 22) {
  if (scene !== 'game') { dropWeapon(b, angle, far); return; }
  far = Math.max(0, Math.min(far, sightLine(b.x, b.y, angle) - 10));
  const to = { x: b.x + Math.cos(angle) * far, y: b.y + Math.sin(angle) * far };
  while (!inArmsReach(to) && dist(to, b.home) > 6) {
    const back = Math.atan2(b.home.y - to.y, b.home.x - to.x);
    to.x += Math.cos(back) * 6;
    to.y += Math.sin(back) * 6;
  }
  const spin = SPIN[b.by];
  layProp(b.by, b.x, b.y, { ammo: b.ammo, mine: true, size: 0.8, angle: b.angle + b.age * spin });
  const o = props.at(-1);
  tween(o, { ...to, angle: o.angle + Math.sign(spin) * 0.9 }, 0.3, Ease.cubicOut);
}
// 둘레 어딘가에 서서 p에 손을 뻗을 수 있는지
function inArmsReach(p) {
  const edge = WALL + BODY;
  for (let i = 0; i < 24; i++) {
    const q = { x: p.x + Math.cos(i / 24 * TAU) * 46, y: p.y + Math.sin(i / 24 * TAU) * 46 };
    if (q.x >= edge && q.y >= edge && q.x <= world.w - edge && q.y <= world.h - edge && !keepOut({ ...q }, BODY) && canSee(q, p)) return true;
  }
  return false;
}

// 던진 무기의 그림. 날아갈 때는 주황, 바닥에 떨어지면 시체와 같은 회색입니다.
function drawTossed(id, x, y, angle, k = 1, alpha = 1, color = COLOR.orange) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (id === 'shuriken') { ctx.scale(k * 0.7, k * 0.7); paint(ctx, STAR, color, 0); }
  else {
    ctx.scale(k * HELD[id].k, k * HELD[id].k);
    withPen({ ink: color, hot: color }, () => gunSide(ctx, id));
  }
  ctx.restore();
}

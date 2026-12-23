// 빗나간 무기: 던진 것이 적의 몸에서 멈추지 않으면 바닥에 떨어져 남습니다. 흔적일 뿐, 다시 쓸 수는 없습니다

const SPIN = { knife: 24, spear: 0, shuriken: 24, chair: 10 };   // 날아가며 도는 빠르기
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

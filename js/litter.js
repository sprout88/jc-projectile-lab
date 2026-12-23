// 빗나간 무기: 던진 것이 적의 몸에서 멈추지 않으면 바닥에 떨어져 남습니다. 빈손일 때 밟으면 다시 줍습니다

const SPIN = { knife: 24, spear: 0, shuriken: 24, bat: 17, chair: 10 };   // 날아가며 도는 빠르기
let litter = [];

// b가 있던 자리에서 angle 쪽으로 far만큼 미끄러지다 멈춥니다.
function dropWeapon(b, angle = b.angle, far = 22) {
  const o = { id: b.by, x: b.x, y: b.y, angle: b.angle + b.age * SPIN[b.by], alpha: 1, since: clock };
  litter.push(o);
  far = Math.max(0, Math.min(far, sightLine(b.x, b.y, angle) - 10));
  tween(o, { x: b.x + Math.cos(angle) * far, y: b.y + Math.sin(angle) * far, angle: o.angle + Math.sign(SPIN[b.by]) * 0.9 }, 0.3, Ease.cubicOut);
  const limit = room === ROOMS.game ? 60 : 12, old = litter.filter(l => !l.leaving);   // 연구실에서는 끝없이 쌓이지 않게 치웁니다
  if (old.length <= limit) return;
  old[0].leaving = true;
  tween(old[0], { alpha: 0 }, 0.5, Ease.linear, { done: () => { litter = litter.filter(l => l !== old[0]); } });
}

// 무기가 바뀌거나 채워지기를 기다리는 빈손일 때만 줍습니다. 연구실에서는 고른 무기만 줍습니다.
function pickUp() {
  if (over || !(player.swap || player.load)) return;
  const o = litter.find(l => !l.leaving && clock - l.since > 0.2 && dist(l, player) < BODY + 16 && (player.swap || l.id === player.gun));
  if (!o) return;
  litter = litter.filter(l => l !== o);
  player.swap = null;
  equip(o.id);
  player.got = 0;
  tally.guns++;
  sound.grab();
}

// 던진 무기의 그림. 날아갈 때도 바닥에 있을 때도 같고, 다시 쓸 수 있으니 주황색입니다.
function drawTossed(id, x, y, angle, k = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (id === 'shuriken') { ctx.scale(k * 0.7, k * 0.7); paint(ctx, STAR, COLOR.orange, 0); }
  else {
    ctx.scale(k * HELD[id].k, k * HELD[id].k);
    withPen({ ink: COLOR.orange, hot: COLOR.orange }, () => gunSide(ctx, id));
  }
  ctx.restore();
}

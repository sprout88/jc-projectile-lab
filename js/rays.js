// 총: 쏘는 즉시 맞습니다. 총구에서 곧은 선을 그어, 가장 먼저 닿는 것을 찾습니다. 내 총도 적의 총도 같은 규칙입니다

// (x, y)에서 (cos, sin) 쪽으로 가다가 반지름 r인 o에 닿기까지의 거리. 닿지 않으면 Infinity입니다.
function toCircle(x, y, cos, sin, o, r) {
  const along = (o.x - x) * cos + (o.y - y) * sin, off = Math.abs((o.y - y) * cos - (o.x - x) * sin);
  if (off >= r) return Infinity;
  const half = Math.sqrt(r * r - off * off);
  return along + half < 0 ? Infinity : Math.max(0, along - half);
}

function toWall(x, y, cos, sin) {             // 벽까지의 거리와, 그 벽이 보는 쪽
  const dx = cos > 0 ? (world.w - WALL - x) / cos : cos < 0 ? (WALL - x) / cos : Infinity;
  const dy = sin > 0 ? (world.h - WALL - y) / sin : sin < 0 ? (WALL - y) / sin : Infinity;
  let best = dx < dy ? { d: Math.max(0, dx), nx: -Math.sign(cos), ny: 0 } : { d: Math.max(0, dy), nx: 0, ny: -Math.sign(sin) };
  for (const b of walls) {
    const hit = toBox(x, y, cos, sin, b);
    if (hit && hit.d < best.d) best = hit;
  }
  return best;
}

// 이 각도로 벽이나 엄폐물에 막히기까지의 거리
function sightLine(x, y, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return Math.min(toWall(x, y, cos, sin).d, ...covers.map(o => toCircle(x, y, cos, sin, o, COVER_RADIUS)));
}
const canSee = (a, b) => sightLine(a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x)) >= dist(a, b);

/* 한 발. o는 x, y, angle, range, damage, knock과 있으면 pierce, bounce, blast, stun, by(무기의 id)
   mine이면 내 총이고, 아니면 owner가 쏜 것입니다. 적을 맞혔는지 돌려줍니다. */
function castRay(o) {
  let { x, y, angle, range, pierce = 0, bounce = 0 } = o, hit = false;
  const points = [[x + Math.cos(angle) * o.muzzle, y + Math.sin(angle) * o.muzzle]], seen = new Set([o.owner]);
  for (let turns = 0; turns < 40; turns++) {
    const cos = Math.cos(angle), sin = Math.sin(angle), wall = toWall(x, y, cos, sin);
    let d = Math.min(range, wall.d), at = range <= wall.d ? 'end' : 'wall', what = null;
    const closer = (target, r, kind) => {
      const far = toCircle(x, y, cos, sin, target, r);
      if (far < d) { d = far; at = kind; what = target; }
    };
    for (const c of covers) closer(c, COVER_RADIUS, 'cover');
    if (o.mine || RULES.friendly) for (const e of enemies) if (e.born >= 1 && !seen.has(e)) closer(e, e.def.radius, 'enemy');
    if (!o.mine && !over) closer(player, BODY, 'player');
    x += cos * d;
    y += sin * d;
    range -= d;

    if (at === 'enemy' && !o.blast) {
      seen.add(what);
      hit = true;
      wound(what, o.mine ? o.damage : o.damage * 10, angle, { knock: o.knock, mine: o.mine, stun: o.stun, by: o.by });
      if (pierce-- > 0) continue;
    }
    if (at === 'player') hurtPlayer(angle, o.damage, 260, o.by);
    if (at === 'cover' && !o.blast) hitCover(what, o.mine ? o.damage : o.damage * 10);
    if ((at === 'wall' || at === 'cover') && bounce-- > 0) {
      const nx = at === 'wall' ? wall.nx : (x - what.x) / COVER_RADIUS, ny = at === 'wall' ? wall.ny : (y - what.y) / COVER_RADIUS, into = cos * nx + sin * ny;
      points.push([x, y]);
      angle = Math.atan2(sin - 2 * into * ny, cos - 2 * into * nx);
      x += nx * 0.5;
      y += ny * 0.5;
      seen.clear();
      sound.ping();
      continue;
    }
    if (o.blast) hit = explode(x, y, { r: o.blast, damage: o.damage, knock: o.knock }) || hit;
    break;
  }
  points.push([x, y]);
  if (points.length > 2 || dist(o, { x, y }) > o.muzzle) traceShot(points, o.mine ? COLOR.orange : COLOR.red, o.mine && o.damage >= 50 ? 5 : 2.6);
  return hit;
}

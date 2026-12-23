// 근접 제압: 팔이 닿는 적을 붙잡아, 놓을 때까지 방패로 쓰다가 손에 든 것으로 끝냅니다. 빈손이면 적의 무기를 빼앗습니다

/* 붙잡은 뒤의 마무리
     shoot 총을 바짝 대고 쏨        stab 찌르거나 그음 (화살과 표창만 하나씩 줄어듦)
     bare  무기를 든 적이면 빼앗고, 맨손인 적이면 목을 꺾음
   몽둥이와 의자는 붙잡지 않고 그냥 휘두르거나 던집니다. */
function closeKind() {
  const w = armed();
  return w.kind === 'bare' ? 'bare' : w.kind === 'gun' ? 'shoot' : w.kind === 'swung' || w.breaks ? '' : 'stab';
}
const CLINCH = { shoot: 0.28, stab: 0.28, bare: 0.42 };   // 붙잡고 나서 마무리까지 걸리는 가장 짧은 시간

// 지금 클릭하면 붙잡힐 적. 겨눈 쪽으로 팔이 닿는 적 가운데 가장 가까운 하나입니다.
function clinchTarget() {
  const kind = closeKind();
  if (!kind || over || player.grab || player.swing || player.roll || player.load || player.born < 1 || (kind !== 'bare' && player.ammo <= 0)) return null;
  let best = null, least = RULES.reach + BODY;
  for (const e of enemies) {
    const gap = dist(e, player) - e.def.radius;
    if (e.born < 1 || e.type === 'dummy' || gap >= least) continue;
    if (Math.abs(wrap(Math.atan2(e.y - player.y, e.x - player.x) - player.angle)) > 1.1 || !canSee(player, e)) continue;
    least = gap;
    best = e;
  }
  return best;
}

function clinch(e) {
  player.grab = { e, kind: closeKind(), t: 0 };
  player.draw = 0;
  trigger.tap = false;
  Object.assign(e, { mode: 'held', wind: 0, stun: 0, daze: 0 });
  sound.grip();
}

// 짧게 누르면 바로 끝내고, 누르고 있으면 그동안 방패로 앞세웁니다.
function runClinch(dt) {
  const g = player.grab, { e } = g;
  g.t += dt;
  if (over || (!e.dead && !enemies.includes(e))) { e.mode = ''; player.grab = null; return; }
  if (e.dead || (g.t >= CLINCH[g.kind] && (!trigger.held || g.t >= RULES.shield))) finishClinch(g);
}

function finishClinch({ e, kind }) {
  const id = player.gun, w = armed(), angle = Math.atan2(e.y - player.y, e.x - player.x);
  player.grab = null;
  player.wait = 0.15;
  trigger.held = trigger.tap = false;
  e.mode = '';
  if (kind === 'bare') {
    const tool = FOE_TOOLS[e.type];
    if (tool) {
      arm(tool);
      if (!e.dead) disarm(e, angle);
    } else if (!e.dead) {
      sound.snap();
      wound(e, e.hp, angle, { knock: 60, by: 'bat' });
    }
    return;
  }
  if (e.dead) return;                         // 방패가 되어 먼저 쓰러졌습니다
  if (kind === 'shoot') {
    fire();
    if (!e.dead) wound(e, e.hp, angle, { knock: w.knock, by: id });
    return;
  }
  const spent = id === 'bow' || id === 'shuriken';
  tally.fired++;
  tally.hit++;
  player.jolt.v -= 260;                       // 앞으로 쑥 내밉니다
  sound.thud('knife');
  wound(e, e.hp, angle, { knock: 60, by: id, stopped: spent });
  if (spent && !room.endless?.() && --player.ammo <= 0) room.dry();
}

// 무기를 빼앗긴 적은 나가떨어졌다가, 일어나면 맨주먹으로 덤빕니다.
function disarm(e, angle) {
  Object.assign(e, { type: 'rusher', def: ENEMIES.rusher });
  e.full = e.def.hp;
  e.hp = e.shown = Math.min(e.hp, e.full);
  wound(e, 0, angle, { knock: 260, stun: 2.5 });
}

// 붙잡힌 적은 내가 겨누는 쪽의 코앞에 끌려다닙니다. 등을 돌려세워 앞을 막게 합니다.
function drag(e, dt) {
  const at = Math.atan2(e.y - player.y, e.x - player.x), side = at + wrap(player.angle - at) * easeTo(dt, 16);
  const gap = mix(dist(e, player), e.def.radius + BODY - 8, easeTo(dt, 24)), edge = WALL + e.def.radius;
  e.x = clamp(player.x + Math.cos(side) * gap, edge, world.w - edge);
  e.y = clamp(player.y + Math.sin(side) * gap, edge, world.h - edge);
  keepOut(e, e.def.radius);
  e.angle += wrap(side - e.angle) * easeTo(dt, 14);
  e.vx = e.vy = e.kx = e.ky = 0;
}

/* ───────── 방에 놓인 무기 ─────────
   본 게임의 탁자와 바닥에 주황색으로 놓여 있고, 빈손으로 지나가면 집습니다. 던져서 빗나간 것도 이렇게 놓입니다. 회색으로 떨어진 것은 다 쓴 것이라 집을 수 없습니다. */
let props = [];
function layProp(id, x, y, more) {
  const o = { id, x, y, angle: random(-0.5, 0.5), size: 0, ...more };
  props.push(o);
  tween(o, { size: 1 }, 0.35, Ease.cubicOut);
}
function layProps() {
  const free = shuffle(tables.filter(t => Math.min(t.w, t.h) <= 50 && !props.some(o => offBox(o, t) < 1)));   // 탁자 위부터 놓고, 모자라면 바닥에 놓습니다
  for (let n = props.length; n < RULES.props; n++) {
    let at = null;
    const t = free.pop();
    if (t) {
      const slide = random(-0.3, 0.3), wide = t.w > t.h;
      at = { x: t.x + t.w * (0.5 + (wide ? slide : 0)), y: t.y + t.h * (0.5 + (wide ? 0 : slide)) };
    } else for (let tries = 0; tries < 20; tries++) {
      at = freeSpot(18, 120);
      if (!props.some(o => dist(o, at) < 110)) break;
    }
    layProp(pullWeapon(props.at(-1)?.id), at.x, at.y);
  }
}
function pickUp() {
  for (const o of props) {
    const near = dist(o, player) < BODY + 30 && canSee(player, o);   // 탁자 너머로도 손이 닿습니다
    if (!near) o.mine = false;                // 방금 내려놓은 것은 한 걸음 떨어졌다 와야 다시 집습니다
    if (!near || o.mine || player.gun || player.grab || over || battle.standing) continue;
    props = props.filter(other => other !== o);
    arm(o.id, o.ammo);
    return;
  }
}

function arm(id, ammo) {
  equip(id);
  if (ammo) player.ammo = ammo;
  player.wait = 0.15;
  tally.guns++;
  sound.grab();
}
// 다 쓴 총은 회색으로 버려지고, 빈손이 됩니다.
function goBare() {
  const id = player.gun, { kind } = armed();
  if (kind === 'gun' || kind === 'shot') dropWeapon({ by: id, x: player.x, y: player.y, angle: player.angle, age: 0 }, player.angle + 2.2, 44);
  equip('');
}
// R: 아직 쓸 수 있는 무기를 내려놓습니다.
function setDown() {
  if (!player.gun || player.grab || player.swing) return;
  layProp(player.gun, player.x, player.y, { ammo: player.ammo, mine: true });
  equip('');
}

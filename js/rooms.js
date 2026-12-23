// 방: 타이틀, 본 게임 준비, 본 게임, 무기 연구실, 적 연구실. 싸움의 규칙은 어디서나 같고, 방마다 다른 일만 여기에 적습니다

/* 방이 가질 수 있는 것
     open     들어왔을 때와 다시 시작할 때        tick(dt)    걸음마다
     dry      탄약이 떨어졌을 때                  killed(e)   적이 쓰러졌을 때
     hit      적이 맞았을 때                      fell        플레이어가 쓰러졌을 때
     tuned    슬라이더를 움직였을 때              endless, immortal, frozen   탄약 무한, 무적, 적 멈춤
     backdrop 싸우지 않고 선화만 그리는 방 */

/* ───────── 본 게임 ───────── */
const battle = {
  waves: [], at: -1, queue: [],               // 웨이브마다의 적, 지금 웨이브, 아직 나오지 않은 적
  rest: 0, clear: false,                      // 쉬는 시간, 웨이브를 다 비웠는지
  drip: 0, rush: 0,                           // 다음 적까지 남은 시간, 한꺼번에 나올 수
  total: 0, left: 0, met: new Set(),          // 전체 수, 남은 수, 이미 소개한 종류
};
const worth = type => 1 + (ENEMIES[type].split ?? 0);   // 쓰러뜨려야 하는 수. 분열은 갈라져 나올 것까지 셉니다
const headcount = () => Object.keys(ENEMIES).reduce((n, type) => n + ENEMIES[type].count * worth(type), 0);

// 적을 웨이브에 나눕니다. 종류마다 처음 나오는 때(from)부터 마지막까지 고르게 퍼뜨립니다.
function planWaves() {
  const n = RULES.waves, waves = Array.from({ length: n }, () => []);
  for (const [type, d] of Object.entries(ENEMIES)) {
    const first = Math.min(n - 1, Math.floor(d.from * n));
    for (let i = 0; i < d.count; i++) waves[first + Math.floor(i * (n - first) / d.count)].push(type);
  }
  return waves.filter(w => w.length).map(w => shuffle(w).sort((a, b) => !!ENEMIES[b].boss - !!ENEMIES[a].boss));
}

// 다음 무기. 주머니에서 하나씩 뽑아, 한 바퀴 돌기 전에는 같은 무기가 다시 나오지 않습니다.
let bag = [];
function nextWeapon() {
  const chosen = WEAPON_IDS.filter(id => WEAPONS[id].pool), pool = chosen.length ? chosen : WEAPON_IDS;
  bag = bag.filter(id => pool.includes(id));
  if (!bag.length || (bag.length === 1 && bag[0] === player.gun)) bag = shuffle(pool);
  if (bag.at(-1) === player.gun) bag.unshift(bag.pop());   // 방금 쓴 무기는 뒤로 미룹니다
  return bag.pop();
}

function nextWave() {
  battle.at++;
  battle.queue = [...battle.waves[battle.at]];
  battle.clear = false;
  battle.rest = 1.5;                          // 알림이 지나간 다음에 적이 나옵니다
  battle.drip = 0;
  battle.rush = 3 + battle.at;                // 처음 몇은 한꺼번에, 나머지는 하나씩 나옵니다
  const fresh = [...new Set(battle.queue)].filter(type => !battle.met.has(type)), boss = battle.queue.some(type => ENEMIES[type].boss);
  fresh.forEach(type => battle.met.add(type));
  mood.boss = boss;                           // 대장이 나오면 흑백이 뒤집힙니다
  sound.wave(boss);
  banner(boss ? '대장 등장' : `웨이브 ${battle.at + 1}`, fresh.length ? fresh.map(type => ENEMIES[type].name).join(' · ') + ' 등장' : `적 ${battle.queue.length}명`, boss ? 'alarm' : '');
}

function win() {
  over = 'won';
  tally.time = clock;
  slow.k = calm.matches ? 1 : 0.18;
  tween(slow, { k: 1 }, 1.3, Ease.expoIn, { line: 'ui' });
  for (const b of bullets) if (!b.mine) { b.dead = true; ring(b.x, b.y, { from: b.r, to: 30, width: 4, life: 0.5, color: COLOR.grey }); }
  after(1.7, showResult, 'ui');
}

/* ───────── 연구실 ───────── */
const lab = { weapon: 'pistol', enemy: 'gunner', n: 2, endless: false, moving: false, immortal: true, frozen: false };   // 연구실에서 고른 것들

// 다 쏘면 같은 무기를 잠깐 뒤에 다시 채웁니다.
function refill() {
  if (player.load) return;
  player.ammo = 0;
  player.load = 0.7;
  sound.reload();
}

const STANDS = [                              // 표적의 자리(가로, 세로의 비율): 가까운 것, 줄지어 선 셋, 뭉친 셋, 먼 것
  [0.36, 0.5], [0.58, 0.24], [0.69, 0.24], [0.8, 0.24], [0.62, 0.76], [0.71, 0.68], [0.72, 0.84], [0.9, 0.5],
];
function addDummy(home, born = 0.5) {
  const e = addEnemy('dummy', { x: home[0] * world.w, y: home[1] * world.h }, { def: DUMMY, born });
  e.home = home;
}

// 피해 숫자. 불길처럼 잘게 여러 번 맞는 것은 잠깐 모아서 한 번에 띄웁니다.
function count(e, damage) {
  if (!e.sum) e.sumAt = clock;
  e.sum = (e.sum ?? 0) + damage;
  if (e.hp <= 0) flushCount(e);
}
function flushCount(e) {
  if (!e.sum) return;
  say(e.x + random(-10, 10), e.y - e.def.radius - 12, String(e.sum), { size: 17 + Math.min(17, e.sum * 0.5), life: 0.7 });
  e.sum = 0;
}

const ROOMS = {
  title: { backdrop: true },
  brief: { backdrop: true },

  game: {
    open() {
      addCovers();
      Object.assign(battle, { waves: planWaves(), at: -1, met: new Set() });
      battle.total = battle.left = battle.waves.flat().reduce((n, type) => n + worth(type), 0);
      bag = [];
      startSwap(nextWeapon(), true);          // 첫 무기도 룰렛이 정합니다
      nextWave();
    },
    tick(dt) {
      if (over) return;
      if (!enemies.some(e => e.born >= 1)) tally.last += dt;   // 쓰러뜨릴 적이 없는 동안에는 연속이 끊기지 않습니다
      if (battle.rest > 0) { battle.rest -= dt; return; }
      if (battle.clear) { nextWave(); return; }
      battle.drip -= dt;
      if (battle.queue.length && enemies.length < RULES.crowd && battle.drip <= 0) {
        const type = battle.queue.shift();
        addEnemy(type, freeSpot(ENEMIES[type].radius, 240));
        battle.drip = battle.rush-- > 0 ? 0.14 : 0.9;
      }
      if (battle.queue.length || enemies.length || battle.at >= battle.waves.length - 1) return;
      battle.clear = true;
      battle.rest = 0.6;
      if (player.hp < RULES.hp) {             // 웨이브를 넘기면 한 칸 회복합니다
        player.hp++;
        say(player.x, player.y - 44, '체력 +1', { size: 22, life: 1 });
      }
      sound.clear();
    },
    dry() { startSwap(nextWeapon()); },
    killed(e) {
      battle.left--;
      popCount();
      const streak = tally.combo > 1 && tally.last === clock;
      say(e.x, e.y - e.def.radius - 10, streak ? `${tally.combo}연속!` : '격파!', { size: e.def.boss ? 54 : streak ? 24 + Math.min(16, tally.combo * 2) : 24, color: streak ? COLOR.yellow : COLOR.orange });
      if (battle.left <= 0 && !over) win();
    },
    fell() {
      slow.k = calm.matches ? 1 : 0.3;
      tween(slow, { k: 1 }, 1, Ease.expoIn, { line: 'ui' });
      after(1.4, showResult, 'ui');
    },
  },

  weapons: {
    open() {
      player.x = world.w * 0.13;
      player.angle = 0;
      equip(lab.weapon);
      STANDS.forEach((home, i) => addDummy(home, 0.45 - i * 0.05));
    },
    tick(dt) {
      for (const e of enemies) {              // 밀려난 표적은 제자리로 돌아옵니다. 움직이는 표적은 위아래로 오갑니다
        const sway = lab.moving ? Math.sin(clock * 1.6 + e.home[0] * 20) * 74 : 0;
        e.x = mix(e.x, e.home[0] * world.w, easeTo(dt, 4));
        e.y = mix(e.y, e.home[1] * world.h + sway, easeTo(dt, lab.moving ? 9 : 4));
        if (e.sum && clock - e.sumAt > 0.12) flushCount(e);
      }
    },
    hit: count,
    dry: refill,
    killed(e) { after(0.6, () => addDummy(e.home)); },
    endless: () => lab.endless,
    tuned() { player.ammo = Math.min(player.ammo, WEAPONS[lab.weapon].ammo); },
  },

  enemies: {
    open() {
      player.x = world.w * 0.3;
      equip(lab.weapon);
      callEnemies();
    },
    tick() {
      for (const e of enemies) if (e.sum && clock - e.sumAt > 0.12) flushCount(e);
    },
    hit: count,
    dry: refill,
    killed(e) {
      if (!e.def.mini) after(0.9, () => {
        if (enemies.filter(o => o.type === lab.enemy).length < lab.n && enemies.length < 30) addEnemy(lab.enemy, freeSpot(ENEMIES[lab.enemy].radius, 220), { born: 0.4 });
      });
    },
    fell() {                                  // 쓰러져도 잠시 뒤에 다시 일어납니다
      after(1.3, () => {
        over = '';
        Object.assign(player, { hp: RULES.hp, mercy: 1.5, born: 0, kx: 0, ky: 0 });
        tween(player, { born: 1 }, 0.5, Ease.bounceOut);
        equip(player.gun);
      });
    },
    immortal: () => lab.immortal,
    frozen: () => lab.frozen,
    tuned(key) {
      const d = ENEMIES[lab.enemy];
      if (key === 'hp') for (const e of enemies) if (e.def === d) e.hp = e.full = d.hp;   // 나와 있는 적에게도 바로 적용합니다
    },
  },
};

// 적 연구실에 고른 적을 정한 수만큼 놓습니다.
function callEnemies() {
  enemies = [];
  bullets = bullets.filter(b => b.mine);
  for (let i = 0; i < lab.n; i++) addEnemy(lab.enemy, freeSpot(ENEMIES[lab.enemy].radius, 210), { born: 0.45 - i * 0.06 });
}

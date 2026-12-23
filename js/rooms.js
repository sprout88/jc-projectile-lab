// 방: 무기 연구실(처음 뜨는 방), 적 연구실, 본 게임. 싸움의 규칙은 어디서나 같고, 방마다 다른 일만 여기에 적습니다

/* 방이 가질 수 있는 것
     open     들어왔을 때와 다시 시작할 때        tick(dt)    걸음마다
     dry      탄약이 떨어졌을 때                  killed(e)   적이 쓰러졌을 때
     fell     플레이어가 쓰러졌을 때              tuned       슬라이더를 움직였을 때
     endless, immortal, frozen   탄약 무한, 무적, 적 멈춤 */

/* ───────── 본 게임 ───────── */
const battle = {
  waves: [], at: -1, queue: [],               // 웨이브마다의 적, 지금 웨이브, 아직 나오지 않은 적
  rest: 0, clear: false,                      // 쉬는 시간, 웨이브를 다 비웠는지
  drip: 0, rush: 0,                           // 다음 적까지 남은 시간, 한꺼번에 나올 수
  total: 0, left: 0, met: new Set(),          // 전체 수, 남은 수, 이미 소개한 종류
  next: 'knife',                              // 다음에 쥘 무기
  fresh: true, plan: '', hp: 0,               // 아직 시작하지 않았는지, 이 판을 짠 조건, 이 판의 최대 체력
};
const planKey = () => [RULES.waves, ...Object.values(ENEMIES).map(d => d.count)].join();   // 이것이 달라지면 판을 새로 짜야 합니다
const headcount = () => Object.keys(ENEMIES).reduce((n, type) => n + ENEMIES[type].count, 0);

// 적을 웨이브에 나눕니다. 종류마다 처음 나오는 때(from)부터 마지막까지 고르게 퍼뜨립니다.
function planWaves() {
  const n = RULES.waves, waves = Array.from({ length: n }, () => []);
  for (const [type, d] of Object.entries(ENEMIES)) {
    const first = Math.min(n - 1, Math.floor(d.from * n));
    for (let i = 0; i < d.count; i++) waves[first + Math.floor(i * (n - first) / d.count)].push(type);
  }
  return waves.filter(w => w.length).map(w => shuffle(w));
}

// 무기 뽑기. 주머니에서 하나씩 뽑아, 한 바퀴 돌기 전에는 같은 무기가 다시 나오지 않습니다.
let bag = [];
function pullWeapon(held) {
  const chosen = WEAPON_IDS.filter(id => WEAPONS[id].pool), pool = chosen.length ? chosen : WEAPON_IDS;
  bag = bag.filter(id => pool.includes(id));
  if (!bag.length || (bag.length === 1 && bag[0] === held)) bag = shuffle(pool);
  if (bag.at(-1) === held) bag.unshift(bag.pop());   // 방금 쓴 무기는 뒤로 미룹니다
  return bag.pop();
}
// 미리 뽑아 둔 무기를 꺼내고, 그다음 것을 새로 뽑아 화면 아래에 보여 줍니다.
function nextWeapon() {
  const now = battle.next;
  battle.next = pullWeapon(now);
  startSwap(now);
}

function nextWave() {
  battle.at++;
  battle.queue = [...battle.waves[battle.at]];
  battle.clear = false;
  battle.rest = 1.5;                          // 알림이 지나간 다음에 적이 나옵니다
  battle.drip = 0;
  battle.rush = 3 + battle.at;                // 처음 몇은 한꺼번에, 나머지는 하나씩 나옵니다
  const fresh = [...new Set(battle.queue)].filter(type => !battle.met.has(type));
  fresh.forEach(type => battle.met.add(type));
  sound.wave();
  banner(`웨이브 ${battle.at + 1}`, fresh.length ? fresh.map(type => ENEMIES[type].name).join(' · ') + ' 등장' : `적 ${battle.queue.length}명`);
}

function win() {
  over = 'won';
  tally.time = clock;
  after(1.2, showResult, 'ui');
}

/* ───────── 연구실 ───────── */
const lab = { weapon: 'knife', enemy: 'rusher', n: 2, endless: false, moving: false, immortal: true, frozen: false };   // 연구실에서 고른 것들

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

const ROOMS = {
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
      }
    },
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
    dry: refill,
    killed() {
      after(0.9, () => {
        if (enemies.filter(o => o.type === lab.enemy).length < lab.n && enemies.length < 30) addEnemy(lab.enemy, freeSpot(ENEMIES[lab.enemy].radius, 220), { born: 0.4 });
      });
    },
    fell() {                                  // 쓰러져도 잠시 뒤에 다시 일어납니다
      after(1.3, () => {
        over = '';
        Object.assign(player, { hp: RULES.hp, mercy: 1.5, born: 0, kx: 0, ky: 0 });
        tween(player, { born: 1 }, 0.4, Ease.cubicOut);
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

  game: {
    open() {
      addCovers(RULES.cover);
      Object.assign(battle, { waves: planWaves(), at: -1, queue: [], rest: 0, clear: false, met: new Set(), fresh: true, plan: planKey(), hp: RULES.hp });
      battle.total = battle.left = battle.waves.flat().length;
      bag = [];
      battle.next = pullWeapon();
      nextWeapon();
    },
    tick(dt) {
      if (over || !battle.total) return;
      if (battle.fresh) {                     // 처음 움직이거나 쏠 때 시작합니다
        if (!held.size && !stick.on && !trigger.held) return;
        battle.fresh = false;
        clock = 0;
        nextWave();
      }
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
      player.hp = Math.min(RULES.hp, player.hp + 1);   // 웨이브를 넘기면 한 칸 회복합니다
      sound.clear();
    },
    dry: nextWeapon,
    killed() { if (--battle.left <= 0 && !over) win(); },
    fell() { after(1.2, showResult, 'ui'); },
    tuned(key) {                              // 대부분은 싸우는 도중에도 바로 적용되고, 적의 수나 웨이브 수가 바뀌면 판을 새로 짭니다
      if (key === 'hp') {
        if (over !== 'lost') player.hp = clamp(player.hp + RULES.hp - battle.hp, 1, RULES.hp);
        battle.hp = RULES.hp;
      }
      if (key === 'pool' && !WEAPONS[battle.next].pool) battle.next = pullWeapon(player.swap?.to ?? player.gun);   // 방금 끈 무기가 다음 차례였으면 다시 뽑습니다
      if (key === 'coverHp') for (const o of covers) { o.hp *= RULES.coverHp / o.full; o.full = RULES.coverHp; }
      if (key === 'cover') { covers.length = Math.min(covers.length, RULES.cover); addCovers(RULES.cover - covers.length, 1); }
      clearTimeout(battle.timer);
      battle.timer = setTimeout(() => { if (scene === 'game' && !going && planKey() !== battle.plan) restart(); }, 300);   // 막대를 끄는 동안에는 기다립니다
    },
  },
};

// 적 연구실에 고른 적을 정한 수만큼 놓습니다.
function callEnemies() {
  enemies = [];
  for (let i = 0; i < lab.n; i++) addEnemy(lab.enemy, freeSpot(ENEMIES[lab.enemy].radius, 210), { born: 0.45 - i * 0.06 });
}

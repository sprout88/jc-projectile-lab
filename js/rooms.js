// 방: 무기 연구실(처음 뜨는 방), 적 연구실, 본 게임. 싸움의 규칙은 어디서나 같고, 방마다 다른 일만 여기에 적습니다

/* 방이 가질 수 있는 것
     open     들어왔을 때와 다시 시작할 때        tick(dt)    걸음마다
     dry      탄약이 떨어졌을 때                  killed(e)   적이 쓰러졌을 때
     fell     플레이어가 쓰러졌을 때              tuned       슬라이더를 움직였을 때
     endless, immortal, frozen   탄약 무한, 무적, 적 멈춤 */

/* ───────── 본 게임 ───────── */
const battle = {
  waves: [], at: -1,                          // 웨이브마다의 적, 지금 웨이브
  rest: 0, clear: false,                      // 쉬는 시간, 웨이브를 다 비웠는지
  standing: true, setting: false, shots: 0,   // 적이 서서 기다리는 중인지, 아직 자리를 잡는 중인지, 그때까지 쏜 수
  total: 0, left: 0, met: new Set(),          // 전체 수, 남은 수, 이미 소개한 종류
  coming: [],                                 // 다음과 다다음에 쥘 무기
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
function weaponPool() {
  const chosen = WEAPON_IDS.filter(id => WEAPONS[id].pool);
  return chosen.length ? chosen : WEAPON_IDS;
}
function pullWeapon(held) {
  const pool = weaponPool();
  bag = bag.filter(id => pool.includes(id));
  if (!bag.length || (bag.length === 1 && bag[0] === held)) bag = shuffle(pool);
  if (bag.at(-1) === held) bag.unshift(bag.pop());   // 방금 쓴 무기는 뒤로 미룹니다
  return bag.pop();
}
// 화면 아래에 보여 줄 두 개를 채웁니다. held는 그 앞에 쥐는 무기입니다. 그사이 꺼진 무기는 뺍니다.
function lineUp(held) {
  const pool = weaponPool();
  battle.coming = battle.coming.filter(id => pool.includes(id));
  if (battle.coming[0] === held && pool.length > 1) battle.coming.shift();
  while (battle.coming.length < 2) battle.coming.push(pullWeapon(battle.coming.at(-1) ?? held));
}
function nextWeapon() {
  const now = battle.coming.shift();
  lineUp(now);
  startSwap(now);
}

// 웨이브의 적이 한꺼번에 자리를 잡고 섭니다. 내가 움직이거나 쏘기 전에는 아무도 움직이지 않아, 둘러보고 계획할 수 있습니다.
function nextWave() {
  const types = battle.waves[++battle.at];
  for (const type of types) addEnemy(type, freeSpot(ENEMIES[type].radius, 260), { born: 0.3 });
  Object.assign(battle, { clear: false, standing: true, setting: true, shots: tally.fired });
  release();                                  // 누르고 있던 것은 놓은 것으로 칩니다. 새로 눌러야 시작합니다
  const fresh = [...new Set(types)].filter(type => !battle.met.has(type));
  fresh.forEach(type => battle.met.add(type));
  if (!battle.at) return;                     // 첫 웨이브는 알리지 않고 서 있기만 합니다
  sound.wave();
  banner(`웨이브 ${battle.at + 1}`, fresh.length ? fresh.map(type => ENEMIES[type].name).join(' · ') + ' 등장' : `적 ${types.length}명`);
}
function begin() { battle.standing = battle.fresh = false; }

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
      Object.assign(battle, { waves: planWaves(), at: -1, rest: 0, clear: false, standing: true, setting: false, met: new Set(), fresh: true, plan: planKey(), hp: RULES.hp });
      battle.total = battle.left = battle.waves.flat().length;
      bag = [];
      battle.coming = [pullWeapon()];
      nextWeapon();
      if (battle.total) nextWave();
    },
    tick(dt) {
      if (over || !battle.total) return;
      if (battle.standing) {
        battle.setting = enemies.some(e => e.born < 1);
        if (!battle.setting && (held.size || stick.on || trigger.held || tally.fired > battle.shots)) begin();
        return;
      }
      if (battle.rest > 0) { battle.rest -= dt; return; }
      if (battle.clear) { nextWave(); return; }
      if (enemies.length || battle.at >= battle.waves.length - 1) return;
      battle.clear = true;
      battle.rest = 0.6;
      player.hp = Math.min(RULES.hp, player.hp + 1);   // 웨이브를 넘기면 한 칸 회복합니다
      sound.clear();
    },
    frozen: () => battle.standing,
    dry: nextWeapon,
    killed() { if (--battle.left <= 0 && !over) win(); },
    fell() { after(1.2, showResult, 'ui'); },
    tuned(key) {                              // 대부분은 싸우는 도중에도 바로 적용되고, 적의 수나 웨이브 수가 바뀌면 판을 새로 짭니다
      if (key === 'hp') {
        if (over !== 'lost') player.hp = clamp(player.hp + RULES.hp - battle.hp, 1, RULES.hp);
        battle.hp = RULES.hp;
      }
      if (key === 'pool') lineUp(player.swap?.to ?? player.gun);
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

// 트윈: 플래시의 모션 트윈처럼, 값을 정해진 시간 동안 곡선을 따라 옮깁니다. 게임 속 그림과 화면의 단추가 모두 같은 곡선을 씁니다

/* ───────── 이징 곡선 ─────────
   로버트 페너가 플래시용으로 정리한 식들입니다. t는 진행(0~1)이고, 0에서 출발해 1에 닿습니다.
   눈이 쉬도록, 빠르게 출발해 부드럽게 멈추는 것(Out)만 주로 쓰고 튕기거나 출렁이는 것은 두지 않습니다. */
const Ease = {
  linear: t => t,
  quadOut: t => 1 - (1 - t) ** 2,
  cubicOut: t => 1 - (1 - t) ** 3,
  expoOut: t => t >= 1 ? 1 : 1 - 2 ** (-10 * t),
  expoIn: t => t <= 0 ? 0 : 2 ** (10 * t - 10),
};

// 같은 곡선을 화면의 단추와 글자에도 씁니다. CSS에서 var(--expo-out)처럼 부릅니다
const canCurve = CSS.supports('transition-timing-function', 'linear(0, 1)');
for (const [name, curve] of Object.entries(Ease))
  document.documentElement.style.setProperty('--' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()), canCurve ? `linear(${Array.from({ length: 41 }, (_, i) => +curve(i / 40).toFixed(4))})` : 'ease-out');

/* ───────── 시간줄 ─────────
   game은 게임 속 시간(일시정지와 슬로 모션을 따름), ui는 실제 시간으로 흐릅니다. */
const timeline = { game: [], ui: [] };

// o의 값들을 to까지 time초 동안 옮깁니다. 같은 값을 옮기던 트윈이 있으면 그 자리에서 넘겨받습니다.
function tween(o, to, time, curve = Ease.expoOut, { delay = 0, line = 'game', done } = {}) {
  for (const t of timeline[line]) if (t.o === o) for (const key in to) delete t.to[key];
  if (line === 'ui' && calm.matches) time = 0;
  timeline[line].push({ o, to: { ...to }, from: null, time, curve, delay, age: 0, done, over: false });
}
const after = (seconds, done, line = 'game') => tween({}, {}, 0, Ease.linear, { delay: seconds, line, done });

function runTweens(line, dt) {
  for (const t of [...timeline[line]]) {
    if (t.delay > dt) { t.delay -= dt; continue; }
    t.age = Math.min(t.time, t.age + dt - t.delay);
    t.delay = 0;
    t.from ??= Object.fromEntries(Object.keys(t.to).map(key => [key, t.o[key]]));   // 출발값은 실제로 움직이기 시작할 때 읽습니다
    const p = t.time ? t.curve(t.age / t.time) : 1;
    for (const key in t.to) t.o[key] = t.from[key] + (t.to[key] - t.from[key]) * p;
    if (t.age >= t.time) {
      t.over = true;
      t.done?.();
    }
  }
  timeline[line] = timeline[line].filter(t => !t.over);
}

/* ───────── 용수철 ─────────
   밀어내면 제자리(0)로 돌아옵니다. 연달아 밀어도 끊기지 않아서, 쏠 때 총이 밀리는 데에 씁니다. */
const spring = () => ({ x: 0, v: 0 });
function settle(s, dt) {
  s.v += (-256 * s.x - 32 * s.v) * dt;        // 256과 32는 되튀지 않으면서 가장 빨리 돌아오는 짝입니다
  s.x += s.v * dt;
}
const easeTo = (dt, rate) => 1 - Math.exp(-rate * dt);   // 남은 거리를 이 비율만큼 좁힙니다. 프레임 수가 달라도 결과가 같습니다

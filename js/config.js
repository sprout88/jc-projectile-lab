// 설정과, 여러 파일이 함께 쓰는 작은 도우미

const $ = id => document.getElementById(id);
const canvas = $('arena'), ctx = canvas.getContext('2d');
const TAU = Math.PI * 2, DEG = TAU / 360;
const random = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const mix = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = a => a - Math.round(a / TAU) * TAU;            // 각도 차이를 -π~π로 접습니다
const calm = matchMedia('(prefers-reduced-motion: reduce)');   // 움직임을 줄여 달라고 한 사람에게는 흔들림과 번쩍임을 뺍니다
function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ───────── 색 ─────────
   흑백이 기본이고, 색은 뜻이 있을 때만 씁니다.
   노랑과 주황은 나(내 총알, 탄약, 고른 것), 빨강은 위험(적의 총알, 공격 예고, 바닥난 체력)입니다. */
const DAY = {                                 // 흰 종이에 먹
  ink: '#2e2e2e', paper: '#f4f4f4', white: '#ffffff', black: '#0b0b0b',
  faint: '#e8e8e8', line: '#dfdfdf', shade: '#d3d3d3', mark: '#d8d8d8', grey: '#8c8c8c',   // 바닥의 숫자, 격자, 연기, 흔적
};
const NIGHT = {                               // 검은 종이에 분필
  ink: '#efefef', paper: '#101010', white: '#000000', black: '#f6f6f6',
  faint: '#1e1e1e', line: '#292929', shade: '#3d3d3d', mark: '#2d2d2d', grey: '#868686',
};
const COLOR = {                               // 싸움터를 그릴 때 쓰는 지금의 색
  ...DAY, light: '#ffffff',                   // light는 불꽃과 섬광의 흰색이라 뒤집히지 않습니다
  yellow: '#ffc800', orange: '#ff8c00', deep: '#ff5a00', red: '#f01414',
};
const mood = { night: false, boss: false, goal: 0, k: 0 };   // 뒤집기를 켰는지, 대장이 나왔는지(나오면 한 번 더 뒤집힙니다), 뒤집힌 정도(0~1)
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function dye(k) {                             // 흑백만 DAY와 NIGHT 사이로 옮깁니다. 색은 그대로입니다
  for (const key in DAY) {
    const from = rgb(DAY[key]), to = rgb(NIGHT[key]);
    COLOR[key] = `rgb(${from.map((v, i) => Math.round(mix(v, to[i], k)))})`;
  }
}
const DISPLAY = '"Black Han Sans", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';   // 캔버스에 쓰는 굵은 글자

/* ───────── 단위 ─────────
   길이는 모두 게임 단위입니다. 화면 크기와 상관없이 짧은 변이 항상 640입니다.
   시간은 초, 속도는 초당 이동 거리, 각도는 라디안입니다(슬라이더에 보이는 각도만 도). */
const SHORT_SIDE = 640;
const WALL = 18;                              // 화면 끝에서 벽까지
const BODY = 22;                              // 플레이어의 반지름. 그림과 모든 충돌 판정이 이 값 하나를 씁니다
const COVER_RADIUS = 22;                      // 엄폐물의 반지름
const TELL = 0.4;                             // 적이 쏘기 이만큼 전부터 총을 뒤로 당겨, 곧 쏜다는 것을 보여 줍니다
const BIRTH = 1;                              // 적이 나타나는 데 걸리는 시간. 앞의 절반은 자리만 보여 주고, 뒤의 절반에 떨어집니다

/* ───────── 판의 규칙 ─────────
   본 게임 화면의 오른쪽 슬라이더가 바꾸는 값들입니다. */
const RULES = {
  hp: 6, speed: 280,                          // 플레이어의 체력(버티는 칸 수)과 이동 속도
  mercy: 1,                                   // 맞은 뒤 잠깐 무적인 시간
  waves: 5,                                   // 적을 몇 번에 나누어 내보낼지
  crowd: 8,                                   // 한 번에 나와 있을 수 있는 적의 수
  cover: 5, coverHp: 60,                      // 엄폐물의 수와 체력. 판마다 무작위 자리에 놓입니다
  swap: 0.9,                                  // 탄약이 떨어진 뒤 다음 무기가 나오기까지 걸리는 시간
  pace: 1,                                    // 재생 속도
  friendly: true,                             // 적의 총알이 적도 맞힘. 아군이 사선에 있으면 쏘지 않고 비켜섭니다
  staggerReset: false,                        // 경직이 풀린 뒤 발사 대기를 처음부터 다시 셀지. 끄면 멈췄던 데서 이어 셉니다
};
const RULE_KNOBS = [
  { title: '플레이어', knobs: [
    { key: 'hp', label: '체력', min: 1, max: 20, step: 1, tip: '몇 칸까지 버티는지입니다. 연구실에도 적용됩니다.' },
    { key: 'speed', label: '이동 속도', min: 0, max: 600, step: 10, tip: '걷는 속도입니다. 연구실에도 적용됩니다.' },
    { key: 'mercy', label: '맞은 뒤 무적 시간 (초)', min: 0, max: 3, step: 0.1, tip: '한 번 맞은 뒤 이 시간 동안은 다시 맞지 않습니다.' },
  ] },
  { title: '판', knobs: [
    { key: 'waves', label: '웨이브 수', min: 1, max: 10, step: 1, tip: '적을 몇 번에 나누어 내보낼지입니다. 적의 전체 수는 그대로입니다.' },
    { key: 'crowd', label: '한 번에 나와 있는 적', min: 1, max: 20, step: 1, tip: '이보다 많으면 자리가 날 때까지 기다렸다 나옵니다.' },
    { key: 'cover', label: '엄폐물 개수', min: 0, max: 20, step: 1, tip: '총알을 막아 줍니다. 판마다 무작위 자리에 놓입니다.' },
    { key: 'coverHp', label: '엄폐물 체력', min: 10, max: 300, step: 10, tip: '총알을 이만큼 막으면 부서집니다.' },
  ] },
  { title: '규칙', knobs: [
    { key: 'swap', label: '무기 바뀌는 시간 (초)', min: 0, max: 3, step: 0.1, tip: '탄약이 떨어진 뒤 다음 무기를 쥐기까지 걸리는 시간입니다.' },
    { key: 'pace', label: '재생 속도', min: 0.25, max: 2, step: 0.05, tip: '게임 전체의 빠르기입니다. 낮추면 슬로 모션입니다.' },
    { key: 'friendly', label: '서로의 총알에 맞음', tip: '적의 총알과 폭발이 다른 적도 다치게 합니다.' },
    { key: 'staggerReset', label: '경직 뒤 발사 대기 초기화', tip: '맞아서 멈췄던 적이 발사 준비를 처음부터 다시 합니다.' },
  ] },
];
const MOVE_KEYS = {                           // e.code 기준, [가로, 세로]
  KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
};

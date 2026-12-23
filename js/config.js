// 설정과, 여러 파일이 함께 쓰는 작은 도우미

const $ = id => document.getElementById(id);
const canvas = $('arena'), ctx = canvas.getContext('2d');
const TAU = Math.PI * 2, DEG = TAU / 360;
const random = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const mix = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = a => a - Math.round(a / TAU) * TAU;            // 각도 차이를 -π~π로 접습니다
const calm = matchMedia('(prefers-reduced-motion: reduce)');   // 움직임을 줄여 달라고 한 사람인지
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
   주황은 나(내 몸, 내 탄, 탄약, 고른 것), 빨강은 위험(적의 탄, 공격 예고, 내가 다침, 바닥난 탄약과 체력)입니다. */
const DAY = {                                 // 흰 종이에 먹. shade는 나오는 중인 적과 엄폐물, dead는 시체, grey는 맞은 적입니다
  ink: '#2e2e2e', white: '#ffffff', shade: '#cfcfcf', dead: '#b9b9b9', grey: '#8c8c8c',
};
const NIGHT = {                               // 검은 종이에 분필
  ink: '#efefef', white: '#0b0b0b', shade: '#444444', dead: '#555555', grey: '#8c8c8c',
};
const COLOR = { ...DAY, black: '#0b0b0b', orange: '#ff8c00', red: '#f01414' };   // 싸움터를 그릴 때 쓰는 지금의 색
const mood = { night: false, goal: 0, k: 0 };   // 뒤집기를 켰는지, 뒤집힌 정도(0~1)
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function dye(k) {                             // 흑백만 DAY와 NIGHT 사이로 옮깁니다. 색은 그대로입니다
  for (const key in DAY) {
    const from = rgb(DAY[key]), to = rgb(NIGHT[key]);
    COLOR[key] = `rgb(${from.map((v, i) => Math.round(mix(v, to[i], k)))})`;
  }
}

/* ───────── 단위 ─────────
   길이는 모두 게임 단위입니다. 화면 크기와 상관없이 짧은 변이 항상 500입니다.
   시간은 초, 속도는 초당 이동 거리, 각도는 라디안입니다(슬라이더에 보이는 각도만 도). */
const SHORT_SIDE = 500;
const WALL = 18;                              // 화면 끝에서 벽까지
const BODY = 22;                              // 플레이어의 반지름. 그림과 모든 충돌 판정이 이 값 하나를 씁니다
const COVER_RADIUS = 22;                      // 엄폐물의 반지름
const BIRTH = 1;                              // 적이 나타나는 데 걸리는 시간. 그동안은 옅은 회색으로 자라며, 움직이지도 맞지도 않습니다

/* ───────── 판의 규칙 ─────────
   본 게임 화면의 오른쪽 슬라이더가 바꾸는 값들입니다. */
const RULES = {
  hp: 3, speed: 280,                          // 플레이어의 체력(버티는 칸 수)과 이동 속도
  mercy: 0,                                   // 맞은 뒤 잠깐 무적인 시간. 0이면 한꺼번에 여러 번 다칩니다
  roll: 170, rollEvery: 0.9,                  // 구르는 거리, 한 번 구르고 다시 구를 수 있을 때까지의 시간
  bleeding: 0.65,                             // 피가 나는 동안 걸음에 곱하는 배율
  waves: 5,                                   // 적을 몇 번에 나누어 내보낼지
  indoor: true,                               // 벽과 가구가 있는 실내에서 싸울지. 끄면 빈 방입니다
  cover: 0, coverHp: 60,                      // 엄폐물의 수와 체력. 지금은 쓰지 않습니다. 판마다 무작위 자리에 놓입니다
  reach: 40, shield: 1.5,                     // 몸에서 이만큼 떨어진 적까지 붙잡고, 이만큼 오래 방패로 쓸 수 있습니다
  crowd: 2,                                   // 한꺼번에 덤비는 적의 수. 나머지는 둘레를 돌며 기다립니다
  props: 4,                                   // 웨이브마다 방에 놓여 있는 무기의 수
  zoom: 1.5,                                  // 싸우는 동안 카메라가 다가가는 배율. 1이면 언제나 방 전체를 봅니다
  pace: 0.7,                                  // 재생 속도. 나와 적과 날아가는 것이 모두 같은 비율로 느려집니다
  friendly: true,                             // 적의 총알이 적도 맞힘. 아군이 사선에 있으면 쏘지 않고 비켜섭니다
  staggerReset: false,                        // 경직이 풀린 뒤 발사 대기를 처음부터 다시 셀지. 끄면 멈췄던 데서 이어 셉니다
};
const RULE_KNOBS = [
  { title: '플레이어', knobs: [
    { key: 'hp', label: '체력', min: 1, max: 20, step: 1, tip: '몇 칸까지 버티는지입니다. 연구실에도 적용됩니다.' },
    { key: 'speed', label: '이동 속도', min: 0, max: 600, step: 10, tip: '걷는 속도입니다. 연구실에도 적용됩니다.' },
    { key: 'roll', label: '구르는 거리', min: 40, max: 400, step: 10, tip: '무적은 아닙니다. 나를 겨눈 총은 굴러도 따라오니, 벽 뒤까지 굴러야 합니다.' },
    { key: 'rollEvery', label: '구르기 간격 (초)', min: 0.4, max: 4, step: 0.1, tip: '구르기 시작해서 다시 구를 수 있을 때까지의 시간입니다.' },
    { key: 'mercy', label: '맞은 뒤 무적 시간 (초)', min: 0, max: 3, step: 0.1, tip: '한 번 맞은 뒤 이 시간 동안은 다시 맞지 않습니다. 0이면 한꺼번에 여러 번 맞습니다.' },
    { key: 'bleeding', label: '출혈 중 속도 (배)', min: 0.1, max: 1, step: 0.05, tip: '칼에 찔려 피가 나는 동안의 이동 속도입니다.' },
  ] },
  { title: '판', knobs: [
    { key: 'waves', label: '웨이브 수', min: 1, max: 10, step: 1, tip: '적을 몇 번에 나누어 세울지입니다. 1이면 처음부터 모두 서 있습니다. 바꾸면 처음부터 다시 시작합니다.' },
    { key: 'zoom', label: '확대 (배)', min: 1, max: 2.5, step: 0.05, tip: '싸우는 동안 이만큼 다가가 나를 따라다닙니다. 둘러보는 동안에는 방 전체가 보입니다. 화면 밖의 적은 겨누지 않습니다.' },
    { key: 'indoor', label: '실내', tip: '사무실, 술집, 아파트 가운데 하나에서 싸웁니다. 끄면 빈 방입니다. 바꾸면 처음부터 다시 시작합니다.' },
    { key: 'cover', label: '엄폐물 개수', min: 0, max: 20, step: 1, tip: '총알을 막아 줍니다. 무작위 자리에 놓입니다.' },
    { key: 'coverHp', label: '엄폐물 체력', min: 10, max: 300, step: 10, tip: '총알을 이만큼 막으면 부서집니다.' },
  ] },
  { title: '규칙', knobs: [
    { key: 'crowd', label: '한꺼번에 덤비는 수', min: 1, max: 10, step: 1, tip: '나머지 적은 둘레를 돌며 기다립니다. 총잡이는 세지 않습니다. 연구실에도 적용됩니다.' },
    { key: 'reach', label: '주먹과 붙잡기 거리', min: 10, max: 150, step: 5, tip: '내 몸에서 이만큼 떨어진 적까지 치고, 자세가 무너졌으면 붙잡습니다.' },
    { key: 'shield', label: '방패로 쓰는 시간 (초)', min: 0, max: 5, step: 0.1, tip: '붙잡은 채 누르고 있을 수 있는 가장 긴 시간입니다.' },
    { key: 'props', label: '방에 놓인 무기', min: 0, max: 12, step: 1, tip: '웨이브를 시작할 때 바닥에 이만큼 놓여 있습니다. 빈손일 때 지나가면 집습니다.' },
    { key: 'pace', label: '재생 속도', min: 0.25, max: 2, step: 0.05, tip: '나와 적, 날아가는 것까지 모두 같은 비율로 빨라지거나 느려집니다. 연구실에도 적용됩니다.' },
    { key: 'friendly', label: '서로의 총알에 맞음', tip: '적의 총알이 다른 적도 다치게 합니다.' },
    { key: 'staggerReset', label: '경직 뒤 발사 대기 초기화', tip: '맞아서 멈췄던 적이 발사 준비를 처음부터 다시 합니다.' },
  ] },
];
const MOVE_KEYS = {                           // e.code 기준, [가로, 세로]
  KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
};

// 적. 모두 맨몸의 사람이고, 손에 든 것과 덤비는 법이 다릅니다. 적 연구실의 슬라이더가 이 값들을 바로 바꿉니다

/* name, note 이름과 한 줄 소개
   move       움직이는 법: keep 거리를 두고 섬, chase 쫓아옴, still 제자리
   attack     공격하는 법: shoot 겨누고 즉발로 쏘기, charge 곧장 돌진하기, swing 휘두르기
   from       본 게임에서 처음 나오는 때(0 처음 ~ 1 끝)
   그 밖의 값은 아래 ENEMY_KNOBS에 하나씩 설명이 있습니다. 적은 값만 그 적의 슬라이더로 나옵니다. */
const ENEMIES = {
  rusher: {
    name: '주먹', note: '걸어와서 주먹을 뒤로 당겼다가 내지릅니다.', move: 'chase', attack: 'swing', from: 0,
    count: 10, hp: 10, speed: 150, radius: 23, turn: 5, stagger: 0.5, damage: 1, fireEvery: 0.4, windup: 0.45, reach: 28, sweep: 40, push: 240, rest: 0.6,
  },
  stabber: {
    name: '칼잡이', note: '식칼을 내밀고 돌진합니다. 찔리면 피가 나 느려집니다.', move: 'chase', attack: 'charge', from: 0.2,
    count: 7, hp: 10, speed: 165, radius: 20, turn: 5, stagger: 0.4, damage: 1, fireEvery: 0.8, charge: 230, dash: 540, rest: 0.7, bleed: 3,
  },
  batter: {
    name: '몽둥이', note: '덩치가 커서 약한 무기는 두 번 버팁니다. 맞으면 멀리 밀려납니다.', move: 'chase', attack: 'swing', from: 0.2,
    count: 5, hp: 20, speed: 130, radius: 23, turn: 4, stagger: 0.4, damage: 1, fireEvery: 0.5, windup: 0.5, reach: 46, sweep: 115, push: 700, rest: 0.8,
  },
  gunner: {
    name: '총잡이', note: '붉은 선이 굵어지면 곧 쏩니다. 옆으로 움직이세요.', move: 'keep', attack: 'shoot', from: 0,
    count: 8, hp: 10, speed: 110, radius: 22, turn: 3.2, stagger: 0.45,
    damage: 1, range: 260, fireEvery: 1.4, aim: 0.65, pellets: 1, fan: 0, far: 1000,
  },
  scatter: {
    name: '산탄', note: '넓게 쏩니다. 가까이서 맞을수록 여러 발이 박힙니다.', move: 'keep', attack: 'shoot', from: 0.6,
    count: 3, hp: 20, speed: 95, radius: 24, turn: 2.8, stagger: 0.5,
    damage: 1, range: 170, fireEvery: 1.8, aim: 0.8, pellets: 6, fan: 40, far: 330,
  },
  sniper: {
    name: '저격', note: '멀리서 오래 겨눕니다. 한 발이 아픕니다.', move: 'keep', attack: 'shoot', from: 0.4,
    count: 3, hp: 10, speed: 95, radius: 20, turn: 2.4, stagger: 0.6,
    damage: 2, range: 470, fireEvery: 1.8, aim: 1.3, pellets: 1, fan: 0, far: 1600,
  },
};
const DUMMY = { name: '표적', move: 'still', attack: 'none', hp: 100, speed: 0, radius: 22, turn: 0, stagger: 0 };   // 무기 연구실의 표적

const ENEMY_KNOBS = [
  { title: '본 게임', knobs: [
    { key: 'count', label: '본 게임에 나오는 수', min: 0, max: 20, step: 1, tip: '한 판에 나오는 전체 수입니다. 웨이브마다 나누어 나옵니다.' },
  ] },
  { title: '몸', knobs: [
    { key: 'hp', label: '체력', min: 5, max: 200, step: 5, tip: '식칼 한 번이 10, 권총 한 발이 20을 깎습니다.' },
    { key: 'speed', label: '이동 속도', min: 0, max: 600, step: 5, tip: '플레이어는 280으로 걷습니다.' },
    { key: 'radius', label: '크기', min: 12, max: 60, step: 1, tip: '몸의 반지름입니다. 크면 맞히기 쉽고, 덜 밀립니다.' },
    { key: 'turn', label: '회전 속도', min: 0.5, max: 10, step: 0.1, tip: '초당 몸을 돌리는 각도입니다. 낮으면 옆으로 돌아가기 쉽습니다.' },
    { key: 'stagger', label: '경직 시간 (초)', min: 0, max: 1.5, step: 0.05, tip: '체력을 3분의 1 잃을 때마다 이만큼 멈칫합니다.' },
  ] },
  { title: '공격', knobs: [
    { key: 'damage', label: '공격력 (칸)', min: 1, max: 6, step: 1, tip: '한 번 맞을 때 줄어드는 내 체력입니다.' },
    { key: 'fireEvery', label: '공격 간격 (초)', min: 0.2, max: 6, step: 0.05, tip: '한 번 공격한 뒤 다음 공격까지 기다리는 시간입니다.' },
    { key: 'range', label: '거리 두기', min: 60, max: 600, step: 10, tip: '다가오다가 이 거리에서 멈춥니다.' },
    { key: 'aim', label: '조준 시간 (초)', min: 0.2, max: 4, step: 0.05, tip: '붉은 선으로 겨누는 시간입니다. 길수록 피하기 쉽습니다.' },
    { key: 'pellets', label: '한 번에 쏘는 수', min: 1, max: 24, step: 1, tip: '부채꼴 안에 고르게 나누어 쏩니다.' },
    { key: 'fan', label: '부채꼴 (도)', min: 0, max: 360, step: 2, tip: '여러 발을 쏠 때 벌어지는 전체 각도입니다.' },
    { key: 'far', label: '사거리', min: 100, max: 1600, step: 10, tip: '총알이 닿는 거리입니다. 총알은 쏘는 즉시 맞습니다.' },
    { key: 'charge', label: '돌진 시작 거리', min: 80, max: 700, step: 10, tip: '이 거리 안에서 앞이 트이면 곧장 달려듭니다.' },
    { key: 'dash', label: '돌진 속도', min: 150, max: 1000, step: 10, tip: '달려드는 속도입니다. 플레이어는 280으로 걷습니다.' },
    { key: 'reach', label: '닿는 거리', min: 15, max: 150, step: 1, tip: '주먹이나 몽둥이가 닿는 거리입니다.' },
    { key: 'windup', label: '준비 시간 (초)', min: 0.1, max: 2, step: 0.05, tip: '때리기 전에 뒤로 당기는 시간입니다. 이때 피하거나 먼저 붙잡으세요.' },
    { key: 'sweep', label: '때리는 폭 (도)', min: 10, max: 360, step: 5, tip: '앞쪽으로 이 각도 안에 있으면 맞습니다.' },
    { key: 'push', label: '밀어내기', min: 0, max: 1200, step: 20, tip: '맞은 내가 밀려나는 세기입니다.' },
    { key: 'rest', label: '빗나간 뒤 빈틈 (초)', min: 0, max: 3, step: 0.05, tip: '공격이 끝난 뒤 숨을 고르는 시간입니다. 이때가 기회입니다.' },
    { key: 'bleed', label: '출혈 시간 (초)', min: 0, max: 10, step: 0.5, tip: '찔린 뒤 이만큼 이동 속도가 느려집니다.' },
  ] },
];

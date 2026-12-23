// 적. 무기처럼 값으로 만들어집니다. 적 연구실의 슬라이더가 이 값들을 바로 바꿉니다

/* name, note 이름과 한 줄 소개
   move       움직이는 법: keep 거리를 두고 섬, chase 쫓아옴, still 제자리
   attack     공격하는 법: shoot 쏘기, lunge 덮치기, snipe 조준 사격
   from       본 게임에서 처음 나오는 때(0 처음 ~ 1 끝)
   그 밖의 값은 아래 ENEMY_KNOBS에 하나씩 설명이 있습니다. 적은 값만 그 적의 슬라이더로 나옵니다. */
const ENEMIES = {
  gunner: {
    name: '총잡이', note: '거리를 두고 쏩니다.', move: 'keep', attack: 'shoot', from: 0,
    count: 8, hp: 20, speed: 110, radius: 22, turn: 3.2, stagger: 0.45,
    damage: 1, range: 260, fireEvery: 1.7, bulletSpeed: 340, bulletSize: 6, pellets: 1, fan: 0, homing: 0,
  },
  rusher: {
    name: '돌격', note: '달려와서, 몸을 움츠렸다가 덮칩니다.', move: 'chase', attack: 'lunge', from: 0,
    count: 8, hp: 20, speed: 190, radius: 20, turn: 6, stagger: 0.4, damage: 1, fireEvery: 1.1,
  },
  sniper: {
    name: '저격', note: '붉은 선이 굵어지면 옆으로 피하세요.', move: 'keep', attack: 'snipe', from: 0.4,
    count: 3, hp: 15, speed: 95, radius: 20, turn: 2.4, stagger: 0.6,
    damage: 2, range: 470, fireEvery: 1.8, aim: 1.3, bulletSpeed: 1500, bulletSize: 5,
  },
};
const DUMMY = { name: '표적', move: 'still', attack: 'none', hp: 100, speed: 0, radius: 22, turn: 0, stagger: 0 };   // 무기 연구실의 표적

const ENEMY_KNOBS = [
  { title: '본 게임', knobs: [
    { key: 'count', label: '본 게임에 나오는 수', min: 0, max: 20, step: 1, tip: '한 판에 나오는 전체 수입니다. 웨이브마다 나누어 나옵니다.' },
  ] },
  { title: '몸', knobs: [
    { key: 'hp', label: '체력', min: 5, max: 200, step: 5, tip: '권총 한 발이 10을 깎습니다.' },
    { key: 'speed', label: '이동 속도', min: 0, max: 600, step: 5, tip: '플레이어는 280으로 걷습니다.' },
    { key: 'radius', label: '크기', min: 12, max: 60, step: 1, tip: '몸의 반지름입니다. 크면 맞히기 쉽고, 덜 밀립니다.' },
    { key: 'turn', label: '회전 속도', min: 0.5, max: 10, step: 0.1, tip: '초당 몸을 돌리는 각도입니다. 낮으면 옆으로 돌아가기 쉽습니다.' },
    { key: 'stagger', label: '경직 시간 (초)', min: 0, max: 1.5, step: 0.05, tip: '체력을 3분의 1 잃을 때마다 이만큼 멈칫합니다.' },
  ] },
  { title: '공격', knobs: [
    { key: 'damage', label: '공격력 (칸)', min: 1, max: 6, step: 1, tip: '한 번 맞을 때 줄어드는 내 체력입니다.' },
    { key: 'range', label: '거리 두기', min: 60, max: 600, step: 10, tip: '다가오다가 이 거리에서 멈춥니다.' },
    { key: 'fireEvery', label: '연사 간격 (초)', min: 0.2, max: 6, step: 0.05, tip: '한 번 공격한 뒤 다음 공격까지 기다리는 시간입니다.' },
    { key: 'aim', label: '조준 시간 (초)', min: 0.2, max: 4, step: 0.05, tip: '붉은 선으로 겨누는 시간입니다. 길수록 피하기 쉽습니다.' },
    { key: 'bulletSpeed', label: '탄속', min: 100, max: 2000, step: 10, tip: '느리면 보고 피할 수 있습니다.' },
    { key: 'bulletSize', label: '탄 크기', min: 3, max: 20, step: 1, tip: '적이 쏜 총알의 반지름입니다.' },
    { key: 'pellets', label: '한 번에 쏘는 수', min: 1, max: 24, step: 1, tip: '부채꼴 안에 고르게 나누어 쏩니다.' },
    { key: 'fan', label: '부채꼴 (도)', min: 0, max: 360, step: 2, tip: '여러 발을 쏠 때 벌어지는 전체 각도입니다.' },
    { key: 'homing', label: '유도 (도/초)', min: 0, max: 360, step: 5, tip: '0보다 크면 나를 따라오는 미사일이 됩니다.' },
  ] },
];

// 무기. 모든 무기가 같은 부품(값)으로 만들어지고, 값의 조합이 곧 그 무기의 성격입니다. 무기 연구실의 슬라이더가 이 값들을 바로 바꿉니다

/* name, note 이름과 한 줄 소개      look   탄의 모양 (js/draw.js의 SHOTS)
   그 밖의 값은 아래 WEAPON_KNOBS에 하나씩 설명이 있습니다. 적지 않은 값은 weapon()의 기본을 씁니다. */
const weapon = values => ({
  pool: true, pellets: 1, spreadTime: 0.3,
  pierce: 0, bounce: 0, homing: 0, blast: 0, chain: 0, returns: false,
  ...values,
});
const WEAPONS = {
  pistol: weapon({
    name: '권총', note: '곧고 정확합니다. 무난한 기본 무기.', look: 'slug',
    damage: 10, ammo: 14, fireEvery: 0.2, bulletSpeed: 900, size: 5, range: 900, knock: 90,
    spreadStill: 1, spreadMove: 7, firePace: 0.75, kick: 20,
  }),
  machinegun: weapon({
    name: '기관총', note: '쏟아붓습니다. 멈춰 서서 쏘면 모입니다.', look: 'slug',
    damage: 5, ammo: 60, fireEvery: 0.07, bulletSpeed: 1000, size: 4, range: 800, knock: 40,
    spreadStill: 3, spreadMove: 14, firePace: 0.5, kick: 10,
  }),
  shotgun: weapon({
    name: '산탄총', note: '가까울수록 셉니다. 한 방에 밀어냅니다.', look: 'pellet',
    damage: 5, ammo: 7, fireEvery: 0.6, pellets: 9, bulletSpeed: 950, size: 4, range: 330, knock: 70,
    spreadStill: 13, spreadMove: 18, firePace: 0.6, kick: 190,
  }),
  sniper: weapon({
    name: '저격총', note: '줄지어 선 적을 한 번에 꿰뚫습니다.', look: 'rail',
    damage: 50, ammo: 6, fireEvery: 0.8, bulletSpeed: 2600, size: 4, range: 1600, knock: 320, pierce: 6,
    spreadStill: 0, spreadMove: 10, spreadTime: 0.45, firePace: 0.3, kick: 220,
  }),
  rocket: weapon({
    name: '로켓포', note: '닿으면 터집니다. 뭉친 적에게.', look: 'rocket',
    damage: 45, ammo: 5, fireEvery: 0.8, bulletSpeed: 620, size: 8, range: 1000, knock: 420, blast: 95,
    spreadStill: 1, spreadMove: 5, firePace: 0.5, kick: 150,
  }),
  seeker: weapon({
    name: '유도탄', note: '대충 쏴도 알아서 찾아갑니다.', look: 'seeker',
    damage: 8, ammo: 14, fireEvery: 0.28, pellets: 2, bulletSpeed: 460, size: 5, range: 900, knock: 60, homing: 330,
    spreadStill: 34, spreadMove: 40, firePace: 0.8, kick: 20,
  }),
  bouncer: weapon({
    name: '도탄총', note: '벽에 튕깁니다. 모퉁이 너머를 노리세요.', look: 'ball',
    damage: 10, ammo: 22, fireEvery: 0.16, bulletSpeed: 720, size: 7, range: 1500, knock: 80, bounce: 3,
    spreadStill: 2, spreadMove: 9, firePace: 0.7, kick: 20,
  }),
  flamer: weapon({
    name: '화염방사기', note: '짧지만, 닿는 적을 모두 태웁니다.', look: 'flame',
    damage: 2, ammo: 110, fireEvery: 0.035, bulletSpeed: 430, size: 9, range: 210, knock: 10, pierce: 20,
    spreadStill: 9, spreadMove: 14, firePace: 0.65, kick: 10,
  }),
  disc: weapon({
    name: '원반', note: '갔다가 돌아오며 두 번 벱니다.', look: 'disc',
    damage: 14, ammo: 10, fireEvery: 0.38, bulletSpeed: 760, size: 11, range: 380, knock: 60, pierce: 20, returns: true,
    spreadStill: 0, spreadMove: 5, firePace: 0.85, kick: 0,
  }),
  tesla: weapon({
    name: '전격총', note: '맞은 적에게서 옆의 적으로 옮겨붙습니다.', look: 'bolt',
    damage: 9, ammo: 18, fireEvery: 0.2, bulletSpeed: 1300, size: 6, range: 520, knock: 30, chain: 3,
    spreadStill: 3, spreadMove: 9, firePace: 0.7, kick: 20,
  }),
};
const WEAPON_IDS = Object.keys(WEAPONS);

const WEAPON_KNOBS = [
  { title: '기본', knobs: [
    { key: 'damage', label: '위력', min: 1, max: 100, step: 1, tip: '탄 하나가 깎는 체력입니다. 총잡이의 체력이 20입니다.' },
    { key: 'ammo', label: '탄약', min: 1, max: 200, step: 1, tip: '다 쏘면 본 게임에서는 다른 무기로 바뀝니다.' },
    { key: 'fireEvery', label: '연사 간격 (초)', min: 0.03, max: 1.5, step: 0.005, tip: '한 발 쏜 뒤 다음 발까지 기다리는 시간입니다.' },
    { key: 'pellets', label: '한 번에 나가는 수', min: 1, max: 16, step: 1, tip: '방아쇠 한 번에 탄이 이만큼 나갑니다. 탄약은 하나만 줄어듭니다.' },
  ] },
  { title: '탄', knobs: [
    { key: 'bulletSpeed', label: '탄속', min: 100, max: 3000, step: 10, tip: '초당 날아가는 거리입니다. 방의 짧은 변이 640입니다.' },
    { key: 'size', label: '탄 크기', min: 2, max: 24, step: 1, tip: '탄의 반지름입니다. 클수록 잘 맞습니다.' },
    { key: 'range', label: '사거리', min: 80, max: 1600, step: 10, tip: '이만큼 날아가면 사라집니다. 바닥의 호가 그 거리입니다.' },
    { key: 'knock', label: '밀어내기', min: 0, max: 800, step: 10, tip: '맞은 적이 뒤로 밀리는 세기입니다. 큰 적은 덜 밀립니다.' },
  ] },
  { title: '조준', knobs: [
    { key: 'spreadStill', label: '탄퍼짐: 정지 (도)', min: 0, max: 90, step: 0.5, tip: '서서 쏠 때 좌우로 빗나가는 최대 각도입니다.' },
    { key: 'spreadMove', label: '탄퍼짐: 이동 (도)', min: 0, max: 90, step: 0.5, tip: '움직이며 쏠 때 좌우로 빗나가는 최대 각도입니다.' },
    { key: 'spreadTime', label: '탄퍼짐 변화 시간 (초)', min: 0, max: 2, step: 0.05, tip: '멈춘 뒤 조준이 다 모이기까지 걸리는 시간입니다.' },
    { key: 'firePace', label: '연사 중 이동 속도 (배)', min: 0, max: 1, step: 0.05, tip: '쏘는 동안의 걸음입니다. 1이면 느려지지 않습니다.' },
    { key: 'kick', label: '반동', min: 0, max: 600, step: 10, tip: '쏠 때 내가 뒤로 밀리는 세기입니다.' },
  ] },
  { title: '특수', knobs: [
    { key: 'pierce', label: '관통', min: 0, max: 20, step: 1, tip: '적을 이만큼 뚫고 지나갑니다. 방패도 뚫습니다.' },
    { key: 'bounce', label: '튕김', min: 0, max: 10, step: 1, tip: '벽이나 엄폐물, 방패에 이만큼 튕깁니다.' },
    { key: 'homing', label: '유도 (도/초)', min: 0, max: 720, step: 10, tip: '가까운 적 쪽으로 1초에 이만큼 방향을 틉니다.' },
    { key: 'blast', label: '폭발 반경', min: 0, max: 240, step: 5, tip: '닿은 자리에서 터집니다. 가운데일수록 아픕니다.' },
    { key: 'chain', label: '연쇄', min: 0, max: 8, step: 1, tip: '맞은 적에게서 가까운 다른 적으로 이만큼 옮겨붙습니다.' },
    { key: 'returns', label: '되돌아옴', tip: '사거리 끝에서 손으로 돌아오며, 길 위의 적을 다시 벱니다.' },
  ] },
  { title: '본 게임', knobs: [
    { key: 'pool', label: '본 게임에서 나옴', tip: '끄면 이 무기는 본 게임에서 뽑히지 않습니다.' },
  ] },
];

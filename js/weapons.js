// 무기. 같은 종류끼리는 같은 부품(값)으로 만들어지고, 값의 조합이 곧 그 무기의 성격입니다. 무기 연구실의 슬라이더가 이 값들을 바로 바꿉니다

/* 종류(kind)는 넷입니다.
     thrown 손에 든 것을 던집니다. 맞으면 한 번에 쓰러지지만, 하나뿐이고(표창만 셋) 멀리 가지 못합니다. 빗나가면 바닥에 남습니다 (js/litter.js). 의자만 기절시킵니다
     swung  손에 쥐고 휘두릅니다. 앞에 있는 적을 모두 때립니다. 맞힌 횟수만 세어, 다 쓰면 부러집니다. 헛치면 줄지 않습니다
     shot   활처럼 날아가는 것을 쏩니다
     gun    총. 날아가는 시간 없이 겨눈 곳에 즉시 맞습니다 (js/rays.js)
   look은 날아가는 모양입니다 (js/draw.js의 SHOTS).
   그 밖의 값은 아래 WEAPON_KNOBS에 하나씩 설명이 있습니다. 그 무기에 없는 값은 슬라이더도 나오지 않습니다. */
const shot = values => ({ kind: 'shot', pool: true, stun: 0, kick: 0, pellets: 1, spreadTime: 0.3, pierce: 0, bounce: 0, homing: 0, blast: 0, returns: false, ...values });
const thrown = values => ({ ...shot(values), kind: 'thrown' });
const swung = values => ({ kind: 'swung', pool: true, ...values });
const gun = values => ({ kind: 'gun', pool: true, stun: 0, pellets: 1, spreadTime: 0.3, pierce: 0, bounce: 0, blast: 0, ...values });
const WEAPONS = {
  knife: thrown({
    name: '식칼', note: '빠르고 곧게 날아갑니다.', look: 'knife',
    damage: 100, ammo: 1, fireEvery: 0.35, bulletSpeed: 950, size: 7, range: 300, knock: 120,
    spreadStill: 0, spreadMove: 4, firePace: 0.9,
  }),
  spear: thrown({
    name: '창', note: '꾹 눌러 힘을 모았다가, 떼면 던집니다.', look: 'spear',
    damage: 100, ammo: 1, fireEvery: 0.3, bulletSpeed: 1150, size: 7, range: 340, knock: 220, draw: 0.5,
    spreadStill: 0, spreadMove: 5, firePace: 0.7,
  }),
  bow: shot({
    name: '활', note: '꾹 눌러 당겼다가, 떼면 쏩니다. 던지는 무기보다 멀리 갑니다.', look: 'arrow',
    damage: 16, ammo: 4, fireEvery: 0.25, draw: 0.55, bulletSpeed: 900, size: 5, range: 900, knock: 130,
    spreadStill: 0, spreadMove: 6, firePace: 0.6,
  }),
  shuriken: thrown({
    name: '표창', note: '세 개를 겹쳐 쥐고, 하나씩 빠르게 던집니다.', look: 'star',
    damage: 100, ammo: 3, fireEvery: 0.2, bulletSpeed: 740, size: 7, range: 320, knock: 40,
    spreadStill: 2, spreadMove: 7, firePace: 0.9,
  }),
  bat: swung({
    name: '몽둥이', note: '크게 휘둘러 앞의 적을 모두 기절시키고 부러집니다.',
    damage: 0, ammo: 1, fireEvery: 0.5, range: 70, arc: 130, knock: 380, stun: 2.5, firePace: 0.7,
  }),
  katana: swung({
    name: '일본도', note: '앞의 적을 모두 벱니다. 몇 번 베면 부러집니다.',
    damage: 100, ammo: 4, fireEvery: 0.5, range: 80, arc: 110, knock: 90, stun: 0, firePace: 0.8,
  }),
  chair: thrown({
    name: '의자', note: '한 명에게 부딪혀 박살 납니다. 죽지는 않고 기절합니다.', look: 'chair',
    damage: 0, ammo: 1, fireEvery: 0.7, bulletSpeed: 560, size: 24, range: 210, knock: 400, stun: 2.5, breaks: true,
    spreadStill: 0, spreadMove: 4, firePace: 0.6,
  }),
  pistol: gun({
    name: '자동권총', note: '가볍고 빠릅니다. 한 발에 한 명입니다.',
    damage: 20, ammo: 5, fireEvery: 0.28, range: 900, knock: 120,
    spreadStill: 0.5, spreadMove: 6, firePace: 0.75, kick: 30,
  }),
  revolver: gun({
    name: '리볼버', note: '자동권총과 같지만, 연달아 쏘기는 느립니다.',
    damage: 20, ammo: 5, fireEvery: 0.55, range: 900, knock: 120,
    spreadStill: 0.5, spreadMove: 6, firePace: 0.75, kick: 40,
  }),
  machinegun: gun({
    name: '기관총', note: '쏟아붓습니다. 멈춰 서서 쏘면 모입니다.',
    damage: 10, ammo: 15, fireEvery: 0.075, range: 850, knock: 60,
    spreadStill: 2.5, spreadMove: 13, firePace: 0.5, kick: 14,
  }),
  shotgun: gun({
    name: '산탄총', note: '가까우면 무엇이든 쓰러집니다.',
    damage: 10, ammo: 2, fireEvery: 0.7, pellets: 9, range: 360, knock: 80,
    spreadStill: 12, spreadMove: 17, firePace: 0.6, kick: 200,
  }),
  sniper: gun({
    name: '저격총', note: '줄지어 선 적을 한 번에 꿰뚫습니다.',
    damage: 100, ammo: 2, fireEvery: 0.9, range: 1600, knock: 340, pierce: 6,
    spreadStill: 0, spreadMove: 10, spreadTime: 0.45, firePace: 0.3, kick: 220,
  }),
};
const WEAPON_IDS = Object.keys(WEAPONS);
const BARE = { kind: 'bare', name: '빈손', ammo: 0, range: 0, spreadStill: 0, spreadMove: 0, spreadTime: 0.3, firePace: 1 };   // player.gun이 ''일 때

const WEAPON_KNOBS = [
  { title: '기본', knobs: [
    { key: 'damage', label: '위력', min: 0, max: 100, step: 1, tip: '한 번 맞을 때 깎이는 체력입니다. 적은 대부분 체력이 10이라, 10이면 한 번에 쓰러집니다.' },
    { key: 'ammo', label: '탄약, 개수', min: 1, max: 200, step: 1, tip: '다 쓰면 본 게임에서는 빈손이 됩니다.' },
    { key: 'fireEvery', label: '공격 간격 (초)', min: 0.03, max: 1.5, step: 0.005, tip: '한 번 공격한 뒤 다음 공격까지 기다리는 시간입니다.' },
    { key: 'draw', label: '당기는 시간 (초)', min: 0.1, max: 2, step: 0.05, tip: '꾹 눌러 끝까지 당기는 데 걸리는 시간입니다. 덜 당기고 떼면 짧고 느리게 날아갑니다.' },
    { key: 'pellets', label: '한 번에 나가는 수', min: 1, max: 16, step: 1, tip: '방아쇠 한 번에 탄이 이만큼 나갑니다. 탄약은 하나만 줄어듭니다.' },
  ] },
  { title: '날아가기', knobs: [
    { key: 'bulletSpeed', label: '탄속', min: 100, max: 3000, step: 10, tip: '초당 날아가는 거리입니다. 방의 짧은 변이 640입니다.' },
    { key: 'size', label: '탄 크기', min: 2, max: 24, step: 1, tip: '탄의 반지름입니다. 클수록 잘 맞습니다.' },
    { key: 'range', label: '사거리', min: 40, max: 1600, step: 10, tip: '이만큼까지 닿습니다. 바닥의 호가 그 거리입니다.' },
    { key: 'arc', label: '휘두르는 각도 (도)', min: 20, max: 360, step: 5, tip: '앞쪽으로 이 각도 안에 있는 적이 모두 맞습니다.' },
    { key: 'knock', label: '밀어내기', min: 0, max: 800, step: 10, tip: '맞은 적이 뒤로 밀리는 세기입니다. 큰 적은 덜 밀립니다.' },
  ] },
  { title: '조준', knobs: [
    { key: 'spreadStill', label: '탄퍼짐: 정지 (도)', min: 0, max: 90, step: 0.5, tip: '서서 쏠 때 좌우로 빗나가는 최대 각도입니다.' },
    { key: 'spreadMove', label: '탄퍼짐: 이동 (도)', min: 0, max: 90, step: 0.5, tip: '움직이며 쏠 때 좌우로 빗나가는 최대 각도입니다.' },
    { key: 'spreadTime', label: '탄퍼짐 변화 시간 (초)', min: 0, max: 2, step: 0.05, tip: '멈춘 뒤 조준이 다 모이기까지 걸리는 시간입니다.' },
    { key: 'firePace', label: '공격 중 이동 속도 (배)', min: 0, max: 1, step: 0.05, tip: '공격하는 동안의 걸음입니다. 1이면 느려지지 않습니다.' },
    { key: 'kick', label: '반동', min: 0, max: 600, step: 10, tip: '쏠 때 내가 뒤로 밀리는 세기입니다.' },
  ] },
  { title: '특수', knobs: [
    { key: 'stun', label: '기절 시간 (초)', min: 0, max: 5, step: 0.1, tip: '맞은 적이 이만큼 아무것도 못 합니다.' },
    { key: 'pierce', label: '관통', min: 0, max: 20, step: 1, tip: '적을 이만큼 뚫고 지나갑니다.' },
    { key: 'bounce', label: '튕김', min: 0, max: 10, step: 1, tip: '벽이나 엄폐물에 이만큼 튕깁니다.' },
    { key: 'homing', label: '유도 (도/초)', min: 0, max: 720, step: 10, tip: '가까운 적 쪽으로 1초에 이만큼 방향을 틉니다.' },
    { key: 'blast', label: '폭발 반경', min: 0, max: 240, step: 5, tip: '닿은 자리에서 터집니다. 가운데일수록 아픕니다.' },
    { key: 'returns', label: '되돌아옴', tip: '사거리 끝에서 손으로 돌아오며, 길 위의 적을 다시 벱니다.' },
  ] },
  { title: '본 게임', knobs: [
    { key: 'pool', label: '본 게임에서 나옴', tip: '끄면 본 게임의 방에 놓이지 않습니다. 적이 든 것은 그대로 빼앗을 수 있습니다.' },
  ] },
];

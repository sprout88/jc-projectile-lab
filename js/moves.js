// 제압 동작: 붙잡은 다음 끝내기까지, 두 사람이 맞물려 움직이는 짧은 연속 동작들. 언제 무엇을 쓰는지는 js/clinch.js가 고릅니다

/* 동작은 박자의 목록이고, 박자는 [걸리는 시간, 나의 자세, 상대의 자세, 끝에 생기는 일, 내가 내딛는 거리]입니다.
     나      thrust 무기를 내민 거리, turn 무기를 옆으로 돌린 각도, left·right 두 팔(1 앞으로 뻗음, -1 뒤로 당김), hands 두 팔 모두, bend 숙인 정도, lean 옆으로 기울인 정도, twist 몸을 튼 각도, low 바닥에 누운 정도
             적지 않은 것은 0으로 돌아갑니다
     상대    gap 나와의 거리, side 내 정면에서 옆으로 돌아간 각도, twist 보는 쪽(π 나를 봄, 0 등을 보임), bend 숙인 정도, low 바닥에 누운 정도(0~1), turn 무기 든 팔이 돌아간 각도
             적지 않은 것은 그대로입니다
     생기는 일   hit 때림, slam 벽이나 바닥에 부딪힘, crack 팔이 꺾임, end 마무리, break 관절을 꺾어 마무리
   c는 상황입니다: near 바짝 붙은 거리, room 상대의 등 뒤로 벽까지 남은 거리, step 탁자 앞까지 내가 내디딜 거리 */
const PI = Math.PI;

/* 암바. 나는 드러누워 두 다리로 가슴을 누르고, 상대의 팔을 끌어안아 꺾습니다. side는 잡힌 팔(-1 왼쪽, 1 오른쪽)입니다. */
const BAR_ME = { arms: [[[4, -13], [-7, -5]], [[4, 13], [-7, 5]]], legs: [[[-23, -8], [-40, -10]], [[-23, 8], [-40, 8]]], head: [19, 0] };
const barred = side => {
  const caught = [[7, 19 * side], [6, 35 * side]], loose = [[14, -16 * side], [5, -24 * side]];
  return { arms: side < 0 ? [caught, loose] : [loose, caught], legs: [[[-21, -9], [-30, -4]], [[-20, 10], [-31, 13]]], head: [18, -3 * side], slide: 0, spin: 0 };
};
const ARMBAR = c => {
  const side = c.twist < PI ? 1 : -1, twist = side > 0 ? PI / 2 : PI * 1.5;
  return Object.assign([
    [0.14, { hands: 1, bend: 1 }, { gap: 44 }],
    [0.2, { hands: 1, low: 1 }, { gap: 42, twist }],
    [0.24, { low: 1, lean: 0.3 }, { gap: 40 }],
    [0.08, { low: 1 }, { gap: 46 }, 'break'],
  ], { pose: barred(side) });
};
const MOVES = {
  shoot: {
    front: [
      () => [                                 // 총으로 턱을 쳐 돌려놓고, 당겨 쏨
        [0.11, { thrust: 15, turn: 0.7, right: 0.6 }, { twist: PI + 0.9 }, 'hit'],
        [0.15, { thrust: -7, right: 1 }, { twist: PI + 0.2, bend: 0.8 }],
        [0.09, { thrust: 2, right: 1 }, { bend: 0.3 }, 'end'],
      ],
      c => [                                  // 업어쳐 바닥에 꽂고, 내려다보며 쏨
        [0.13, { hands: 1, bend: 0.7, twist: 0.5 }, { side: 0.6, gap: c.near - 8, bend: 1, twist: PI - 0.5 }],
        [0.17, { hands: 0.8, bend: 0.9, twist: 1.7 }, { side: 2, gap: c.near + 6, twist: 1.6, low: 1 }, 'slam'],
        [0.15, { thrust: -6, twist: 2 }, {}],
        [0.06, { thrust: 1, twist: 2 }, {}, 'end'],
      ],
      () => [                                 // 배를 차 숙이게 하고, 뒤통수에 쏨
        [0.1, { right: 1, thrust: -8, bend: -0.4 }, { bend: 1 }, 'hit'],
        [0.14, { right: 0.5, thrust: 4, turn: 0.5 }, { side: -0.35, twist: PI + 0.5 }],
        [0.09, { right: 0.6, thrust: 7 }, {}, 'end'],
      ],
    ],
    counter: [() => [                         // 날아온 팔을 걷어 내고 옆구리에 바로
      [0.11, { right: 1, thrust: -6, twist: 0.4 }, { side: 0.6, twist: PI + 0.8, bend: 0.5 }, 'hit'],
      [0.08, { right: 0.7, thrust: 4, twist: 0.6 }, {}, 'end'],
    ]],
    behind: [() => [[0.1, { right: 1, thrust: -6 }, { bend: -0.4 }], [0.08, { right: 1, thrust: 2 }, {}, 'end']]],
  },

  stab: {
    front: [
      () => [                                 // 팔을 막고 옆구리, 그리고 가슴
        [0.1, { right: 1, thrust: -10 }, { twist: PI - 0.6 }, 'hit'],
        [0.08, { right: 0.9, thrust: 13, turn: 0.4 }, { bend: 0.8 }, 'hit'],
        [0.12, { right: 1, thrust: -10 }, { twist: PI }],
        [0.07, { right: 0.8, thrust: 16 }, { bend: 0.3 }, 'end'],
      ],
      c => [                                  // 팔을 감아 등 뒤로 돌아가서 그음
        [0.13, { right: 1, twist: -0.3 }, { twist: PI + 1.2, side: 0.3 }, 'hit'],
        [0.15, { right: 1, thrust: 6, turn: 1.1 }, { twist: TAU, side: 0, gap: c.near - 6, bend: -0.6 }],
        [0.1, { right: 1, thrust: 8, turn: -0.9 }, {}, 'end'],
      ],
      c => [                                  // 다리를 걸어 눕히고 내리꽂음
        [0.12, { hands: 1, bend: 0.4 }, { bend: -1, side: -0.3 }],
        [0.14, { hands: 0.7, bend: 0.8, thrust: -8 }, { low: 1, twist: 0.3, gap: c.near + 8, side: 0 }, 'slam'],
        [0.13, { thrust: 14, bend: 1 }, {}, 'end'],
      ],
    ],
    counter: [() => [                         // 흘려보내며 스치듯 찌름
      [0.11, { right: 1, thrust: -8, twist: 0.4 }, { side: 0.8, twist: PI + 1.1, bend: 0.5 }],
      [0.08, { right: 0.6, thrust: 15, twist: 0.8 }, {}, 'end'],
    ]],
    behind: [() => [[0.1, { right: 1, thrust: 4, turn: 1 }, { bend: -0.6 }], [0.09, { right: 1, thrust: 8, turn: -0.9 }, {}, 'end']]],
  },

  bare: {
    front: [
      () => [                                 // 명치, 턱, 그리고 목
        [0.09, { left: 1, right: -0.7 }, { bend: 0.9 }, 'hit'],
        [0.1, { left: -0.6, right: 1 }, { bend: -0.7, twist: PI + 0.5 }, 'hit'],
        [0.13, { hands: 1 }, { bend: 0.4, twist: PI + 0.2 }],
        [0.1, { hands: 1, twist: -0.5 }, { twist: PI + 2 }, 'end'],
      ],
      c => [                                  // 업어쳐 꽂고 짓밟음
        [0.13, { hands: 1, bend: 0.7, twist: 0.5 }, { side: 0.6, gap: c.near - 8, bend: 1, twist: PI - 0.5 }],
        [0.17, { hands: 0.8, bend: 0.9, twist: 1.7 }, { side: 2, gap: c.near + 4, twist: 1.6, low: 1 }, 'slam'],
        [0.17, { left: -0.8, right: -0.4, twist: 2 }, {}],
        [0.07, { left: 1, bend: 1, twist: 2 }, {}, 'end'],
      ],
    ],
    counter: [() => [                         // 주먹을 흘리고 팔을 꺾어 목까지
      [0.11, { right: 1, twist: 0.4 }, { side: 0.6, twist: PI + 1, bend: 0.8 }, 'hit'],
      [0.12, { hands: 1, twist: 0.3 }, { twist: TAU, side: 0.3, bend: -0.4 }, 'end'],
    ]],
    behind: [
      () => [[0.12, { hands: 1 }, { bend: -0.5 }], [0.1, { hands: 1, twist: -0.5 }, { twist: 1.3 }, 'end']],
      c => [                                  // 뒤에서 목을 감아 조르며 주저앉음
        [0.13, { hands: 1, bend: 0.5 }, { gap: c.near - 15, twist: 0, bend: -0.7 }],
        [0.2, { hands: 1, bend: 0.2, lean: 0.4 }, { twist: 0.25 }],
        [0.2, { hands: 1, bend: -0.2, lean: -0.4 }, { twist: -0.2, bend: -1 }],
        [0.12, { hands: 0.7, bend: 0.7 }, { twist: 0, bend: 0.3 }, 'end'],
      ],
      c => [                                  // 팔을 등 뒤로 꺾고, 앞으로 메다꽂음
        [0.12, { right: 1, left: 0.6 }, { bend: 1, twist: 0.4 }],
        [0.1, { hands: 1, bend: 0.4 }, { bend: 1.3 }, 'crack'],
        [0.16, { hands: 0.8, bend: 1 }, { gap: c.near + 8, low: 1, twist: 0 }, 'slam'],
        [0.12, { left: 1, bend: 0.8 }, {}, 'end'],
      ],
    ],
  },

  take: {                                     // 빈손으로 무기를 든 적을 상대할 때. 마무리는 빼앗은 무기로 합니다
    front: [
      () => [                                 // 손목을 꺾고, 팔꿈치로 치고, 빼앗음
        [0.13, { right: 1 }, { twist: PI + 0.8, bend: 0.4 }],
        [0.1, { right: 1, left: 1 }, { bend: -0.8 }, 'hit'],
        [0.13, { hands: 1, twist: -0.3 }, { twist: PI + 0.3 }, 'end'],
      ],
      () => [                                 // 옆으로 비켜서며 무기 끝을 상대 쪽으로 돌려, 손가락째 비틀어 뺌
        [0.1, { right: 1, lean: 0.8, twist: 0.2 }, { side: 0.35, turn: 1.3 }],
        [0.12, { hands: 1, twist: 0.3 }, { turn: 2.7, bend: 0.5 }, 'crack'],
        [0.12, { left: -0.8, right: 1 }, { bend: -0.6, twist: PI + 0.4 }, 'end'],
      ],
      c => [                                  // 팔꿈치를 겨드랑이에 끼우고 꺾음
        [0.13, { hands: 1, twist: 0.5 }, { side: 0.5, twist: PI - 1.4, bend: 0.5, turn: 0.3, gap: c.near - 8 }],
        [0.15, { hands: 1, bend: 0.9, twist: 0.3 }, { bend: 1.4 }, 'crack'],
        [0.12, { left: 1, right: 0.4, bend: 0.3 }, { bend: 0.4, twist: PI - 0.5 }, 'end'],
      ],
    ],
    counter: [() => [                         // 덤벼드는 힘을 그대로 돌려, 제 무기에 쓰러지게 함
      [0.12, { right: 1, left: 0.5, twist: 0.4 }, { side: 0.5, twist: PI + 1, bend: 0.6 }, 'hit'],
      [0.12, { hands: 1, twist: 0.4 }, { side: 0.3, twist: PI + 0.2, bend: 1 }, 'end'],
    ]],
    behind: [
      () => [[0.12, { hands: 1 }, { bend: 0.6 }], [0.1, { hands: 1 }, { twist: 0.6 }, 'end']],
      () => [                                 // 무기 든 팔을 등 뒤로 꺾어 올림
        [0.13, { right: 1, left: 0.6 }, { bend: 0.9, turn: 2.2 }],
        [0.11, { hands: 1, bend: 0.4 }, { bend: 1.3, turn: 2.9 }, 'crack'],
        [0.1, { hands: 0.8 }, { bend: 0.6 }, 'end'],
      ],
    ],
  },
};
/* 둘레의 것을 쓰는 동작은 손에 든 것과 상관없이 같고, 마지막 한 박자만 다릅니다. */
const FINAL = { shoot: { thrust: 2, right: 0.8 }, stab: { thrust: 15, right: 0.6 }, bare: { left: 1, right: 0.3, bend: 0.6 }, take: { hands: 1 } };
const PULL = { shoot: { thrust: -7, right: 1 }, stab: { thrust: -10, right: 1 }, bare: { left: -0.8, right: 1 }, take: { right: 1 } };
const AROUND = {
  wall: (c, kind) => [                        // 벽에 처박고 끝냄
    [0.12, { hands: 1, bend: 0.5 }, { gap: c.near + c.room, twist: PI, side: 0, bend: -0.6 }, 'slam', 0],
    [0.14, PULL[kind], { gap: c.near, bend: 0.7 }, '', c.room],
    [0.08, FINAL[kind], { bend: 0 }, 'end'],
  ],
  table: (c, kind) => [                       // 탁자 위로 메다꽂고 끝냄
    [0.1, { hands: 1 }, { bend: 0.8, side: 0, gap: c.near - 4 }],
    [0.14, { hands: 0.9, bend: 0.8 }, { gap: BODY + 18, low: 1, twist: 0.2 }, 'slam', c.step],
    [0.14, { ...PULL[kind], bend: 0.4 }, {}],
    [0.07, { ...FINAL[kind], bend: 0.6 }, {}, 'end'],
  ],
  ground: (c, kind) => [                      // 이미 쓰러져 있으면 내려다보며 끝냄
    [0.13, { ...PULL[kind], bend: 0.4 }, { low: 1 }],
    [0.07, { ...FINAL[kind], bend: 0.7 }, {}, 'end'],
  ],
};

const MY_POSE = { thrust: 0, turn: 0, left: 0, right: 0, hands: 0, bend: 0, lean: 0, kick: 0, twist: 0, low: 0 };
const ease = (from, to, t) => Object.fromEntries(Object.keys(from).map(key => [key, mix(from[key], to[key] ?? from[key], t)]));

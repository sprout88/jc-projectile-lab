// 효과음

/* ───────── 소리 ─────────
   음원 파일 없이 Web Audio로 그때그때 만들어 냅니다.
   브라우저는 첫 클릭이나 키 입력 뒤에야 소리를 허용하므로, 그때 wakeAudio로 준비합니다. */
const SOUND_KEY = 'jc-projectile-lab.muted';
const VOLUME = 0.5;                           // 전체 음량 (0~1)
const ROOM = 0.22;                            // 방의 울림이 섞이는 양 (0~1)
let audio = null, master = null, hiss = null, muted = false;
let drift = 1;                                 // 같은 소리도 칠 때마다 높이가 조금씩 다릅니다
try { muted = localStorage.getItem(SOUND_KEY) === '1'; } catch {}

function wakeAudio() {
  if (!audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    buildMixer(new Ctx());
  }
  if (audio.state === 'suspended') audio.resume();
}

function buildMixer(ctx) {
  audio = ctx;
  hiss = makeNoise(1, () => 1);
  master = audio.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  const press = audio.createDynamicsCompressor();   // 여럿이 한꺼번에 울려도 찢어지지 않게 누릅니다
  press.connect(audio.destination);
  master.connect(press);
  // 작은 방의 짧고 어두운 울림입니다. 소리들이 한 공간에서 나는 것처럼 묶어 줍니다.
  const room = audio.createConvolver(), dark = audio.createBiquadFilter(), wet = audio.createGain();
  room.buffer = makeNoise(0.6, k => (1 - k) ** 5);
  dark.frequency.value = 2200;
  wet.gain.value = ROOM;
  master.connect(room).connect(dark).connect(wet).connect(press);
}

function makeNoise(seconds, shape) {
  const buffer = audio.createBuffer(1, Math.round(audio.sampleRate * seconds), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / data.length);
  return buffer;
}

// rise초 동안 차올랐다가 duration이 끝날 때까지 잦아드는 음량 조절기입니다.
function swell(volume, duration, delay, rise) {
  const gain = audio.createGain(), t = audio.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  gain.connect(master);
  return gain;
}

/* ── 재료 ──
   전자음처럼 들리지 않도록 square나 sawtooth 파형은 쓰지 않고, 음이 크게 미끄러지지도 않습니다. */

// 공기: 걸러 낸 잡음입니다. 화약, 바람, 부스러기를 맡습니다.
function air(duration, pitch, volume, { to = pitch, kind = 'lowpass', q = 0.7, rise = 0.002, delay = 0 } = {}) {
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), t = audio.currentTime + delay;
  source.buffer = hiss;
  source.loop = true;
  filter.type = kind;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(pitch * drift, t);
  filter.frequency.exponentialRampToValueAtTime(to * drift, t + duration);
  source.connect(filter).connect(swell(volume, duration, delay, rise));
  source.start(t, Math.random() * 0.9);
  source.stop(t + duration);
}

function hum(pitch, to, duration, volume, delay, rise) {
  const osc = audio.createOscillator(), t = audio.currentTime + delay;
  osc.frequency.setValueAtTime(pitch * drift, t);
  osc.frequency.exponentialRampToValueAtTime(to * drift, t + duration);
  osc.connect(swell(volume, duration, delay, rise));
  osc.start(t);
  osc.stop(t + duration);
}

// 몸통: 가슴께에서 울리는 낮은 쿵 소리입니다.
const thump = (pitch, duration, volume, delay = 0) => hum(pitch, pitch * 0.6, duration, volume, delay, 0.004);

// 물체: 부딪친 것이 제 몸으로 우는 소리입니다. 배음이 어긋나 있어 음정이 아니라 재질로 들립니다.
const METAL = [1, 1.51, 2.32, 3.17], WOOD = [1, 1.83, 2.71];
const knock = (body, pitch, duration, volume, delay = 0) => body.forEach((ratio, i) =>
  hum(pitch * ratio, pitch * ratio, duration / (1 + i * 0.6), volume / (1 + i), delay, 0.001));

// 걸쇠: 총의 쇠붙이가 짧게 맞물리는 소리입니다.
function latch(pitch, volume, delay = 0) {
  air(0.025, pitch * 2.5, volume, { kind: 'bandpass', delay });
  knock(METAL, pitch, 0.035, volume * 0.3, delay);
}

const VOICES = {                              // 무기마다 다른 발사음
  pistol() { air(0.03, 5000, 0.5); air(0.17, 1500, 0.7, { to: 300 }); thump(120, 0.12, 0.5); },
  revolver() { air(0.03, 4600, 0.5); air(0.2, 1350, 0.72, { to: 270 }); thump(110, 0.13, 0.52); latch(620, 0.18, 0.3); },   // 끝에 공이치기가 다시 젖혀지는 소리
  knife() { air(0.1, 2600, 0.3, { to: 1500, kind: 'bandpass', rise: 0.02 }); },
  spear() { air(0.16, 1500, 0.4, { to: 900, kind: 'bandpass', rise: 0.03 }); },
  bat() { air(0.2, 700, 0.6, { to: 1100, kind: 'bandpass', rise: 0.06 }); },
  katana() { air(0.16, 2400, 0.4, { to: 3400, kind: 'bandpass', q: 1.6, rise: 0.04 }); },
  chair() { air(0.26, 500, 0.7, { to: 800, kind: 'bandpass', rise: 0.08 }); },
  bow() { thump(150, 0.09, 0.4); knock(WOOD, 190, 0.07, 0.2); air(0.2, 2200, 0.25, { to: 1200, kind: 'bandpass', rise: 0.02 }); },
  shuriken() { air(0.13, 3000, 0.35, { to: 2200, kind: 'bandpass', q: 2, rise: 0.02 }); },
};
const THUDS = {                               // 던진 무기가 부딪히는 소리, 그리고 주먹(fist)과 메다꽂는 소리(slam)
  fist() { thump(105, 0.09, 0.6); air(0.04, 900, 0.35, { to: 400 }); },
  slam() { thump(65, 0.22, 0.95); knock(WOOD, 130, 0.09, 0.35); air(0.14, 500, 0.45, { to: 160 }); },
  knife() { air(0.05, 1800, 0.4, { to: 700 }); thump(110, 0.06, 0.3); },
  spear() { air(0.06, 1300, 0.5, { to: 500 }); thump(100, 0.09, 0.4); },
  bat() { knock(WOOD, 170, 0.1, 0.5); thump(90, 0.14, 0.7); },
  katana() { air(0.09, 3200, 0.45, { to: 900 }); air(0.14, 1100, 0.35, { to: 400, delay: 0.02 }); thump(100, 0.08, 0.35); },
  chair() { for (const d of [0, 0.03, 0.08]) { knock(WOOD, 240 - d * 900, 0.09, 0.4 - d * 3, d); air(0.06, 1400, 0.4 - d * 3, { kind: 'bandpass', delay: d }); } thump(80, 0.18, 0.7); },
};
const sound = {
  shot(id) { VOICES[id](); },
  thud(id) { THUDS[id]?.(); },
  swing() { VOICES.bat(); },
  roll() { air(0.3, 420, 0.5, { to: 260, rise: 0.05 }); thump(80, 0.1, 0.4, 0.1); thump(70, 0.12, 0.35, 0.3); },   // 옷자락이 쓸리고 어깨와 발이 닿음
  parry() { knock(WOOD, 520, 0.05, 0.6); knock(WOOD, 780, 0.03, 0.3, 0.012); air(0.05, 2600, 0.35, { kind: 'bandpass' }); },   // 팔뚝으로 쳐냄
  block() { knock(WOOD, 150, 0.06, 0.4); thump(120, 0.07, 0.4); },                       // 막음
  broken() { thump(58, 0.3, 0.8); air(0.3, 420, 0.45, { to: 140 }); },                   // 자세가 무너져 휘청임
  slip() { air(0.16, 500, 0.35, { to: 900, rise: 0.05 }); },                             // 옷자락만 스침
  punch() { air(0.1, 900, 0.45, { to: 1300, kind: 'bandpass', rise: 0.03 }); },
  grip() { thump(85, 0.2, 0.7); air(0.16, 600, 0.6, { to: 250 }); },                      // 붙잡힘
  snap() { knock(WOOD, 420, 0.05, 0.5); air(0.05, 2200, 0.4, { kind: 'bandpass' }); thump(90, 0.12, 0.5, 0.05); },   // 목이나 팔이 꺾임
  enemyShot(big) { air(0.025, 4000, 0.3); air(big ? 0.35 : 0.15, 1300, big ? 0.7 : 0.5, { to: 240 }); thump(100, 0.12, 0.4); },
  wound() { air(0.05, 700, 0.35); knock(WOOD, 150, 0.05, 0.12); },                       // 적이 맞았지만 버팀
  kill() {                                                                               // 쓰러지고, 부스러기가 흩어짐
    air(0.2, 900, 0.55, { to: 110 });
    thump(95, 0.16, 0.45);
    air(0.16, 1800, 0.16, { to: 900, kind: 'bandpass', rise: 0.03, delay: 0.04 });
  },
  boom(r) { air(0.05, 3500, 0.6); air(0.5 + r / 300, 800, 1, { to: 70 }); thump(70, 0.5, 0.9); },   // 폭발. 클수록 깁니다
  ping() { air(0.02, 2500, 0.2, { kind: 'bandpass' }); knock(WOOD, 340, 0.05, 0.12); },  // 튕김
  crack() { for (const d of [0, 0.03, 0.075]) air(0.07, 1300 - d * 6000, 0.6 - d * 4, { kind: 'bandpass', q: 1.2, delay: d }); thump(110, 0.1, 0.25); },   // 엄폐물이나 미사일이 부서짐
  hurt() { air(0.14, 500, 0.8, { to: 200 }); thump(90, 0.22, 0.7); },
  fall() { thump(75, 0.4, 0.45); air(0.9, 500, 0.4, { to: 90 }); thump(60, 0.35, 0.3, 0.28); },
  dash() { air(0.24, 500, 0.6, { to: 850, kind: 'bandpass', rise: 0.07 }); },
  drawn() { knock(WOOD, 260, 0.05, 0.16); },                                            // 활을 끝까지 당김
  aim() { latch(900, 0.6); },
  grab() { air(0.07, 900, 0.3); latch(480, 0.4, 0.05); },
  reload() { latch(520, 0.35); air(0.1, 1500, 0.16, { kind: 'bandpass', rise: 0.03, delay: 0.05 }); },
  ready() { latch(640, 0.35); latch(430, 0.5, 0.07); },
  wave() { thump(80, 0.5, 0.5); air(0.3, 300, 0.4, { to: 90 }); },                       // 북
  clear() { air(0.5, 700, 0.25, { kind: 'bandpass', rise: 0.2 }); thump(90, 0.3, 0.35); },
  won() { [131, 196, 247, 294].forEach((f, i) => hum(f, f, 2.2, 0.12 - i * 0.02, i * 0.03, 0.05)); thump(65, 0.6, 0.3); },   // 낮고 긴 화음 한 번
  lost() { [98, 117, 147].forEach((f, i) => hum(f, f * 0.98, 1.8, 0.12 - i * 0.025, 0.1, 0.12)); thump(55, 0.8, 0.45); },
  click() { latch(500, 0.5); },
};
const lately = {};                            // 같은 소리가 한꺼번에 겹치면 하나만 냅니다
for (const [name, play] of Object.entries(sound)) sound[name] = (...args) => {
  if (!audio || muted || audio.currentTime - (lately[name] ?? -1) < 0.028) return;
  lately[name] = audio.currentTime;
  drift = 0.94 + Math.random() * 0.12;
  play(...args);
};

function setMuted(on) {
  muted = on;
  if (master) master.gain.value = on ? 0 : VOLUME;
  try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch {}
  for (const b of document.querySelectorAll('[data-act=sound]')) b.textContent = on ? '소리 꺼짐' : '소리 켜짐';
}
addEventListener('pointerdown', wakeAudio, true);
addEventListener('keydown', wakeAudio, true);

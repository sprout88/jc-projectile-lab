// 효과음

/* ───────── 소리 ─────────
   음원 파일 없이 Web Audio로 그때그때 만들어 냅니다.
   브라우저는 첫 클릭이나 키 입력 뒤에야 소리를 허용하므로, 그때 wakeAudio로 준비합니다. */
const SOUND_KEY = 'jc-projectile-lab.muted';
const VOLUME = 0.45;                          // 전체 음량 (0~1)
let audio = null, master = null, hiss = null, muted = false;
try { muted = localStorage.getItem(SOUND_KEY) === '1'; } catch {}

function wakeAudio() {
  if (!audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio = new Ctx();
    master = audio.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    master.connect(audio.createDynamicsCompressor()).connect(audio.destination);   // 여럿이 한꺼번에 울려도 찢어지지 않게 누릅니다
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);   // 1초짜리 잡음
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (audio.state === 'suspended') audio.resume();
}

// volume에서 시작해 duration초 동안 잦아드는 음량 조절기입니다.
function fadeOut(volume, duration, delay) {
  const gain = audio.createGain(), t = audio.currentTime + delay;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  gain.connect(master);
  return gain;
}

// 걸러 낸 잡음입니다. 총소리와 부서지는 소리의 거친 부분을 맡습니다.
function noise(duration, pitch, volume, kind = 'lowpass', to = pitch) {
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), t = audio.currentTime;
  source.buffer = hiss;
  filter.type = kind;
  filter.frequency.setValueAtTime(pitch, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + duration);
  source.connect(filter).connect(fadeOut(volume, duration, 0));
  source.start(t, Math.random() * 0.5, duration);
}

// from에서 to로 미끄러지는 음입니다.
function tone(from, to, duration, volume, wave = 'triangle', delay = 0) {
  const osc = audio.createOscillator(), t = audio.currentTime + delay;
  osc.type = wave;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  osc.connect(fadeOut(volume, duration, delay));
  osc.start(t);
  osc.stop(t + duration);
}
const chord = (notes, gap, duration, volume, wave) => notes.forEach((f, i) => tone(f, f, duration, volume, wave, i * gap));

const VOICES = {                              // 무기마다 다른 발사음
  pistol() { noise(0.12, 2400, 0.6); tone(200, 60, 0.1, 0.4); },
  machinegun() { noise(0.06, 2800, 0.4); tone(170, 70, 0.05, 0.25); },
  shotgun() { noise(0.3, 1500, 0.9, 'lowpass', 300); tone(130, 38, 0.22, 0.7); },
  sniper() { noise(0.45, 5000, 0.7, 'lowpass', 400); tone(900, 60, 0.22, 0.4, 'sawtooth'); },
  rocket() { noise(0.5, 400, 0.8, 'bandpass', 1400); tone(90, 220, 0.35, 0.3, 'sawtooth'); },
  seeker() { tone(500, 1200, 0.14, 0.16, 'square'); noise(0.1, 1800, 0.25); },
  bouncer() { tone(760, 260, 0.11, 0.25, 'square'); },
  flamer() { noise(0.16, 700, 0.4, 'bandpass', 300); },
  disc() { tone(320, 680, 0.16, 0.3); noise(0.14, 1600, 0.3, 'bandpass', 3200); },
  tesla() { tone(1500, 200, 0.12, 0.2, 'sawtooth'); noise(0.08, 4200, 0.35, 'highpass'); },
};
const sound = {
  shot(id) { VOICES[id](); },
  enemyShot(big) { noise(0.12, big ? 700 : 1300, 0.4); tone(big ? 90 : 150, 45, 0.12, 0.3); },
  wound() { noise(0.06, 900, 0.3, 'bandpass'); },                                        // 적이 맞았지만 버팀
  kill(big) { noise(big ? 0.9 : 0.24, big ? 700 : 1300, big ? 1 : 0.5, 'lowpass', 120); tone(big ? 300 : 620, big ? 30 : 120, big ? 0.9 : 0.18, 0.3, 'square'); },
  boom(r) { noise(0.35 + r / 400, 900, 0.9, 'lowpass', 80); tone(120, 28, 0.4, 0.8); },  // 폭발. 클수록 깁니다
  wall() { noise(0.04, 3500, 0.15, 'highpass'); },
  ping() { tone(1300, 900, 0.07, 0.16); },                                               // 튕김
  clang() { tone(1900, 1500, 0.12, 0.16, 'square'); noise(0.05, 5000, 0.2, 'highpass'); },   // 방패에 막힘
  crack() { noise(0.2, 1400, 0.5, 'bandpass', 300); },                                   // 엄폐물이나 미사일이 부서짐
  zap() { tone(2200, 400, 0.08, 0.14, 'sawtooth'); },
  hurt() { noise(0.18, 700, 0.6); tone(240, 80, 0.2, 0.4, 'sawtooth'); },
  fall() { tone(280, 40, 0.8, 0.45, 'sawtooth'); },
  step() { noise(0.05, 420, 0.12); },
  dash() { noise(0.16, 500, 0.5, 'bandpass', 1800); },
  land(big) { noise(big ? 0.4 : 0.1, big ? 300 : 500, big ? 0.9 : 0.25); },
  aim() { tone(1700, 1700, 0.05, 0.1, 'square'); },
  fuse() { chord([900, 900, 1100], 0.09, 0.05, 0.14, 'square'); },
  tick(i) { tone(420 + i * 45, 420 + i * 45, 0.035, 0.16, 'square'); },                  // 룰렛이 한 칸 넘어감. 갈수록 높아집니다
  grab() { chord([660, 990], 0.05, 0.1, 0.2, 'square'); },
  reload() { noise(0.05, 2600, 0.25, 'highpass'); tone(300, 220, 0.06, 0.2, 'square'); },
  ready() { noise(0.04, 3000, 0.3, 'highpass'); tone(420, 560, 0.06, 0.22, 'square'); },
  wave(boss) { boss ? chord([110, 110, 82], 0.22, 0.3, 0.4, 'sawtooth') : chord([330, 440, 660], 0.07, 0.14, 0.18, 'square'); },
  clear() { chord([523, 659, 784], 0.07, 0.16, 0.2); },
  won() { chord([523, 659, 784, 1047, 784, 1047], 0.11, 0.26, 0.28); },
  lost() { chord([392, 330, 262, 196], 0.16, 0.3, 0.28); },
  hover() { tone(1100, 1100, 0.018, 0.05, 'square'); },
  click() { tone(520, 900, 0.07, 0.16, 'square'); },
  slide() { noise(0.26, 300, 0.4, 'bandpass', 2400); },                                  // 화면이 닫힘
  stamp() { noise(0.12, 500, 0.8); tone(110, 50, 0.14, 0.6); },
};
const lately = {};                            // 같은 소리가 한꺼번에 겹치면 하나만 냅니다
for (const [name, play] of Object.entries(sound)) sound[name] = (...args) => {
  if (!audio || muted || audio.currentTime - (lately[name] ?? -1) < 0.028) return;
  lately[name] = audio.currentTime;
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

// 화면 크기와 루프, 그리고 시작

// 짧은 변이 언제나 500이 되도록 배율을 맞춥니다. 크기가 바뀌면 나와 있던 것들도 같은 비율의 자리로 옮깁니다.
function resize() {
  const { width, height } = $('stage').getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(width, height) / SHORT_SIDE, dpr = Math.min(2, devicePixelRatio || 1);
  const kx = width / scale / world.w, ky = height / scale / world.h;
  if (kx === 1 && ky === 1 && world.scale === scale && world.dpr === dpr) return;
  Object.assign(world, { w: width / scale, h: height / scale, scale, dpr });
  for (const o of [player, ...enemies, ...covers, ...bullets, ...corpses, ...litter, ...props]) { o.x *= kx; o.y *= ky; }
  if (plan && walls.length) buildHouse(plan);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
}
new ResizeObserver(() => { resize(); draw(); }).observe($('stage'));

let before = 0;
function frame(now) {
  requestAnimationFrame(frame);               // 먼저 예약해 두면, 이번 장면에서 무슨 일이 생겨도 다음 장면이 이어집니다
  const real = clamp((now - before) / 1000, 0, 0.05);
  before = now;
  moveCamera(real);
  runTweens('ui', real);
  if (!paused && !frozenByPanel()) for (let rest = real * RULES.pace * slow.k; rest > 1e-6; rest -= 1 / 60) update(Math.min(rest, 1 / 60));
  draw(real);
  drawIcons();
  drawPlate();
  hud();
}

setMuted(muted);
setNight(recall('jc-projectile-lab.night') === '1');
addEventListener('hashchange', () => { const name = location.hash.slice(1); if (ROOMS[name] && name !== scene) go(name); });

// 문을 닫은 채로 시작해서, 글꼴이 오면 엽니다. 오지 않아도 1초 반 뒤에는 엽니다.
Promise.race([document.fonts.ready, wait(1500)]).catch(() => {}).then(() => {
  const asked = location.hash.slice(1);
  enter(ROOMS[asked] ? asked : 'weapons');
  requestAnimationFrame(frame);
  openShutter();
});

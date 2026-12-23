// 화면 크기와 루프, 그리고 시작

// 짧은 변이 언제나 640이 되도록 배율을 맞춥니다. 크기가 바뀌면 나와 있던 것들도 같은 비율의 자리로 옮깁니다.
function resize() {
  const { width, height } = $('stage').getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(width, height) / SHORT_SIDE, dpr = Math.min(2, devicePixelRatio || 1);
  const kx = width / scale / world.w, ky = height / scale / world.h;
  if (kx === 1 && ky === 1 && world.scale === scale && world.dpr === dpr) return;
  Object.assign(world, { w: width / scale, h: height / scale, scale, dpr });
  for (const o of [player, ...player.scarf, ...enemies, ...covers, ...bullets]) { o.x *= kx; o.y *= ky; }
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  resizeGround(canvas.width, canvas.height);
}
new ResizeObserver(() => { resize(); draw(); }).observe($('stage'));

let before = 0;
function frame(now) {
  requestAnimationFrame(frame);               // 먼저 예약해 두면, 이번 장면에서 무슨 일이 생겨도 다음 장면이 이어집니다
  const real = clamp((now - before) / 1000, 0, 0.05);
  before = now;
  runTweens('ui', real);
  if (!room.backdrop && !paused) {
    if (hold > 0) hold -= real;               // 큰 타격 뒤의 짧은 멈춤
    else for (let left = real * RULES.pace * slow.k; left > 1e-6; left -= 1 / 60) update(Math.min(left, 1 / 60));
  }
  draw(real);
  drawIcons();
  drawPlate(real);
  hud();
}

setMuted(muted);
setNight(recall('jc-projectile-lab.night') === '1');
addEventListener('hashchange', () => { const name = location.hash.slice(1); if (ROOMS[name] && name !== scene) go(name); });

// 문을 닫은 채로 시작해서, 글꼴이 오면 엽니다. 오지 않아도 1초 반 뒤에는 엽니다.
const glyphs = '0123456789+!격파연속체력대장표적' + WEAPON_IDS.map(id => WEAPONS[id].name).join('');   // 캔버스에 쓰는 글자
Promise.race([Promise.all([document.fonts.ready, document.fonts.load(`20px ${DISPLAY}`, glyphs)]), wait(1500)]).catch(() => {}).then(() => {
  const asked = location.hash.slice(1);
  enter(asked !== 'game' && ROOMS[asked] ? asked : 'title');
  requestAnimationFrame(frame);
  openShutter();
});

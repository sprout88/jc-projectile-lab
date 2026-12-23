// 카메라: 둘러보는 동안에는 방 전체를 보여 주고, 싸움이 시작되면 다가와 나를 따라다닙니다. 본 게임과, 끌어서 제압을 켠 적 연구실에서만 움직입니다

const cam = { k: 1, x: 0, y: 0 };             // 확대 배율과, 화면 가운데에 놓인 자리
const closeUp = () => scene === 'game' || (scene === 'enemies' && lab.hands) ? RULES.zoom : 1;

// 배율이 k일 때, 방 밖이 보이지 않으면서 나를 가장 가운데에 두는 자리
function frameOn(o, k) {
  const w = world.w / k / 2, h = world.h / k / 2;
  return { x: clamp(o.x, w, world.w - w), y: clamp(o.y, h, world.h - h) };
}
function moveCamera(dt, snap = calm.matches) {
  const goal = scene === 'game' && battle.standing ? 1 : closeUp();
  cam.k = snap ? goal : mix(cam.k, goal, easeTo(dt, 5));
  if (Math.abs(cam.k - goal) < 0.001) cam.k = goal;
  const to = frameOn(player, cam.k), rate = snap ? 1 : easeTo(dt, 9);
  Object.assign(cam, frameOn({ x: mix(cam.x, to.x, rate), y: mix(cam.y, to.y, rate) }, cam.k));
  point();
}

// 화면의 자리(확대하지 않은 게임 단위)를 방 안의 자리로 바꿉니다.
const toRoom = p => ({ x: cam.x + (p.x - world.w / 2) / cam.k, y: cam.y + (p.y - world.h / 2) / cam.k });
function point() { if (pointer.seen) Object.assign(pointer, toRoom(pointer.at)); }   // 카메라가 움직이면 마우스가 가리키는 자리도 달라집니다

// 다가간 화면 안에 o가 들어오는지. 보이지 않는 적은 겨누거나 달려들지 않습니다.
function onScreen(o) {
  const k = closeUp(), c = frameOn(player, k);
  return Math.abs(o.x - c.x) < world.w / k / 2 - 8 && Math.abs(o.y - c.y) < world.h / k / 2 - 8;
}

// game2.js — механики снежков v2: серия, ветер, щит лопатой, прыжки подарка,
// прогрессия золотой снежинки, звёздочки ×2, сугробы с сюрпризом.
// Подключается после основного скрипта index.html — тот же realm, видит его глобалы.
// Промах = прилипший шар; попадание = onGiftHit; множители — только через setMultiplier.

// --- АССЕТЫ (запекаются один раз, вне покадрового цикла) ---
document.head.insertAdjacentHTML('beforeend', '<style>' + [
  '#cmb-badge{position:fixed;z-index:70;background:rgba(26,15,46,.78);color:#fff;font:600 13px system-ui;padding:4px 10px;border-radius:999px;pointer-events:none;opacity:0;transition:opacity .3s}',
  '#cmb-badge.on{opacity:1}',
  '#gift-cutout.rb-on .gift-ring{border-color:#9fdcff;opacity:1!important;box-shadow:0 0 16px rgba(159,220,255,.85)}',
  '#shl-shield{position:absolute;inset:-12%;pointer-events:none;z-index:3;transform-origin:22% 88%;transform:translateY(26%) rotate(7deg);opacity:0;transition:transform .45s ease,opacity .35s ease}',
  '#shl-shield.shl-up{transform:translateY(0) rotate(-4deg);opacity:1}',
  '#shl-shield svg{width:100%;height:100%;display:block}',
  '#wnd-flag{position:fixed;width:128px;z-index:70;pointer-events:none;opacity:0;transition:opacity .4s;--wa:6deg;--wd:1.2s}',
  '#wnd-flag.wnd-on{opacity:1}',
  '#wnd-flag svg{display:block;width:100%;height:auto;transform-origin:9px 14px;animation:wnd-wave var(--wd) ease-in-out infinite}',
  '#wnd-flag.wnd-l svg{animation-name:wnd-wave-l}',
  '@keyframes wnd-wave{0%,100%{transform:skewY(calc(var(--wa) * -1))}50%{transform:skewY(var(--wa))}}',
  '@keyframes wnd-wave-l{0%,100%{transform:scaleX(-1) skewY(calc(var(--wa) * -1))}50%{transform:scaleX(-1) skewY(var(--wa))}}',
  '@media (prefers-reduced-motion: reduce){#shl-shield{transition:none}#wnd-flag svg{animation:none}}'
].join('\n') + '</style>');

const NY_SHOVEL_SVG = '<svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">' +
  '<path d="M38 132 Q36 120 40 108 L46 62" fill="none" stroke="#a97c50" stroke-width="7" stroke-linecap="round"/>' + // черенок
  '<path d="M30 12 Q50 4 70 12 Q78 16 76 30 Q74 44 64 54 Q56 60 50 60 Q42 60 36 52 Q26 42 25 28 Q24 16 30 12 Z" fill="#eef2f8" stroke="#9fa0b8" stroke-width="2.5"/>' + // совок со снегом, рваный край
  '<path d="M31 16 Q42 10 52 14 Q64 18 70 26" fill="none" stroke="#f7f4ee" stroke-width="4" stroke-linecap="round" opacity=".8"/>' + // блик снега
  '<rect x="42" y="104" width="16" height="10" rx="4" fill="#9caf88"/>' + // шалфейная муфта
  '<circle cx="46" cy="24" r="2.2" fill="#b5654a"/><circle cx="58" cy="34" r="2.2" fill="#b5654a"/>' + // кирпичные точки
  '</svg>';
const NY_FLAG_SVG = '<svg viewBox="0 0 64 46" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">' +
  '<line x1="7" y1="4" x2="7" y2="42" stroke="#a97c50" stroke-width="3.4" stroke-linecap="round"/>' + // древко
  '<path d="M9 7 Q36 2 62 8 Q60 15 62 22 Q36 28 9 22 Q11 14.5 9 7 Z" fill="#ffc21a" stroke="#d18f00" stroke-width="1.6"/>' + // жёлто-оранжевый вымпел
  '<text x="36" y="18.5" text-anchor="middle" font-family="Comfortaa,system-ui,sans-serif" font-size="11" font-weight="700" fill="#5b2d00">ветер</text>' + // надпись
  '<circle cx="8" cy="4" r="2.4" fill="#ffd700"/>' + // набалдашник
  '</svg>';
function NY_makeStarSprite() { // пятиконечная звезда: свечение запечено, в кадре только drawImage
  const s = document.createElement('canvas');
  s.width = s.height = 160;
  const c = s.getContext('2d');
  c.translate(80, 80);
  c.shadowColor = 'rgba(255,215,0,0.8)';
  c.shadowBlur = 16;
  const g = c.createRadialGradient(0, 0, 4, 0, 0, 36.8);
  g.addColorStop(0, '#fff8dc');
  g.addColorStop(0.6, '#ffd700');
  g.addColorStop(1, '#e0a000');
  c.fillStyle = g;
  c.strokeStyle = 'rgba(255,255,255,0.9)';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? 36.8 * 0.42 : 36.8;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) c.quadraticCurveTo(Math.cos(a - Math.PI / 10) * r * 0.72, Math.sin(a - Math.PI / 10) * r * 0.72, x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
  c.fill();
  c.stroke();
  return s;
}
const NY_STAR_CANVAS = 160, NY_STAR_UNIT = 36.8;

// --- A: СЕРИЯ + РЕЗИНОВАЯ СЛОЖНОСТЬ + СУГРОБЫ ---
const _ogh = onGiftHit, _sb = stickBall, _cs = clearStuck, _ghr = giftHitRect;
let cmbStreak = 0, cmbMissRow = 0, cmbRubberUntil = 0, cmbBadge = null;
const drf = []; // реестр прилипших шаров (сугробы)
function cmbShow() {
  if (cmbStreak < 2) { cmbBadge.classList.remove('on'); return; }
  cmbBadge.textContent = '🔥 Серия: ' + cmbStreak;
  const r = cannonZone.getBoundingClientRect();
  cmbBadge.style.left = Math.max(8, r.left - 118) + 'px';
  cmbBadge.style.top = Math.max(8, r.top - 36) + 'px';
  cmbBadge.classList.add('on');
}
onGiftHit = function (b) {
  cmbStreak++;
  if (cmbStreak === 3) setMultiplier(1.5, 15000, '🔥 Серия 3 — ×1.5 на 15 секунд!');
  else if (cmbStreak === 5) setMultiplier(2, 15000, '🔥 Серия 5 — ×2 на 15 секунд!');
  else if (cmbStreak === 8) setMultiplier(3, 15000, '🔥 Серия 8 — ×3 на 15 секунд!');
  cmbShow();
  _ogh(b);
};
stickBall = function (b) {
  _sb(b);
  if (b.gold || b.npc) return;
  if (cmbStreak >= 3) showToast('Серия сброшена', 1500); // промах
  cmbStreak = 0;
  cmbShow();
  drf.push(b); // сугроб
  cmbMissRow++;
  if (cmbMissRow >= 3) { // резиновая сложность: после 3 промахов цель на 5с больше
    cmbMissRow = 0;
    cmbRubberUntil = performance.now() + 5000;
    const cut = document.getElementById('gift-cutout');
    if (cut) {
      cut.classList.add('rb-on');
      setTimeout(() => cut.classList.remove('rb-on'), 5000);
    }
    showToast('Цель стала больше — целься! ❄', 2200);
  }
};
clearStuck = function () { _cs(); drf.length = 0; };
giftHitRect = function () { // щит блокирует; масштаб: резинка 1.3, при множителе 0.85
  if (window.__shieldBlocks) return null;
  const t = _ghr();
  if (!t) return null;
  const scale = performance.now() < cmbRubberUntil ? 1.3 : (multiplier() > 1 ? 0.85 : 1);
  return { x: t.x, y: t.y, r: t.r * scale };
};
function drfDig(d) { // раскопать сугроб: конфетти + бонус
  const i = drf.indexOf(d);
  if (i < 0) return;
  drf.splice(i, 1);
  stuckCtx.clearRect(0, 0, viewW, viewH + RESIZE_SLACK);
  for (const o of drf) drawStuckBall(stuckCtx, o, 0.95);
  spawnBurst(d.stickX, d.stickY, ['#fff', '#eef5ff', '#c9d8ff'], 26, 4);
  showToast('❄ Сугроб раскопан!', 2200);
  if (multiplier() === 1) setMultiplier(2, 10000, '×2 на 10 секунд — из сугроба!');
}
document.addEventListener('click', (e) => { // раскопки: capture, чтобы клик не ушёл в лайтбокс
  for (const d of drf) {
    if (d.stickAge < 220) continue; // ещё не запечён
    const dx = e.clientX - d.stickX, dy = e.clientY - d.stickY, rr = Math.max(24, d.r * 1.4);
    if (dx * dx + dy * dy < rr * rr) { e.stopPropagation(); e.preventDefault(); drfDig(d); return; }
  }
}, true);
window.addEventListener('pointermove', (e) => { // курсор-подсказка над сугробом
  let hit = false;
  for (const d of drf) {
    if (d.stickAge < 220) continue;
    const dx = e.clientX - d.stickX, dy = e.clientY - d.stickY, rr = Math.max(24, d.r * 1.4);
    if (dx * dx + dy * dy < rr * rr) { hit = true; break; }
  }
  document.body.style.cursor = hit ? 'pointer' : '';
});
cmbBadge = document.createElement('div');
cmbBadge.id = 'cmb-badge';
cmbBadge.setAttribute('aria-hidden', 'true');
document.body.appendChild(cmbBadge);
window.addEventListener('resize', () => { if (cmbBadge.classList.contains('on')) cmbShow(); });

// --- B: ВЕТЕР + ПРОГРЕССИЯ ЗОЛОТОЙ + ЗВЁЗДОЧКИ ---
const _sgb = spawnGoldBall, _cg = catchGold, _dgb = drawGoldBall;
let wnd = 0, wndUntil = 0, wndLast = 0, wndRAF = 0, wndFlag = null, gldCount = 0, gldLastCatch = 0, strSprite = null;
function wndPlace() { // справа, над пушкой (флаг 128×92)
  const r = cannonZone.getBoundingClientRect();
  wndFlag.style.left = Math.max(8, r.right - 132) + 'px';
  wndFlag.style.top = Math.max(8, r.top - 96) + 'px';
}
function wndTick(now) { // порыв: сила ветра шарам в полёте (не золотым и не npc)
  const k = frameStep(now, wndLast);
  wndLast = now;
  for (const b of snowballs) if (!b.stuck && !b.gold && !b.npc && !b.gone) b.vx += wnd * k;
  if (performance.now() < wndUntil && wnd) {
    wndRAF = requestAnimationFrame(wndTick);
    wndFlag.classList.toggle('wnd-on', !!cannonShown); // пушку скрыли — флаг тоже
  } else {
    wndRAF = 0;
    wnd = 0;
    wndFlag.classList.remove('wnd-on');
  }
}
function wndStart(sec) {
  if (prefersReduced || !cannonShown) return; // порывы только при открытой пушке
  wnd = (Math.random() < 0.5 ? -1 : 1) * (0.008 + Math.random() * 0.014);
  const t = Math.min(1, Math.max(0, (Math.abs(wnd) - 0.008) / 0.014)); // 0..1 сила порыва
  wndFlag.style.setProperty('--wa', (4 + t * 9).toFixed(1) + 'deg'); // амплитуда развевания
  wndFlag.style.setProperty('--wd', (1.5 - t).toFixed(2) + 's'); // слабый машет медленно, сильный — часто
  wndUntil = performance.now() + sec * 1000;
  wndFlag.classList.toggle('wnd-l', wnd < 0); // флаг по направлению ветра
  wndPlace();
  wndFlag.classList.add('wnd-on');
  showToast('🌬 Подул ветер — снежок сносит!', 2400);
  if (!wndRAF) { wndLast = 0; wndRAF = requestAnimationFrame(wndTick); }
}
(function wndLoop() { // порывы каждые 45–90с по 15–20с
  setTimeout(() => {
    if (!document.hidden && !prefersReduced && cannonShown) wndStart(rnd(15, 20));
    wndLoop();
  }, rnd(45000, 90000));
})();
spawnGoldBall = function () { // прогрессия: каждая следующая быстрее и меньше, каждая 3-я — двойная
  _sgb();
  gldCount++;
  const golds = snowballs.filter(b => b.gold && !b.star);
  const g = golds[golds.length - 1];
  if (g) {
    g.vx *= 1 + Math.min(0.6, gldCount * 0.12);
    g.r = Math.max(22, 32 - gldCount * 2);
  }
  if (gldCount % 3 === 0 && g) {
    snowballs.push({
      gold: true, x: g.x < 0 ? window.innerWidth + 70 : -70, y: rnd(window.innerHeight * 0.15, window.innerHeight * 0.6),
      vx: -g.vx, vy: -rnd(0.15, 0.35), r: g.r, rot: rnd(0, 6), spin: (g.vx > 0 ? -1 : 1) * 0.025, age: 0, stuck: false, gone: false
    });
    showToast('Две золотые снежинки! Успей обе — ×7! ✨✨', 3200);
    ensureFx();
  }
};
catchGold = function (g) {
  if (g.star) { // звёздочка: своя награда, оригинал ×5 не трогаем
    g.gone = true;
    spawnBurst(g.x, g.y, ['#fff8dc', '#ffd700', '#fff', '#ffe066'], 36, 5);
    setMultiplier(2, 20000, '✨ Звёздочка — ×2 на 20 секунд!');
    return;
  }
  const dbl = performance.now() - gldLastCatch < 12000;
  _cg(g);
  gldLastCatch = performance.now();
  if (dbl) setMultiplier(7, 45000, '🎉🎉 Двойная снежинка — ×7 на 45 секунд!');
};
drawGoldBall = function (ctx, b) {
  if (!b.star) { _dgb(ctx, b); return; }
  if (!strSprite) strSprite = NY_makeStarSprite();
  const d = NY_STAR_CANVAS * (b.r * 1.15) / NY_STAR_UNIT;
  ctx.globalAlpha = 1;
  ctx.setTransform(fxScale, 0, 0, fxScale, b.x * fxScale, b.y * fxScale);
  ctx.rotate(b.rot);
  ctx.drawImage(strSprite, -d / 2, -d / 2, d, d);
  ctx.setTransform(fxScale, 0, 0, fxScale, 0, 0);
};
function strSpawn() { // медленная большая звёздочка ×2, раз в 20–30с
  if (!document.hidden && !prefersReduced && !couponModal.classList.contains('open') && !snowballs.some(b => b.gold)) {
    const fromLeft = Math.random() < 0.5;
    snowballs.push({
      gold: true, star: true, x: fromLeft ? -60 : window.innerWidth + 60, y: rnd(window.innerHeight * 0.2, window.innerHeight * 0.55),
      vx: (fromLeft ? 1 : -1) * rnd(0.10, 0.16), vy: -rnd(0.08, 0.15), r: 26, rot: rnd(0, 6), spin: (fromLeft ? 1 : -1) * 0.02, age: 0, stuck: false, gone: false
    });
    showToast('✨ Пролетает звёздочка — сбей для ×2!', 2600);
    ensureFx();
  }
  setTimeout(strSpawn, rnd(20, 30) * 1000);
}
setTimeout(strSpawn, 25000);
wndFlag = document.createElement('div');
wndFlag.id = 'wnd-flag';
wndFlag.title = 'Ветер';
wndFlag.setAttribute('aria-hidden', 'true');
wndFlag.innerHTML = NY_FLAG_SVG;
document.body.appendChild(wndFlag);
window.addEventListener('resize', () => { if (wndFlag.classList.contains('wnd-on')) wndPlace(); });

// --- C: ЩИТ ЛОПАТОЙ + ПЕРЕМЕЩЕНИЕ ПОДАРКА ---
let shlNode = null;
function shlEnsure() { // лопата живёт внутри gift-hotspot, переезжает с ним при прыжке
  const hs = document.getElementById('gift-hotspot');
  if (!hs) return null;
  if (!shlNode || shlNode.parentNode !== hs) {
    if (shlNode) shlNode.remove();
    shlNode = document.createElement('div');
    shlNode.id = 'shl-shield';
    shlNode.setAttribute('aria-hidden', 'true');
    shlNode.innerHTML = NY_SHOVEL_SVG;
    hs.appendChild(shlNode);
  }
  return shlNode;
}
function shlRaise() {
  if (customMode || document.hidden || couponModal.classList.contains('open')) return false;
  if (performance.now() < (window.smPauseThrowUntil || 0)) return false; // сдался — не защищает
  const n = shlEnsure();
  if (!n) return false;
  void n.offsetWidth; // перезапуск перехода
  n.classList.add('shl-up');
  window.__shieldBlocks = true;
  smBubble('Щит! Не пробьёшь — лопата!', 2200);
  return true;
}
function shlLower() {
  window.__shieldBlocks = false;
  if (shlNode) shlNode.classList.remove('shl-up');
}
(function shlLoop() {
  setTimeout(() => {
    if (shlRaise()) setTimeout(shlLower, prefersReduced ? 4000 : 6000);
    setTimeout(shlLoop, rnd(25000, 40000));
  }, 20000);
})();
function hopMove() { // главная мишень перелетает на соседнее фото (влево/вправо, всегда в первой десятке)
  if (!cannonShown || customMode || document.hidden || couponModal.classList.contains('open')) return false;
  const top = Math.min(10, photoList.length);
  if (top < 2 || GIFT.photo >= top) return false;
  const newIdx = (GIFT.photo + (Math.random() < 0.5 ? -1 : 1) + top) % top;
  const oldFrame = frames[GIFT.photo], newFrame = frames[newIdx];
  const hs = document.getElementById('gift-hotspot');
  if (!oldFrame || !newFrame || !hs || newFrame === oldFrame) return false;
  const oldImg = oldFrame.querySelector(':scope > img'), newImg = newFrame.querySelector(':scope > img');
  newFrame.appendChild(hs);
  if (oldImg) oldImg.alt = 'Фото ' + (GIFT.photo + 1);
  if (newImg) newImg.alt = 'У украшенной ёлки';
  GIFT.photo = newIdx;
  giftName = photoList[newIdx];
  positionGiftHotspot();
  showToast('🎯 Главная мишень перелетела на соседнее фото!', 2600);
  return true;
}
(function hopLoop() {
  setTimeout(() => {
    setTimeout(hopLoop, hopMove() ? 30000 : 5000);
  }, 30000);
})();

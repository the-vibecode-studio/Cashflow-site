const $ = (selector) => document.querySelector(selector);
const all = (selector) => Array.from(document.querySelectorAll(selector));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

$('#year').textContent = new Date().getFullYear();

const menu = $('#navToggle');
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
}
menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
$('.nav').addEventListener('focusout', event => {
  if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
});

// Draw a ribbon of curves once. The entrance animation moves the whole SVG.
const waves = $('#wave-lines');
for (let i = 0; i < 44; i++) {
  const t = i / 43;
  const line = document.createElementNS(waves.namespaceURI, 'path');
  line.setAttribute('d', `M-20 ${630 + t * 145}
    C340 ${1010 - t * 370}, 480 ${450 + t * 345}, 820 ${555 + t * 150}
    S1190 ${280 + t * 320}, 1460 ${65 + t * 370}`);
  waves.append(line);
}

// The tour is manual until a visitor asks for playback. Preserve elapsed
// time while paused, off screen, or in a background tab.
const stage = $('.tour-stage');
const chapterList = $('.chapters');
const chapters = all('.chapters button');
const screens = all('.screens img');
const playback = $('#playback');
const theme = $('#theme');
const duration = 5200;
let current = 0;
let elapsed = 0;
let playing = false;
let visible = true;
let frame;
let lastTime;

function showScreen(index, direction = 1) {
  elapsed = 0;
  current = (index + screens.length) % screens.length;
  stage.classList.remove('highlight');
  stage.dataset.active = chapters[current].dataset.screen;
  $('.screens').style.setProperty('--direction', direction * 12 + '%');
  screens.forEach((image, i) => {
    const active = i === current;
    image.classList.toggle('current', active);
    image.setAttribute('aria-hidden', !active);
    chapters[i].setAttribute('aria-pressed', active);
  });
  $('.tour-position').textContent = [current + 1, screens.length]
    .map(n => String(n).padStart(2, '0')).join(' / ');
}

function tick(now) {
  elapsed += now - lastTime;
  lastTime = now;
  if (elapsed >= duration) {
    if (current === screens.length - 1) {
      setPlaying(false);
      return;
    }
    showScreen(current + 1);
  }
  if (!reduceMotion.matches) {
    stage.classList.toggle('highlight', elapsed > 1100 && elapsed < duration - 900);
    chapterList.style.setProperty('--progress', elapsed / duration * 100 + '%');
  }
  frame = requestAnimationFrame(tick);
}

function syncTimer() {
  cancelAnimationFrame(frame);
  if (!playing || !visible || document.hidden) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
}

function setPlaying(value) {
  if (elapsed >= duration && value) showScreen(0);
  playing = value;
  playback.setAttribute('aria-label', playing ? 'Pause tour' : 'Play tour');
  playback.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
  if (!playing && (elapsed === 0 || elapsed >= duration)) {
    chapterList.style.removeProperty('--progress');
  }
  if (!playing) stage.classList.remove('highlight');
  syncTimer();
}

function selectScreen(index, direction) {
  showScreen(index, direction);
  setPlaying(false);
}

$('#start-tour').addEventListener('click', () => {
  showScreen(0);
  setPlaying(true);
});
playback.addEventListener('click', () => setPlaying(!playing));
theme.addEventListener('click', () => {
  const dark = stage.classList.toggle('dark');
  theme.setAttribute('aria-pressed', dark);
  theme.title = dark ? 'Preview light mode' : 'Preview dark mode';
  theme.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
  screens.forEach((image, i) => {
    image.src = `assets/screens/${chapters[i].dataset.screen}${dark ? '-dark' : ''}.webp`;
  });
});
$('#prev').addEventListener('click', () => selectScreen(current - 1, -1));
$('#next').addEventListener('click', () => selectScreen(current + 1, 1));
all('[data-screen]').forEach(control => {
  control.addEventListener('click', () => {
    const index = chapters.findIndex(item => item.dataset.screen === control.dataset.screen);
    selectScreen(index, index < current ? -1 : 1);
  });
});
$('#showcase').addEventListener('keydown', event => {
  if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
  event.preventDefault();
  const direction = event.key === 'ArrowRight' ? 1 : -1;
  selectScreen(current + direction, direction);
  if (chapters.includes(event.target)) chapters[current].focus({ preventScroll: true });
});

let touchStart;
stage.addEventListener('touchstart', event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
stage.addEventListener('touchend', event => {
  if (!touchStart) return;
  const dx = touchStart.clientX - event.changedTouches[0].clientX;
  const dy = touchStart.clientY - event.changedTouches[0].clientY;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
    const direction = Math.sign(dx);
    selectScreen(current + direction, direction);
  }
  touchStart = null;
});
reduceMotion.addEventListener('change', () => {
  if (reduceMotion.matches) {
    setPlaying(false);
    chapterList.style.removeProperty('--progress');
  }
});
document.addEventListener('visibilitychange', syncTimer);
showScreen(0);

if ('IntersectionObserver' in window) {
  const tourObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncTimer();
  }, { threshold: .35 });
  tourObserver.observe(stage);

  const entrance = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        entrance.unobserve(entry.target);
      }
    }
  }, { threshold: .12 });
  all('[data-reveal], .tour-stage, .tour-info').forEach(item => entrance.observe(item));

  const nav = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const link = $('.nav-list a[href="#' + entry.target.id + '"]');
      if (entry.isIntersecting) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-22% 0px -77% 0px' });
  all('.nav-list a').forEach(link => nav.observe($(link.hash)));
}

// Build the chart and labels from the same sample amounts.
const donut = $('.donut');
const categories = all('[data-amount]');
const total = categories.reduce((sum, item) => sum + Number(item.dataset.amount), 0);
let angle = 0;
const stops = categories.map((item, index) => {
  const amount = Number(item.dataset.amount);
  const share = amount / total;
  const start = angle;
  angle += 360 * share;
  const middle = (start + angle) / 2;
  function highlight() {
    categories.forEach(button => button.setAttribute('aria-pressed', button === item));
    $('.donut small').textContent = item.textContent;
    $('.donut strong').textContent = '₱' + amount.toLocaleString('en-US');
    $('.donut span').textContent = Math.round(100 * share) + '% of spending';
    donut.style.setProperty('--offset', -middle + 'deg');
  }
  item.addEventListener('click', highlight);
  if (index === 0) highlight();
  return `${item.style.getPropertyValue('--slice')} ${start}deg ${angle}deg`;
});
donut.style.setProperty('--segments', 'conic-gradient(' + stops.join(',') + ')');

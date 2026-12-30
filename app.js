const { Timer, format, minuteAt, point, wedge } = TimerCore;
const $ = id => document.getElementById(id);
const minute = 60_000;
const maxMinutes = 60;
const timer = new Timer(30 * minute);
const picker = $('picker');
const running = $('running');
const dial = $('dial');
const minutes = $('minutes');
const toggle = $('toggle');
const awake = $('awake');
const status = message => { $('status').textContent = message; };

let audio;
let lock;
let requestingLock = false;
let dialPointer = null;

const svgNamespace = 'http://www.w3.org/2000/svg';
for (let i = 0; i < 60; i++) {
  const major = i % 5 === 0;
  const tick = document.createElementNS(svgNamespace, 'line');
  positionTick(tick, i / 60, major ? 130 : 135, 139);
  tick.setAttribute('stroke', major ? '#78b7c8' : '#777');
  tick.setAttribute('stroke-width', major ? 3 : 1);
  $('dialticks').append(tick);

  if (major) {
    const label = document.createElementNS(svgNamespace, 'text');
    const [x, y] = point(i / 60, 112);
    label.setAttribute('x', x);
    label.setAttribute('y', y);
    label.textContent = i === 0 ? '0/60' : i;
    $('dialticks').append(label);

    const countdownTick = document.createElementNS(svgNamespace, 'line');
    positionTick(countdownTick, i / 60, 118, 123);
    $('ticks').append(countdownTick);
  }
}

function positionTick(tick, fraction, inner, outer) {
  const coordinates = [...point(fraction, inner), ...point(fraction, outer)];
  ['x1', 'y1', 'x2', 'y2'].forEach((attribute, i) => tick.setAttribute(attribute, coordinates[i]));
}

function positionHand(hand, fraction, radius) {
  const [x, y] = point(fraction, radius);
  hand.setAttribute('x2', x);
  hand.setAttribute('y2', y);
}

function render(now = Date.now()) {
  const remaining = timer.remaining(now);
  const fraction = Math.min(1, remaining / timer.total);
  $('readout').textContent = format(remaining);
  $('wedge').setAttribute('d', wedge(fraction));
  positionHand($('hand'), fraction);

  let action = 'Start';
  if (timer.end !== null) action = 'Pause';
  else if (remaining > 0 && remaining < timer.total) action = 'Resume';
  toggle.textContent = action;
  toggle.setAttribute('aria-label', action + ' timer');
}

function save() {
  try {
    localStorage.setItem('visual-timer', JSON.stringify({
      total: timer.total,
      left: timer.left,
      end: timer.end,
      screen: running.hidden ? 'picker' : 'running',
      awake: awake.checked
    }));
  } catch {}
}

async function wake() {
  if (!navigator.wakeLock || !awake.checked || timer.end === null || document.hidden || lock || requestingLock) return;
  requestingLock = true;
  try {
    const acquired = await navigator.wakeLock.request('screen');
    if (timer.end === null || !awake.checked || document.hidden) {
      await acquired.release();
      return;
    }
    lock = acquired;
    acquired.addEventListener('release', () => {
      if (lock === acquired) lock = null;
    });
  } catch {
  } finally {
    requestingLock = false;
  }
}

function release() {
  if (lock) {
    lock.release().catch(() => {});
    lock = null;
  }
}

function unlock() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
  } catch {}
}

function alarm() {
  if (!audio) return;
  try {
    audio.resume().catch(() => {});
    const start = audio.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    for (const [index, hz] of notes.entries()) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const time = start + index * 0.19;
      oscillator.type = 'sine';
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.exponentialRampToValueAtTime(0.19, time + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.55);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(time);
      oscillator.stop(time + 0.56);
    }
  } catch {}
}

function showRunning() {
  picker.hidden = true;
  running.hidden = false;
}

function setDuration(value) {
  const chosen = Math.max(1, Math.min(maxMinutes, Math.round(value) || 1));
  timer.set(chosen * minute);
  minutes.value = chosen;
  positionHand($('needle'), chosen / maxMinutes, 105);
  status('Ready');
  save();
  render();
}

function choose(event) {
  const bounds = dial.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  if (Math.hypot(x, y) >= 0.08) setDuration(minuteAt(x, y));
}

dial.addEventListener('pointerdown', event => {
  if (event.button !== 0 || dialPointer !== null) return;
  dial.setPointerCapture(event.pointerId);
  dialPointer = event.pointerId;
  choose(event);
});

dial.addEventListener('pointermove', event => {
  if (event.pointerId === dialPointer) choose(event);
});

dial.addEventListener('lostpointercapture', event => {
  if (event.pointerId === dialPointer) dialPointer = null;
});

function finishIfExpired(now) {
  if (!timer.tick(now)) return false;
  release();
  status('Time is up!');
  alarm();
  return true;
}

function start(now) {
  unlock();
  timer.start(now);
  status('Running');
  wake();
}

$('begin').addEventListener('click', () => {
  setDuration(Number(minutes.value));
  showRunning();
  const now = Date.now();
  start(now);
  save();
  render(now);
});

$('back').addEventListener('click', () => {
  release();
  running.hidden = true;
  picker.hidden = false;
  setDuration(timer.total / minute);
});

minutes.addEventListener('change', () => setDuration(Number(minutes.value)));

toggle.addEventListener('click', () => {
  const now = Date.now();
  if (timer.end === null) {
    start(now);
  } else if (!finishIfExpired(now)) {
    timer.pause(now);
    release();
    status('Paused');
  }
  save();
  render(now);
});

$('reset').addEventListener('click', () => {
  timer.reset();
  release();
  status('Ready');
  save();
  render();
});

awake.addEventListener('change', () => {
  if (awake.checked) wake();
  else release();
  save();
});

function update() {
  const now = Date.now();
  if (finishIfExpired(now)) save();
  render(now);
}

document.addEventListener('visibilitychange', () => {
  update();
  wake();
});

try {
  const saved = JSON.parse(localStorage.getItem('visual-timer'));
  if (saved && Number.isFinite(saved.total) && saved.total >= minute &&
      saved.total <= 180 * minute && Number.isFinite(saved.left)) {
    const end = Number.isFinite(saved.end) ? saved.end : null;
    const left = Math.max(0, Math.min(saved.left, saved.total));
    const showCountdown = saved.screen === 'running' || end !== null ||
      (saved.screen !== 'picker' && left < saved.total);
    timer.set(showCountdown ? saved.total : Math.min(saved.total, maxMinutes * minute));
    if (showCountdown) {
      showRunning();
      timer.left = left;
      timer.end = end;
    }
    minutes.value = Math.min(timer.total / minute, maxMinutes);
    awake.checked = saved.awake !== false;
    if (timer.end !== null) status('Running');
    else if (timer.left === 0) status('Time is up!');
    else if (timer.left < timer.total) status('Paused');
  }
} catch {}

positionHand($('needle'), Number(minutes.value) / maxMinutes, 105);
update();
wake();
setInterval(update, 100);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

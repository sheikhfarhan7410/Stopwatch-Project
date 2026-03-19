/* ═══════════════════════════════════════════════════════════
   STOPWATCH — JavaScript
   Uses performance.now() for drift-free timing.
   requestAnimationFrame drives the display update loop.
   ═══════════════════════════════════════════════════════════ */

/* ─── State Variables ─── */
let startTime = 0;      // performance.now() snapshot when timer last started
let elapsed   = 0;      // ms accumulated across all previous run segments
let rafId     = null;   // requestAnimationFrame handle (null when stopped)
let isRunning = false;  // whether the timer is currently ticking
const laps    = [];     // array of individual lap durations in ms

/* ─── DOM References ─── */
const $main       = document.getElementById('timeMain');
const $ms         = document.getElementById('timeMs');
const $badge      = document.getElementById('lapBadge');
const $btnSP      = document.getElementById('btnStartPause');
const $btnLap     = document.getElementById('btnLap');
const $btnReset   = document.getElementById('btnReset');
const $lapSection = document.getElementById('lapSection');
const $lapList    = document.getElementById('lapList');
const $lapCount   = document.getElementById('lapCount');
const $divider    = document.getElementById('divider');

/* ─────────────────────────────────────
   FORMATTING HELPERS
   ───────────────────────────────────── */

/** Zero-pad a number to 2 digits */
const pad2 = n => String(Math.floor(n)).padStart(2, '0');

/**
 * Convert milliseconds into display strings.
 * @param {number} ms - elapsed milliseconds
 * @returns {{ main: string, ms: string }}
 */
function formatTime(ms) {
  const totalSec = ms / 1000;
  const h  = Math.floor(totalSec / 3600);
  const m  = Math.floor((totalSec % 3600) / 60);
  const s  = Math.floor(totalSec % 60);
  const cs = Math.floor((ms % 1000) / 10);  // centiseconds (0–99)
  return {
    main: `${pad2(h)}:${pad2(m)}:${pad2(s)}`,
    ms:   `.${pad2(cs)}`
  };
}

/* ─────────────────────────────────────
   RENDER LOOP (requestAnimationFrame)
   ───────────────────────────────────── */

/**
 * Called every animation frame while the timer is running.
 * Computes total elapsed time and updates the DOM display.
 */
function tick() {
  const total = elapsed + (performance.now() - startTime);
  const f     = formatTime(total);
  $main.textContent = f.main;
  $ms.textContent   = f.ms;
  rafId = requestAnimationFrame(tick);  // schedule next frame
}

/* ─────────────────────────────────────
   CORE ACTIONS
   ───────────────────────────────────── */

/** Start the timer (or resume after pause) */
function start() {
  if (isRunning) return;          // guard against double-start
  isRunning = true;
  startTime = performance.now();  // record when this segment began
  rafId     = requestAnimationFrame(tick);

  // Update UI
  $main.classList.add('running');
  $btnSP.textContent = 'PAUSE';
  $btnSP.classList.remove('paused');
  $btnLap.disabled   = false;
  $btnReset.disabled = false;
}

/** Pause the timer, preserving elapsed time */
function pause() {
  if (!isRunning) return;
  isRunning = false;
  // Accumulate the time from this segment before stopping
  elapsed += performance.now() - startTime;
  cancelAnimationFrame(rafId);
  rafId = null;

  // Update UI
  $main.classList.remove('running');
  $btnSP.textContent = 'RESUME';
  $btnSP.classList.add('paused');
}

/** Reset everything to initial state */
function reset() {
  isRunning = false;
  elapsed   = 0;
  cancelAnimationFrame(rafId);
  rafId = null;
  laps.length = 0;  // clear lap array

  // Reset display
  $main.textContent = '00:00:00';
  $ms.textContent   = '.00';
  $badge.innerHTML  = '&nbsp;';
  $main.classList.remove('running');

  // Reset buttons
  $btnSP.textContent = 'START';
  $btnSP.classList.remove('paused');
  $btnLap.disabled   = true;
  $btnReset.disabled = true;

  // Clear lap list
  $lapList.innerHTML      = '';
  $lapCount.textContent   = '0 laps';
  $lapSection.classList.remove('visible');
  $divider.style.display  = 'none';
}

/** Record the current time as a new lap */
function recordLap() {
  if (!isRunning) return;  // only allow laps while running

  // Total time since the stopwatch began
  const total = elapsed + (performance.now() - startTime);

  // This lap's duration = total minus all previous lap durations
  const prevSum = laps.reduce((a, b) => a + b, 0);
  laps.push(total - prevSum);

  // Re-render the full lap list (recalculates best/worst)
  renderLaps();

  // Update badge and show the lap section
  $badge.textContent = `LAP ${laps.length}`;
  $lapSection.classList.add('visible');
  $divider.style.display = 'block';
}

/* ─────────────────────────────────────
   LAP LIST RENDERER
   ───────────────────────────────────── */

/**
 * Re-renders the entire lap list from the laps[] array.
 * Highlights the best (fastest) and worst (slowest) laps
 * once there are 2 or more laps recorded.
 */
function renderLaps() {
  if (!laps.length) return;

  // Identify best and worst lap indices
  const minVal   = Math.min(...laps);
  const maxVal   = Math.max(...laps);
  const bestIdx  = laps.indexOf(minVal);
  const worstIdx = laps.indexOf(maxVal);

  $lapList.innerHTML = '';
  $lapCount.textContent = `${laps.length} lap${laps.length !== 1 ? 's' : ''}`;

  // Render newest lap at the top
  for (let i = laps.length - 1; i >= 0; i--) {
    const { main, ms } = formatTime(laps[i]);

    // Calculate delta relative to the previous lap
    let delta = '';
    if (i > 0) {
      const diff = laps[i] - laps[i - 1];
      const sign = diff >= 0 ? '+' : '\u2212';  // + or −
      const { main: dm, ms: dms } = formatTime(Math.abs(diff));
      delta = `${sign}${dm}${dms}`;
    }

    // Build the list item
    const li = document.createElement('li');
    li.className = 'lap-item';

    // Apply best/worst classes only when 2+ laps exist
    if (laps.length >= 2) {
      if (i === bestIdx)  li.classList.add('best');
      if (i === worstIdx) li.classList.add('worst');
    }

    li.innerHTML = `
      <span class="lap-num">LAP ${String(i + 1).padStart(2, '0')}</span>
      <span class="lap-time">${main}${ms}</span>
      <span class="lap-delta">${delta}</span>
    `;
    $lapList.appendChild(li);
  }

  // Keep newest lap visible at the top
  $lapList.scrollTop = 0;
}

/* ─────────────────────────────────────
   EVENT LISTENERS
   ───────────────────────────────────── */

// Button clicks
$btnSP.addEventListener('click',    () => isRunning ? pause() : start());
$btnLap.addEventListener('click',   recordLap);
$btnReset.addEventListener('click', reset);

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  // Avoid double-triggering when a button is already focused
  if (document.activeElement.tagName === 'BUTTON') return;

  if (e.code === 'Space') {
    e.preventDefault();                  // prevent page scroll
    isRunning ? pause() : start();
  }
  if (e.key === 'l' || e.key === 'L') recordLap();
  if (e.key === 'r' || e.key === 'R') reset();
});
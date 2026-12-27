/*
 * GRE flashcards.
 *
 * Scheduling is a small SM-2 variant: each card carries an interval in days and
 * an ease factor, and the grade you give moves both. "Again" sends the card back
 * to the end of this session as well as resetting its interval, because a word
 * you just failed is worth seeing again today, not in a day's time.
 *
 * Progress lives in localStorage. That is per device and per browser - this phone
 * will not know what the laptop learned. It is wrapped in try/catch because
 * private browsing modes throw on write, and a deck that crashes is worse than a
 * deck that forgets.
 */

const STORE_KEY = 'gre-flashcards-v1';
const DAY = 86400000;

const el = (id) => document.getElementById(id);
const ui = {
  card: el('card'), word: el('word'), pos: el('pos'), tierBadge: el('tierBadge'),
  backWord: el('backWord'), meaning: el('meaning'), synonym: el('synonym'),
  example: el('example'), mnemonic: el('mnemonic'),
  moreBtn: el('moreBtn'), extra: el('extra'), backScroll: el('backScroll'),
  position: el('position'), total: el('total'), streak: el('streak'),
  progressFill: el('progressFill'), panel: el('panel'), menuBtn: el('menuBtn'),
  stats: el('stats'), stage: el('stage'), controls: el('controls'),
  empty: el('empty'), emptyMsg: el('emptyMsg'), emptyAction: el('emptyAction'),
};

let deck = [];
let queue = [];
let current = null;
let knownThisSession = 0;
let progress = load();

/*
 * Cards swiped past, most recent last, so a right-swipe can walk back.
 *
 * Swiping is navigation only: it never records a grade. A card you swipe past
 * stays due and comes round again. Grading it because of a flick would quietly
 * corrupt the schedule, and the direction you happened to swipe is no evidence
 * of whether you knew the word.
 */
let seenStack = [];

/** A swipe that springs back also fires a click; this swallows that one. */
let suppressNextClick = false;

/* ---------- storage ---------- */

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(progress));
  } catch {
    // Storage unavailable or full. The session still works; it just won't persist.
  }
}

/** The scheduling record for a word, created on first sight. */
function stateOf(word) {
  if (!progress[word]) progress[word] = { ease: 2.5, interval: 0, due: 0, seen: 0, lapses: 0 };
  return progress[word];
}

/* ---------- scheduling ---------- */

/**
 * Grades: 0 again, 1 hard, 2 good, 3 easy.
 *
 * Intervals are deliberately short at the start - a GRE deck is usually worked
 * over weeks, not years, so the first steps are same-day and next-day rather
 * than SM-2's traditional six-day second step.
 */
function grade(word, g) {
  const s = stateOf(word);
  s.seen++;

  if (g === 0) {
    s.lapses++;
    s.ease = Math.max(1.3, s.ease - 0.2);
    s.interval = 0;
    s.due = Date.now();           // today again
  } else if (g === 1) {
    s.ease = Math.max(1.3, s.ease - 0.15);
    s.interval = s.interval ? Math.max(1, s.interval * 1.2) : 1;
    s.due = Date.now() + s.interval * DAY;
  } else if (g === 2) {
    s.interval = s.interval ? s.interval * s.ease : 1;
    s.due = Date.now() + s.interval * DAY;
  } else {
    s.ease = Math.min(3.2, s.ease + 0.15);
    s.interval = s.interval ? s.interval * s.ease * 1.3 : 3;
    s.due = Date.now() + s.interval * DAY;
  }
  save();
}

/* ---------- deck selection ---------- */

function selectedTiers() {
  return [...document.querySelectorAll('.tier:checked')].map((c) => Number(c.value));
}

function scope() {
  return document.querySelector('input[name="scope"]:checked').value;
}

function buildQueue() {
  const tiers = selectedTiers();
  const now = Date.now();
  let pool = deck.filter((c) => tiers.includes(c.t));

  if (scope() === 'due') pool = pool.filter((c) => (progress[c.w]?.due ?? 0) <= now);
  else if (scope() === 'struggling') {
    pool = pool.filter((c) => (progress[c.w]?.lapses ?? 0) >= 2)
      .sort((a, b) => (progress[b.w].lapses) - (progress[a.w].lapses));
  }

  // New and overdue cards first, then shuffle within that so the order is not
  // alphabetical - seeing abate..austere every session teaches the order, not
  // the words.
  if (scope() !== 'struggling') {
    pool = shuffle(pool);
    pool.sort((a, b) => (progress[a.w]?.seen ?? 0) - (progress[b.w]?.seen ?? 0));
  }
  queue = pool;
  return queue;
}

function shuffle(a) {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ---------- rendering ---------- */

const TIER_LABEL = { 1: 'Tier 1 · all 8', 2: 'Tier 2 · 7 of 8', 3: 'Tier 3 · 6 of 8' };

function render() {
  if (!queue.length) { showEmpty(); return; }
  ui.empty.hidden = true;
  ui.stage.hidden = false;
  ui.controls.hidden = false;

  current = queue[0];
  ui.card.classList.remove('flipped');
  collapseExtra();
  ui.backScroll.scrollTop = 0;

  ui.word.textContent = current.w;
  ui.pos.textContent = current.pos;
  ui.tierBadge.textContent = TIER_LABEL[current.t];
  ui.backWord.textContent = current.w;
  ui.meaning.textContent = current.m;
  ui.synonym.textContent = current.s;
  ui.example.textContent = current.e;
  ui.mnemonic.textContent = current.k;

  ui.position.textContent = String(Math.max(1, total - queue.length + 1));
  ui.total.textContent = String(total);
  ui.progressFill.style.width = `${((total - queue.length) / total) * 100}%`;
  ui.streak.textContent = `${knownThisSession} known`;
}

let total = 0;

function showEmpty() {
  ui.stage.hidden = true;
  ui.controls.hidden = true;
  ui.empty.hidden = false;
  const s = scope();
  ui.emptyMsg.textContent = s === 'due'
    ? 'Nothing is due right now. Come back later, or review every card.'
    : s === 'struggling'
      ? 'No words have tripped you up twice yet. Keep going.'
      : 'No cards match the tiers you have selected.';
  ui.progressFill.style.width = '100%';
}

function collapseExtra() {
  ui.extra.hidden = true;
  ui.moreBtn.hidden = false;
  ui.moreBtn.textContent = 'Show more';
  ui.moreBtn.setAttribute('aria-expanded', 'false');
}

function flip() {
  ui.card.classList.toggle('flipped');
}

/* ---------- moving between cards without grading ---------- */

/** Slide the card out and the next one in, then run the change at the midpoint. */
function slide(direction, change) {
  const out = direction === 'next' ? -1 : 1;
  ui.card.style.transition = 'transform 0.16s ease-in, opacity 0.16s ease-in';
  ui.card.style.transform = `translateX(${out * 60}%)`;
  ui.card.style.opacity = '0';
  setTimeout(() => {
    change();
    ui.card.style.transition = 'none';
    ui.card.style.transform = `translateX(${-out * 40}%)`;
    requestAnimationFrame(() => {
      ui.card.style.transition = 'transform 0.18s ease-out, opacity 0.18s ease-out';
      ui.card.style.transform = 'translateX(0)';
      ui.card.style.opacity = '1';
    });
  }, 160);
}

function nextCard() {
  if (queue.length < 2) return;
  slide('next', () => {
    const card = queue.shift();
    seenStack.push(card);
    queue.push(card);          // stays in rotation; it was never answered
    render();
  });
}

function prevCard() {
  if (!seenStack.length) return;
  slide('prev', () => {
    const card = seenStack.pop();
    const at = queue.lastIndexOf(card);
    if (at !== -1) queue.splice(at, 1);
    queue.unshift(card);
    render();
  });
}

/* ---------- touch gestures ---------- */

let touch = null;

ui.card.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false };
}, { passive: true });

ui.card.addEventListener('touchmove', (e) => {
  if (!touch) return;
  const dx = e.touches[0].clientX - touch.x;
  const dy = e.touches[0].clientY - touch.y;
  // Only claim the gesture once it is clearly horizontal, so that scrolling the
  // back of the card still works.
  if (!touch.moved && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) touch.moved = true;
  if (touch.moved) {
    ui.card.style.transition = 'none';
    ui.card.style.transform = `translateX(${dx}px)`;
    ui.card.style.opacity = String(Math.max(0.45, 1 - Math.abs(dx) / 400));
  }
}, { passive: true });

ui.card.addEventListener('touchend', (e) => {
  if (!touch) return;
  const dx = (e.changedTouches[0]?.clientX ?? touch.x) - touch.x;
  const swiped = touch.moved && Math.abs(dx) > 60;
  const wasDrag = touch.moved;
  touch = null;

  if (swiped) {
    ui.card.style.transform = '';
    ui.card.style.opacity = '';
    if (dx < 0) nextCard(); else prevCard();
    return;
  }
  // Not far enough: spring back. A drag that never became a swipe must not
  // also count as a tap, or every aborted swipe would flip the card.
  ui.card.style.transition = 'transform 0.18s ease-out, opacity 0.18s ease-out';
  ui.card.style.transform = 'translateX(0)';
  ui.card.style.opacity = '1';
  if (wasDrag) suppressNextClick = true;
});

function answer(g) {
  if (!current || !ui.card.classList.contains('flipped')) {
    // Grading before looking is almost always a misfire; flip instead.
    flip();
    return;
  }
  grade(current.w, g);
  if (g >= 2) knownThisSession++;

  // An answered card must not be reachable by swiping back, or a right-swipe
  // would resurrect a card that has already left the queue.
  seenStack = seenStack.filter((c) => c.w !== current.w);

  queue.shift();
  // A failed card comes back near the end of this session, not tomorrow.
  if (g === 0) queue.splice(Math.min(queue.length, 8), 0, current);

  updateStats();
  render();
}

function updateStats() {
  const seen = Object.values(progress).filter((s) => s.seen > 0).length;
  const learned = Object.values(progress).filter((s) => s.interval >= 4).length;
  const shaky = Object.values(progress).filter((s) => s.lapses >= 2).length;
  ui.stats.textContent = `${seen} of ${deck.length} seen · ${learned} with intervals over 4 days · ${shaky} keep slipping`;
}

/* ---------- events ---------- */

ui.card.addEventListener('click', (e) => {
  // "Show more" lives inside the card, so it must not also flip it back.
  if (e.target.closest('#moreBtn')) return;
  // A swipe that sprang back fires a click too; ignore that one.
  if (suppressNextClick) { suppressNextClick = false; return; }
  flip();
});

ui.moreBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const open = ui.extra.hidden === false;
  ui.extra.hidden = open;
  ui.moreBtn.textContent = open ? 'Show more' : 'Show less';
  ui.moreBtn.setAttribute('aria-expanded', String(!open));
  if (!open) ui.backScroll.scrollTop = ui.backScroll.scrollTop + 40;
});

el('againBtn').addEventListener('click', () => answer(0));
el('hardBtn').addEventListener('click', () => answer(1));
el('goodBtn').addEventListener('click', () => answer(2));
el('easyBtn').addEventListener('click', () => answer(3));

document.addEventListener('keydown', (e) => {
  // The target is not always an Element (it can be the document itself), and
  // calling matches() on one of those throws and kills the whole handler.
  if (e.target instanceof Element && e.target.matches('input, button')) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); flip(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); prevCard(); }
  if (e.key === 'ArrowRight') { e.preventDefault(); nextCard(); }
  if (e.key === '1') answer(0);
  if (e.key === '2') answer(1);
  if (e.key === '3') answer(2);
  if (e.key === '4') answer(3);
});

ui.menuBtn.addEventListener('click', () => {
  const open = ui.panel.hidden === false;
  ui.panel.hidden = open;
  ui.menuBtn.setAttribute('aria-expanded', String(!open));
});

for (const input of document.querySelectorAll('.tier, input[name="scope"]')) {
  input.addEventListener('change', () => { restart(); });
}

ui.emptyAction.addEventListener('click', () => {
  document.querySelector('input[name="scope"][value="all"]').checked = true;
  restart();
});

el('resetBtn').addEventListener('click', () => {
  if (!confirm('Delete all progress on this device? This cannot be undone.')) return;
  progress = {};
  save();
  knownThisSession = 0;
  restart();
});

function restart() {
  seenStack = [];
  buildQueue();
  total = queue.length || 1;
  updateStats();
  render();
}

/* ---------- boot ---------- */

fetch('deck.json')
  .then((r) => r.json())
  .then((data) => {
    deck = data;
    restart();
  })
  .catch(() => {
    ui.stage.hidden = true;
    ui.controls.hidden = true;
    ui.empty.hidden = false;
    ui.emptyMsg.textContent = 'Could not load the deck. If you opened this file directly, serve it over http instead.';
    ui.emptyAction.hidden = true;
  });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

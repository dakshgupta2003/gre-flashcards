/*
 * GRE flashcards: one deck of 230 words, swipe to move, tap to flip.
 *
 * No grading and no scheduler. The deck is shuffled once per visit and you walk
 * through it; the order wraps around at both ends, so there is no dead end in
 * either direction.
 */

const el = (id) => document.getElementById(id);
const ui = {
  card: el('card'), word: el('word'), pos: el('pos'),
  backWord: el('backWord'), meaning: el('meaning'), synonym: el('synonym'),
  example: el('example'), mnemonic: el('mnemonic'),
  moreBtn: el('moreBtn'), extra: el('extra'), backScroll: el('backScroll'),
  position: el('position'), total: el('total'),
  shuffleBtn: el('shuffleBtn'), loadError: el('loadError'),
};

let deck = [];
let index = 0;
let animating = false;
/** A swipe that springs back also fires a click; this swallows that one. */
let suppressNextClick = false;

function shuffle(a) {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ---------- rendering ---------- */

function render() {
  const c = deck[index];
  if (!c) return;

  ui.card.classList.remove('flipped');
  collapseExtra();
  ui.backScroll.scrollTop = 0;

  ui.word.textContent = c.w;
  ui.pos.textContent = c.pos;
  ui.backWord.textContent = c.w;
  ui.meaning.textContent = c.m;
  ui.synonym.textContent = c.s;
  ui.example.textContent = c.e;
  ui.mnemonic.textContent = c.k;

  ui.position.textContent = String(index + 1);
  ui.total.textContent = String(deck.length);
}

function collapseExtra() {
  ui.extra.hidden = true;
  ui.moreBtn.textContent = 'Show more';
  ui.moreBtn.setAttribute('aria-expanded', 'false');
}

function flip() {
  ui.card.classList.toggle('flipped');
}

/* ---------- moving between cards ---------- */

/*
 * The slide runs on the Web Animations API rather than on inline styles.
 *
 * Setting style.transition and style.transform in the same block lets the
 * browser collapse both into one frame, so the card jumps to the new word with
 * no visible movement - which is exactly what it did before. animate() is
 * driven by the compositor and cannot be batched away like that.
 */
const EASE_OUT = 'cubic-bezier(0.22, 0.61, 0.36, 1)';

function slide(direction, startOffsetPx = 0) {
  if (animating || deck.length < 2) return;
  animating = true;

  const sign = direction === 'next' ? -1 : 1;
  const width = ui.card.getBoundingClientRect().width || 320;

  const out = ui.card.animate(
    [
      { transform: `translateX(${startOffsetPx}px)`, opacity: 1 },
      { transform: `translateX(${sign * width * 0.75}px)`, opacity: 0 },
    ],
    { duration: 165, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
  );

  out.onfinish = () => {
    index = (index + (direction === 'next' ? 1 : -1) + deck.length) % deck.length;
    render();
    out.cancel();                       // drop the forwards fill before sliding in
    ui.card.style.transform = '';

    const enter = ui.card.animate(
      [
        { transform: `translateX(${-sign * width * 0.55}px)`, opacity: 0 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 210, easing: EASE_OUT },
    );
    enter.onfinish = () => { animating = false; };
    // If the animation is dropped (tab hidden, reduced motion), do not jam.
    enter.oncancel = () => { animating = false; };
  };
}

const nextCard = () => slide('next');
const prevCard = () => slide('prev');

/* ---------- touch ---------- */

let touchState = null;

ui.card.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || animating) return;
  touchState = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, moved: false };
}, { passive: true });

ui.card.addEventListener('touchmove', (e) => {
  if (!touchState) return;
  const dx = e.touches[0].clientX - touchState.x;
  const dy = e.touches[0].clientY - touchState.y;
  // Claim the gesture only once it is clearly horizontal, so the back of the
  // card can still be scrolled.
  if (!touchState.moved && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    touchState.moved = true;
  }
  if (touchState.moved) {
    touchState.dx = dx;
    ui.card.style.transform = `translateX(${dx}px)`;
    ui.card.style.opacity = String(Math.max(0.4, 1 - Math.abs(dx) / 420));
  }
}, { passive: true });

ui.card.addEventListener('touchend', () => {
  if (!touchState) return;
  const { dx, moved } = touchState;
  touchState = null;
  if (!moved) return;

  suppressNextClick = true;             // a drag is never also a tap
  ui.card.style.opacity = '';

  if (Math.abs(dx) > 60) {
    // Carry on from where the finger left the card, so it does not jump back
    // to centre before sliding away.
    ui.card.style.transform = '';
    slide(dx < 0 ? 'next' : 'prev', dx);
    return;
  }

  // Not far enough: spring back to centre.
  const back = ui.card.animate(
    [{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }],
    { duration: 180, easing: EASE_OUT },
  );
  back.onfinish = () => { ui.card.style.transform = ''; };
});

/* ---------- pointer and keyboard ---------- */

ui.card.addEventListener('click', (e) => {
  if (e.target.closest('#moreBtn')) return;
  if (suppressNextClick) { suppressNextClick = false; return; }
  flip();
});

ui.moreBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const open = ui.extra.hidden === false;
  ui.extra.hidden = open;
  ui.moreBtn.textContent = open ? 'Show more' : 'Show less';
  ui.moreBtn.setAttribute('aria-expanded', String(!open));
});

document.addEventListener('keydown', (e) => {
  // The target is not always an Element; calling matches() on one of those
  // throws and would kill every shortcut.
  if (e.target instanceof Element && e.target.matches('input, button')) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); flip(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); prevCard(); }
  if (e.key === 'ArrowRight') { e.preventDefault(); nextCard(); }
});

ui.shuffleBtn.addEventListener('click', () => {
  deck = shuffle(deck);
  index = 0;
  render();
});

/* ---------- boot ---------- */

fetch('deck.json')
  .then((r) => r.json())
  .then((data) => {
    deck = shuffle(data);
    index = 0;
    render();
  })
  .catch(() => {
    ui.loadError.hidden = false;
    ui.loadError.textContent = 'Could not load the deck. If you opened the file directly, serve it over http instead.';
  });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// Everything drawn with HTML: title, heads-up display and dialogs.

const $ = (id) => document.getElementById(id);

export const KEY_LIST = [
  ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>', 'Move'],
  ['Mouse', 'Look (click to capture, or drag)'],
  ['<kbd>Space</kbd>', 'Leap, onto things if possible'],
  ['<kbd>Shift</kbd>', 'Zoomies'],
  ['<kbd>E</kbd> / click', 'Swat'],
  ['Hold <kbd>E</kbd>', 'Push it while staring'],
  ['<kbd>F</kbd>', 'Use: sit, scratch, carry&hellip;'],
  ['<kbd>C</kbd>', 'Loaf (look innocent)'],
  ['<kbd>Q</kbd>', 'Meow'],
  ['Hold <kbd>Tab</kbd>', 'Sniff out your jobs'],
  ['<kbd>H</kbd>', 'Show these keys'],
  ['<kbd>Esc</kbd>', 'Pause'],
];

const keyHtml = () => `<dl>${KEY_LIST.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

/** The title lettering: chunky strokes drawn here, so no font is needed. */
function wordmark() {
  const glyph = {
    T: [60, 'M0 0H60M30 0V100'],
    H: [58, 'M0 0V100M58 0V100M0 50H58'],
    E: [50, 'M50 0H0V100H50M0 49H40'],
    3: [56, 'M3 10Q30 -12 50 12Q62 38 22 47Q66 52 54 85Q34 116 0 90'],
    A: [66, 'M0 100L33 0L66 100M13 66H53'],
    '.': [6, 'M3 98h0.1'],
    M: [72, 'M0 100V0L36 56L72 0V100'],
    S: [56, 'M52 13Q34 -8 13 6Q-6 30 22 46L36 53Q66 68 49 90Q28 112 1 89'],
    I: [8, 'M4 0V100'],
    F: [48, 'M48 0H0V100M0 49H40'],
    ' ': [24, ''],
  };
  const line = (text, x, y, scale, colour, width) => {
    let cursor = 0;
    let paths = '';
    for (const ch of text) {
      const [w, d] = glyph[ch];
      if (d) paths += `<path transform="translate(${cursor} 0)" d="${d}"/>`;
      cursor += w + 24;
    }
    const common = `fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(${x} ${y}) scale(${scale})"`;
    return `<g ${common} stroke="#241a2e" stroke-width="${width + 20}" opacity="0.95"><g transform="translate(0 8)">${paths}</g></g>
      <g ${common} stroke="#241a2e" stroke-width="${width + 14}">${paths}</g>
      <g ${common} stroke="${colour}" stroke-width="${width}">${paths}</g>`;
  };
  return `<svg viewBox="-20 -34 560 340" aria-hidden="true">
    ${line('THE 3 A.M.', 4, 0, 0.8, '#f6ecd6', 17)}
    ${line('SHIFT', 4, 118, 1.62, '#ffb13d', 21)}
    <g transform="translate(445 106) rotate(12)">
      <path d="M0 30L6 0L24 18Q34 15 44 18L62 0L68 30Q76 62 34 64Q-8 62 0 30Z" fill="#241a2e"/>
      <circle cx="21" cy="36" r="6" fill="#d8ea4a"/><circle cx="47" cy="36" r="6" fill="#d8ea4a"/>
      <ellipse cx="21" cy="36" rx="1.8" ry="5.4" fill="#241a2e"/><ellipse cx="47" cy="36" rx="1.8" ry="5.4" fill="#241a2e"/>
    </g>
  </svg>`;
}

export class UI {
  constructor() {
    this.cache = {};
    this.pauseDialog = $('pause');
    this.settingsDialog = $('settings');
    this.reviewDialog = $('review');
    $('wordmark').innerHTML = wordmark();
    $('keys').innerHTML = keyHtml();
    $('pause-keys').innerHTML = keyHtml();
    this.bannerTimer = null;

    for (const dialog of [this.pauseDialog, this.settingsDialog, this.reviewDialog]) {
      dialog.addEventListener('keydown', (e) => this.arrowFocus(dialog, e));
    }
    // The review is not dismissable: Escape must not skip it.
    this.reviewDialog.addEventListener('cancel', (e) => e.preventDefault());
    this.reviewDialog.addEventListener('close', () => {
      if (this.reviewOpen) this.reviewDialog.showModal();
    });
  }

  /** Arrow keys and W/S walk between the controls of a dialog. */
  arrowFocus(dialog, e) {
    const range = e.target.matches?.('input[type="range"], select');
    const next = ['ArrowDown', 'KeyS'].includes(e.code) || (!range && ['ArrowRight', 'KeyD'].includes(e.code));
    const prev = ['ArrowUp', 'KeyW'].includes(e.code) || (!range && ['ArrowLeft', 'KeyA'].includes(e.code));
    if (!next && !prev) return;
    if (range && (e.code === 'ArrowDown' || e.code === 'ArrowUp') && e.target.matches('select')) return;
    const items = [...dialog.querySelectorAll('button:not(:disabled), input, select')];
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    items[(i + (next ? 1 : -1) + items.length) % items.length].focus();
    e.preventDefault();
  }

  set(id, value, apply) {
    if (this.cache[id] === value) return;
    this.cache[id] = value;
    apply($(id), value);
  }

  text(id, value) {
    this.set(id, value, (el, v) => { el.textContent = v; });
  }

  html(id, value) {
    this.set(id, value, (el, v) => { el.innerHTML = v; });
  }

  loaded() {
    $('loading').remove();
  }

  title(show) {
    $('title').hidden = !show;
    if (!show) document.activeElement?.blur?.();
  }

  hud(show) {
    $('hud').hidden = !show;
  }

  order(title, items, foot) {
    this.text('order-title', title);
    const html = items.map((t) => `<li class="${t.done ? 'done' : ''}${t.fresh ? ' fresh' : ''}"><span>${t.text}</span><span>${t.goal > 1 ? `${t.count}/${t.goal}` : ''}</span></li>`).join('');
    this.html('order-list', html);
    this.text('order-foot', foot || '');
  }

  orderStyle(away, faded) {
    this.set('order-style', `${away}${faded}`, () => {
      $('order').classList.toggle('away', away);
      $('order').classList.toggle('faded', faded);
    });
  }

  clock(minutes, late, show) {
    this.set('clock-show', show, () => { $('clock').hidden = !show; });
    const h = Math.floor(minutes / 60), m = Math.floor(minutes % 60);
    this.text('clock-time', `${h}:${String(m).padStart(2, '0')}`);
    this.set('clock-fill', Math.round(((minutes - 180) / 180) * 200), (el, v) => { el.style.width = `${Math.max(0, Math.min(100, v / 2))}%`; });
    this.set('clock-late', late, () => $('clock').classList.toggle('late', late));
  }

  wake(value, label, state) {
    this.set('sleep-fill', Math.round(value), (el, v) => { el.style.width = `${Math.min(100, v)}%`; });
    this.text('sleep-label', label);
    this.set('sleep-state', state, () => { $('sleep').className = state; });
  }

  score(value) {
    this.set('score-value', Math.round(value), (el, v) => {
      el.textContent = v.toLocaleString('en-GB');
      const box = $('score');
      box.classList.remove('pop');
      void box.offsetWidth;
      box.classList.add('pop');
    });
  }

  combo(n) {
    this.text('combo', n > 1 ? `×${n} combo` : '');
  }

  strikes(n) {
    this.text('strikes', n > 0 ? `Caught ${'✕'.repeat(n)}${'·'.repeat(Math.max(0, 3 - n))}` : '');
  }

  zoom(value) {
    this.set('zoom-fill', Math.round(value * 100), (el, v) => { el.style.width = `${v}%`; });
  }

  prompt(html) {
    this.html('prompt', html || '');
  }

  hint(html) {
    this.html('hint', html || '');
  }

  keys(show) {
    this.set('keys-show', show, () => $('keys').classList.toggle('gone', !show));
  }

  banner(title, sub = '', kind = '', seconds = 2.6) {
    const el = $('banner');
    $('banner-title').textContent = title;
    $('banner-sub').textContent = sub;
    el.className = `show ${kind}`;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { el.className = kind; }, seconds * 1000);
  }

  hideBanner() {
    clearTimeout(this.bannerTimer);
    $('banner').className = '';
  }

  flash() {
    const el = $('flash');
    el.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('on')));
  }

  coats(list, current, onPick) {
    const box = $('coats');
    for (const coat of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = coat.name;
      b.setAttribute('aria-label', `${coat.name} coat`);
      b.setAttribute('aria-pressed', String(coat.id === current));
      const marks = coat.pattern === 0 ? `repeating-linear-gradient(115deg, ${coat.base} 0 6px, ${coat.dark} 6px 10px)`
        : coat.pattern === 1 ? `linear-gradient(160deg, ${coat.base} 55%, ${coat.light} 56%)`
          : coat.pattern === 2 ? `conic-gradient(${coat.base} 0 33%, ${coat.dark} 0 62%, ${coat.light} 0)`
            : coat.pattern === 3 ? coat.base
              : `radial-gradient(circle, ${coat.dark} 34%, ${coat.base} 40%)`;
      b.style.background = marks;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        for (const other of box.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === b));
        onPick(coat.id);
        // After a mouse pick, Enter should still mean "clock in".
        if (e.detail) b.blur();
      });
      box.appendChild(b);
    }
  }

  openPause() {
    if (!this.pauseDialog.open) {
      this.pauseDialog.showModal();
      $('btn-resume').focus();
    }
  }

  closePause() {
    if (this.pauseDialog.open) this.pauseDialog.close();
  }

  openSettings() {
    if (!this.settingsDialog.open) this.settingsDialog.showModal();
  }

  closeSettings() {
    if (this.settingsDialog.open) this.settingsDialog.close();
  }

  /** Fill the review dialog and return it, opened. */
  review(html) {
    this.reviewOpen = true;
    this.reviewDialog.innerHTML = html;
    if (!this.reviewDialog.open) this.reviewDialog.showModal();
    this.reviewDialog.scrollTop = 0;
    this.reviewDialog.querySelector('button.primary')?.focus({ preventScroll: true });
    return this.reviewDialog;
  }

  closeReview() {
    this.reviewOpen = false;
    if (this.reviewDialog.open) this.reviewDialog.close();
  }
}

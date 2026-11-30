import { COAT_PALETTES } from './textures.js';
import { HAT_CATALOG } from './cat.js';

export const SAVE_KEY = 'sunbeam_terrace_save_v1';

// Crisp handcrafted inline SVG icon library (zero OS emoji font dependency!)
export const ICONS = {
  fish: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4ea3cf" d="M2 12c3-4.5 8-6 13-3.5l5-3.5v14l-5-3.5C10 18 5 16.5 2 12z"/><circle cx="7.2" cy="11.2" r="1.4" fill="#fffaf0"/><path fill="#f2b838" d="M18.5 8.5l3-2v11l-3-2z"/></svg>`,
  pot: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#d45d3b" d="M8 4h8v2.5c0 .8-.6 1.5-1.2 2C16.8 9.8 18 12.2 18 15c0 3.2-2.2 5.5-6 5.5S6 18.2 6 15c0-2.8 1.2-5.2 3.2-6.5C8.6 8 8 7.3 8 6.5V4z"/><rect x="7" y="3" width="10" height="2" rx="1" fill="#b04628"/><path stroke="#fae8c8" stroke-width="1.5" fill="none" d="M7.5 14h9"/></svg>`,
  mouse: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="15" cy="9" r="3" fill="#e89ba5"/><ellipse cx="12" cy="14" rx="7" ry="5" fill="#9ea6b2"/><circle cx="17.2" cy="13.2" r="1.1" fill="#2b211b"/><path stroke="#e6a92e" stroke-width="2" fill="none" d="M11 9V5m-2 1a2 2 0 1 1 4 0"/></svg>`,
  paw: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="9" r="2.2" fill="#d45d3b"/><circle cx="12" cy="7" r="2.3" fill="#d45d3b"/><circle cx="17" cy="9" r="2.2" fill="#d45d3b"/><path fill="#d45d3b" d="M12 11.5c-3.2 0-5.5 2.4-5 5.2.3 1.8 1.8 2.8 3.6 2.5l1.4-.3 1.4.3c1.8.3 3.3-.7 3.6-2.5.5-2.8-1.8-5.2-5-5.2z"/></svg>`,
  sun: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#f0b429"/><g stroke="#f0b429" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></g></svg>`,
  bell: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#e6a92e" d="M12 3a6 6 0 0 0-6 6v4.5L4 16v1.5h16V16l-2-2.5V9a6 6 0 0 0-6-6z"/><circle cx="12" cy="19.5" r="2" fill="#b07b18"/></svg>`,
  crown: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#f0b429" stroke="#b07b18" stroke-width="1.2" d="M3 18l1.5-10 4.5 4 3-6 3 6 4.5-4L21 18H3z"/></svg>`,
  bolt: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#e89a25" d="M13 2L4.5 13.5H11L10 22l9.5-12H13l0-8z"/></svg>`,
  swat: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#d45d3b" d="M12 3l2.4 5.2L20 7l-3.5 4.8L21 16l-5.8-.5L14 21l-3.2-4.6L5 18l2.2-5.4L3 8.5l5.6.4L12 3z"/></svg>`,
  hat: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="16.5" rx="9" ry="2.6" fill="#e6c470"/><path fill="#d9b259" d="M7 16c.4-4.2 2-7 5-7s4.6 2.8 5 7H7z"/><path fill="#d45d3b" d="M7.3 14.5h9.4v1.8H7.3z"/></svg>`,
};

export const UPGRADE_CATALOG = [
  { id: 'springPaws', name: 'Springy Paws', price: 25, icon: ICONS.paw, desc: 'Higher jumps, longer super-pounces, and extra awning bounce!' },
  { id: 'zoomies', name: 'Zoomies Collar', price: 35, icon: ICONS.bolt, desc: 'Faster gallop sprint with sparkling sunlit paw trails.' },
  { id: 'mightySwat', name: 'Mighty Swat', price: 40, icon: ICONS.swat, desc: 'Send amphorae, mugs, and yarn flying twice as far!' },
  { id: 'magnet', name: 'Golden Bell Magnet', price: 50, icon: ICONS.bell, desc: 'Pulls shiny sardines from afar and adds bonus combo fish.' },
];

export function defaultSave() {
  return {
    sardines: 0,
    totalSardines: 0,
    potteryBroken: 0,
    bestCombo: 0,
    caughtMice: [],
    greetedStrays: [],
    chargedSunbeams: [],
    bellRung: false,
    playSeconds: 0,
    upgrades: {
      springPaws: false,
      zoomies: false,
      mightySwat: false,
      magnet: false,
    },
    ownedCoats: ['ginger'],
    ownedHats: ['none'],
    equippedCoat: 'ginger',
    equippedHat: 'none',
    settings: {
      musicVol: 0.55,
      sfxVol: 0.8,
      sensitivity: 1.0,
      invertY: false,
      hoverLook: false,
      quality: 'auto',
    },
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { data: defaultSave(), hasExisting: false };
    const parsed = JSON.parse(raw);
    const def = defaultSave();
    const merged = {
      ...def,
      ...parsed,
      upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      ownedCoats: Array.isArray(parsed.ownedCoats) && parsed.ownedCoats.length ? parsed.ownedCoats : ['ginger'],
      ownedHats: Array.isArray(parsed.ownedHats) && parsed.ownedHats.length ? parsed.ownedHats : ['none'],
      caughtMice: Array.isArray(parsed.caughtMice) ? parsed.caughtMice : [],
      greetedStrays: Array.isArray(parsed.greetedStrays) ? parsed.greetedStrays : [],
      chargedSunbeams: Array.isArray(parsed.chargedSunbeams) ? parsed.chargedSunbeams : [],
    };
    const hasProgress =
      merged.totalSardines > 0 ||
      merged.potteryBroken > 0 ||
      merged.caughtMice.length > 0 ||
      merged.greetedStrays.length > 0 ||
      merged.chargedSunbeams.length > 0 ||
      merged.equippedCoat !== 'ginger' ||
      merged.equippedHat !== 'none';
    return { data: merged, hasExisting: hasProgress };
  } catch {
    return { data: defaultSave(), hasExisting: false };
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode failures quietly
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}

export class GameUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.shopTab = 'upgrades'; // upgrades | wardrobe
    this.resetArmed = false;
    this.toastTimer = 0;

    // Grab DOM elements
    this.titleOverlay = document.getElementById('title-overlay');
    this.startBtn = document.getElementById('btn-start');
    this.titleSub = document.getElementById('title-continue-note');

    this.hud = document.getElementById('hud');
    this.sardineEl = document.getElementById('hud-sardines');
    this.comboEl = document.getElementById('hud-combo');
    this.capersEl = document.getElementById('hud-capers');
    this.promptEl = document.getElementById('hud-prompt');
    this.toastEl = document.getElementById('hud-toast');
    this.controlsStrip = document.getElementById('controls-strip');
    this.btnHudShop = document.getElementById('btn-hud-shop');
    this.btnHudPause = document.getElementById('btn-hud-pause');

    this.pauseOverlay = document.getElementById('pause-overlay');
    this.btnResume = document.getElementById('btn-resume');
    this.btnPauseShop = document.getElementById('btn-pause-shop');
    this.btnResetSave = document.getElementById('btn-reset-save');
    this.rangeMusic = document.getElementById('opt-music');
    this.rangeSfx = document.getElementById('opt-sfx');
    this.rangeSens = document.getElementById('opt-sens');
    this.checkInvert = document.getElementById('opt-invert');
    this.checkHoverLook = document.getElementById('opt-hover');
    this.selectQuality = document.getElementById('opt-quality');

    this.shopOverlay = document.getElementById('shop-overlay');
    this.shopBalanceEl = document.getElementById('shop-balance');
    this.shopGrid = document.getElementById('shop-grid');
    this.btnTabUpgrades = document.getElementById('tab-upgrades');
    this.btnTabWardrobe = document.getElementById('tab-wardrobe');
    this.btnCloseShop = document.getElementById('btn-close-shop');

    this.victoryOverlay = document.getElementById('victory-overlay');
    this.victoryStatsEl = document.getElementById('victory-stats');
    this.btnVictoryContinue = document.getElementById('btn-victory-continue');
    this.btnVictoryRestart = document.getElementById('btn-victory-restart');

    this._bindEvents();
  }

  _bindEvents() {
    this.startBtn.addEventListener('click', () => this.cb.onStart());
    this.btnHudShop.addEventListener('click', () => this.cb.onOpenShop());
    this.btnHudPause.addEventListener('click', () => this.cb.onPause());
    this.btnResume.addEventListener('click', () => this.cb.onResume());
    this.btnPauseShop.addEventListener('click', () => this.cb.onOpenShop());
    this.btnCloseShop.addEventListener('click', () => this.cb.onCloseShop());

    this.btnTabUpgrades.addEventListener('click', () => {
      this.shopTab = 'upgrades';
      this.cb.onUiClick();
      this.renderShop(this._lastState);
    });
    this.btnTabWardrobe.addEventListener('click', () => {
      this.shopTab = 'wardrobe';
      this.cb.onUiClick();
      this.renderShop(this._lastState);
    });

    this.btnResetSave.addEventListener('click', () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        this.btnResetSave.textContent = 'Click Again to Confirm Reset';
        this.btnResetSave.classList.add('danger-armed');
        return;
      }
      this.resetArmed = false;
      this.btnResetSave.textContent = 'Reset Saved Afternoon';
      this.btnResetSave.classList.remove('danger-armed');
      this.cb.onResetProgress();
    });

    const emitSettings = () => {
      this.cb.onSettingsChange({
        musicVol: parseFloat(this.rangeMusic.value),
        sfxVol: parseFloat(this.rangeSfx.value),
        sensitivity: parseFloat(this.rangeSens.value),
        invertY: this.checkInvert.checked,
        hoverLook: this.checkHoverLook.checked,
        quality: this.selectQuality.value,
      });
    };
    this.rangeMusic.addEventListener('input', emitSettings);
    this.rangeSfx.addEventListener('input', emitSettings);
    this.rangeSens.addEventListener('input', emitSettings);
    this.checkInvert.addEventListener('change', emitSettings);
    this.checkHoverLook.addEventListener('change', emitSettings);
    this.selectQuality.addEventListener('change', emitSettings);

    this.btnVictoryContinue.addEventListener('click', () => this.cb.onVictoryContinue());
    this.btnVictoryRestart.addEventListener('click', () => this.cb.onResetProgress());

    // Keyboard navigation inside open menus (Arrow keys move focus, Enter clicks)
    window.addEventListener('keydown', (e) => {
      const activeOverlay =
        !this.shopOverlay.classList.contains('hidden') ? this.shopOverlay :
        !this.pauseOverlay.classList.contains('hidden') ? this.pauseOverlay :
        !this.victoryOverlay.classList.contains('hidden') ? this.victoryOverlay : null;

      if (!activeOverlay) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        const focusables = [...activeOverlay.querySelectorAll('button:not(:disabled), input, select')];
        if (!focusables.length) return;
        const idx = focusables.indexOf(document.activeElement);
        const dir = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : -1;
        if (document.activeElement && document.activeElement.type === 'range' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          return;
        }
        e.preventDefault();
        const next = focusables[(idx + dir + focusables.length) % focusables.length];
        next.focus();
      }
    });
  }

  syncSettingsInputs(settings) {
    this.rangeMusic.value = String(settings.musicVol);
    this.rangeSfx.value = String(settings.sfxVol);
    this.rangeSens.value = String(settings.sensitivity);
    this.checkInvert.checked = Boolean(settings.invertY);
    this.checkHoverLook.checked = Boolean(settings.hoverLook);
    this.selectQuality.value = settings.quality || 'auto';
  }

  setHasExistingSave(hasExisting) {
    if (hasExisting) {
      this.startBtn.textContent = 'Continue Afternoon';
      this.titleSub.textContent = 'Saved progress restored · Press Enter or click anywhere';
    } else {
      this.startBtn.textContent = 'Play Sunbeam Terrace';
      this.titleSub.textContent = 'Press Enter or click anywhere to begin';
    }
  }

  setScreen(mode, state) {
    this._lastState = state;
    this.titleOverlay.classList.toggle('hidden', mode !== 'title');
    this.hud.classList.toggle('hidden', mode === 'title');
    this.pauseOverlay.classList.toggle('hidden', mode !== 'pause');
    this.shopOverlay.classList.toggle('hidden', mode !== 'shop');
    this.victoryOverlay.classList.toggle('hidden', mode !== 'victory');

    if (mode !== 'pause') {
      this.resetArmed = false;
      this.btnResetSave.textContent = 'Reset Saved Afternoon';
      this.btnResetSave.classList.remove('danger-armed');
    }

    if (mode === 'pause') {
      this.btnResume.focus();
    } else if (mode === 'shop') {
      this.renderShop(state);
      const firstBtn = this.shopGrid.querySelector('button') || this.btnCloseShop;
      firstBtn.focus();
    } else if (mode === 'victory') {
      this.renderVictory(state);
      this.btnVictoryContinue.focus();
    }
  }

  toggleControlsStrip() {
    this.controlsStrip.classList.toggle('compact');
  }

  showToast(text, accent = 'gold') {
    this.toastEl.textContent = text;
    this.toastEl.className = `hud-toast show accent-${accent}`;
    this.toastTimer = 2.6;
  }

  updateToast(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.remove('show');
      }
    }
  }

  setPrompt(text) {
    if (!text) {
      this.promptEl.classList.add('hidden');
      return;
    }
    this.promptEl.textContent = text;
    this.promptEl.classList.remove('hidden');
  }

  updateHUD(state, comboCount, comboTimer) {
    this._lastState = state;
    this.sardineEl.textContent = String(state.sardines);

    if (comboCount >= 2 && comboTimer > 0) {
      this.comboEl.textContent = `MISCHIEF x${comboCount}!`;
      this.comboEl.classList.remove('hidden');
    } else {
      this.comboEl.classList.add('hidden');
    }

    const potDone = state.potteryBroken >= 12;
    const miceDone = state.caughtMice.length >= 5;
    const straysDone = state.greetedStrays.length >= 4;
    const sunDone = state.chargedSunbeams.length >= 3;
    const allFour = potDone && miceDone && straysDone && sunDone;

    let html = `
      <div class="caper-row ${potDone ? 'done' : ''}"><span>${ICONS.pot} Topple Pottery</span><b>${Math.min(12, state.potteryBroken)}/12</b></div>
      <div class="caper-row ${miceDone ? 'done' : ''}"><span>${ICONS.mouse} Clockwork Mice</span><b>${state.caughtMice.length}/5</b></div>
      <div class="caper-row ${straysDone ? 'done' : ''}"><span>${ICONS.paw} Stray Chorus</span><b>${state.greetedStrays.length}/4</b></div>
      <div class="caper-row ${sunDone ? 'done' : ''}"><span>${ICONS.sun} High Sunbeams</span><b>${state.chargedSunbeams.length}/3</b></div>
    `;
    if (allFour && !state.bellRung) {
      html += `<div class="caper-row finale"><span>${ICONS.bell} Climb &amp; Ring the Bell Tower!</span><b>GO!</b></div>`;
    } else if (state.bellRung) {
      html += `<div class="caper-row done"><span>${ICONS.crown} Sovereign of the Terrace</span><b>Done</b></div>`;
    }
    this.capersEl.innerHTML = html;
  }

  renderShop(state) {
    if (!state) return;
    this.shopBalanceEl.innerHTML = `${ICONS.fish}<span>${state.sardines}</span>`;
    this.btnTabUpgrades.classList.toggle('active', this.shopTab === 'upgrades');
    this.btnTabWardrobe.classList.toggle('active', this.shopTab === 'wardrobe');

    this.shopGrid.innerHTML = '';

    if (this.shopTab === 'upgrades') {
      for (const up of UPGRADE_CATALOG) {
        const owned = Boolean(state.upgrades[up.id]);
        const canAfford = state.sardines >= up.price;
        const card = document.createElement('div');
        card.className = `shop-card ${owned ? 'owned' : ''}`;
        card.innerHTML = `
          <div class="shop-card-top">
            <span class="shop-icon">${up.icon}</span>
            <div>
              <div class="shop-title">${up.name}</div>
              <div class="shop-desc">${up.desc}</div>
            </div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = owned ? 'btn-pill owned-btn' : 'btn-pill primary';
        btn.disabled = owned || !canAfford;
        btn.innerHTML = owned ? 'Unlocked ✓' : `Buy · ${up.price} ${ICONS.fish}`;
        btn.addEventListener('click', () => this.cb.onBuyUpgrade(up.id, up.price));
        card.appendChild(btn);
        this.shopGrid.appendChild(card);
      }
    } else {
      for (const [id, pal] of Object.entries(COAT_PALETTES)) {
        const owned = state.ownedCoats.includes(id);
        const equipped = state.equippedCoat === id;
        const canAfford = state.sardines >= pal.price;
        const card = document.createElement('div');
        card.className = `shop-card ${equipped ? 'equipped' : ''}`;
        card.innerHTML = `
          <div class="shop-card-top">
            <span class="swatch" style="background:${pal.base};border-color:${pal.stripe || pal.belly}"></span>
            <div>
              <div class="shop-title">${pal.name}</div>
              <div class="shop-desc">Fur Coat</div>
            </div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = equipped ? 'btn-pill owned-btn' : 'btn-pill primary';
        btn.disabled = equipped || (!owned && !canAfford);
        btn.innerHTML = equipped ? 'Wearing ✓' : owned ? 'Wear Coat' : `Unlock · ${pal.price} ${ICONS.fish}`;
        btn.addEventListener('click', () => this.cb.onSelectCoat(id, pal.price));
        card.appendChild(btn);
        this.shopGrid.appendChild(card);
      }

      for (const [id, hat] of Object.entries(HAT_CATALOG)) {
        const owned = state.ownedHats.includes(id);
        const equipped = state.equippedHat === id;
        const canAfford = state.sardines >= hat.price;
        const card = document.createElement('div');
        card.className = `shop-card ${equipped ? 'equipped' : ''}`;
        card.innerHTML = `
          <div class="shop-card-top">
            <span class="shop-icon">${ICONS.hat}</span>
            <div>
              <div class="shop-title">${hat.name}</div>
              <div class="shop-desc">${hat.desc}</div>
            </div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = equipped ? 'btn-pill owned-btn' : 'btn-pill primary';
        btn.disabled = equipped || (!owned && !canAfford);
        btn.innerHTML = equipped ? 'Wearing ✓' : owned ? 'Wear Hat' : `Unlock · ${hat.price} ${ICONS.fish}`;
        btn.addEventListener('click', () => this.cb.onSelectHat(id, hat.price));
        card.appendChild(btn);
        this.shopGrid.appendChild(card);
      }
    }
  }

  renderVictory(state) {
    const mins = Math.floor(state.playSeconds / 60);
    const secs = Math.floor(state.playSeconds % 60);
    const timeStr = `${mins}m ${String(secs).padStart(2, '0')}s`;
    this.victoryStatsEl.innerHTML = `
      <div class="stat-pill"><span>Afternoon Time</span><b>${timeStr}</b></div>
      <div class="stat-pill"><span>Pottery Toppled</span><b>${state.potteryBroken}</b></div>
      <div class="stat-pill"><span>Sardines Earned</span><b class="inline-flex">${state.totalSardines} ${ICONS.fish}</b></div>
      <div class="stat-pill"><span>Best Combo</span><b>x${Math.max(1, state.bestCombo)}</b></div>
    `;
  }
}

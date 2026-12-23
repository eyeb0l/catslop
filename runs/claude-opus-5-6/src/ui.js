// Everything drawn in HTML: title, HUD, bakery, pause and the ending.
import * as THREE from 'three';
import { lettering } from './glyphs.js';
import { clamp } from './util.js';
import { SHOP, RUNS, TOWNSFOLK } from './data.js';
import { COATS } from './catmesh.js';

const $ = (s) => document.querySelector(s);
const HEAD = [['#4a2413', 6.4, 0.7], ['#4a2413', 5.6], ['#c8364a', 3]], INK = [['#4a2413', 2.7]], BUTTER = [['#4a2413', 7, 1.3], ['#4a2413', 6.2], ['#ffd75e', 3.4], ['#fff3b8', 0.8, -0.75]], CREAM = [['#fff6e2', 2.6]];
const k = (s) => `<kbd>${s}</kbd>`;
const TIPS = [
  { html: `${k('W')} ${k('A')} ${k('S')} ${k('D')} to run. The mouse looks around.<small>Hold ${k('Shift')} for zoomies</small>` },
  { html: `${k('Space')} to jump` },
  { html: `Now jump and keep holding ${k('Space')}<small>The cat won't land on its back. The toast won't land on its crust. So nobody lands.</small>` },
  { html: `In the air, hold ${k('Shift')}<small>The toast wins. Keep holding when you hit the ground.</small>` },
  { html: `Hover over the dynamo in the light, and stay there<small>You are the power station now.</small>` },
];
const EXTRA = { gull: `Gulls want your toast. ${k('Click')} to meow at them when they come close.`, wall: `Press ${k('Space')} against a wall to kick off it. ${k('Space')} mid-dive turns falling into flying.` };

export class UI {
  constructor() {
    this.v = new THREE.Vector3(); this.last = {};
    const s = Math.min(innerWidth / 1280, innerHeight / 720);
    $('#logo').innerHTML = `<div class="l1">${lettering('Butter', { h: 128 * s, layers: BUTTER, wobble: 3, pad: 4, gap: 3 })}</div><div class="l2">${lettering('Side', { h: 98 * s, layers: BUTTER, wobble: 3, pad: 4, gap: 3 })}<div class="down">${lettering('Down', { h: 98 * s, layers: BUTTER, wobble: 3, pad: 4, gap: 3 })}</div></div>`;
    $('#lamps').innerHTML = Array.from({ length: 5 }, () => '<i><svg viewBox="0 0 26 32"><path class="g" d="M5 9h16l-2.500 14h-11z"/><path d="M4 9q9-9 18 0z M8 23h10v3H8z" fill="#4a2413"/></svg></i>').join('');
    $('#shop .h').innerHTML = lettering("Bap's Bakery", { h: 42, layers: INK, wobble: 2 }); $('#pause .h').innerHTML = lettering('Cat nap', { h: 42, layers: INK, wobble: 2 }); $('#end .h').innerHTML = lettering('Breakfast is served', { h: 34, layers: INK, wobble: 2 });
  }
  show(id, on) { $(id).classList.toggle('hide', !on); }
  html(el, h) { if (this.last[el] !== h) { this.last[el] = h; $(el).innerHTML = h; } }
  title(on, save) { this.show('#title', on); this.show('#hud', !on); if (on) { $('#play span').textContent = save?.done ? 'Back to breakfast' : save && (save.got.length || save.lit.some(Boolean)) ? 'Carry on' : 'Play'; this.show('#fresh', !!save && (save.got.length > 0 || save.lit.some(Boolean))); } }
  crumbs(n, add) { $('#purse b').textContent = n; if (add) { const e = $('#purse'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
  lamps(lit) { document.querySelectorAll('#lamps i').forEach((e, i) => e.classList.toggle('on', !!lit[i])); }
  todo(t) { if (this.last.todo !== t) { this.last.todo = t; $('#todo').textContent = t; this.show('#todo', !!t); } }
  butter(f, on) { const e = $('#butter'), b = Math.round(f * 100) / 100; if (this.last.b !== b) { this.last.b = b; e.style.setProperty('--b', b); e.classList.toggle('low', b < 0.28); } const o = on ? 1 : 0; if (this.last.bo !== o) { this.last.bo = o; e.style.opacity = o; } }
  pulse() { const e = $('#butter'); e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); }
  meter(name, f, kw, hint) { this.show('#meter', !!name); $('#hud').classList.toggle('metered', !!name); if (!name) return; this.html('#meter .n', name); this.html('#meter .v', `${kw} kilowhiskers`); $('#meter').style.setProperty('--k', f.toFixed(3)); this.html('#meter small', hint || '');  }
  banner(t, sub, time = 3) { const e = $('#banner'), big = innerWidth > 900; e.querySelector('.t').innerHTML = lettering(t, { h: big ? 74 : 48, layers: BUTTER, wobble: 2.4, pad: 4, gap: 2.4 }); e.querySelector('p').textContent = sub || ''; e.querySelector('p').style.display = sub ? '' : 'none'; e.classList.remove('hide', 'in'); void e.offsetWidth; e.classList.add('in'); clearTimeout(this.bt); this.bt = setTimeout(() => e.classList.add('hide'), time * 1000); }
  note(a, b) { const d = document.createElement('div'); d.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; d.append(s); } const n = $('#notes'); n.append(d); while (n.children.length > 3) n.firstChild.remove(); setTimeout(() => d.remove(), 3000); }
  step(i) { if (this.extra) return; const t = TIPS[i]; if (t) this.html('#tip', t.html); const talk = !$('#say').classList.contains('hide') || !$('#prompt').classList.contains('hide') || !$('#banner').classList.contains('hide'); this.show('#tip', !!t && !talk); }
  tip(key) { this.extra = key; this.html('#tip', EXTRA[key]); this.show('#tip', true); clearTimeout(this.tt); this.tt = setTimeout(() => { this.extra = null; this.show('#tip', false); }, 7000); }
  prompt(p) { const talk = !$('#say').classList.contains('hide'); this.show('#prompt', !!p && !talk); if (p) this.html('#prompt', `${k(p[0])}&ensp;${p[1]}`); }
  say(n, t) { this.show('#say', !!n); $('#hud').classList.toggle('talking', !!n); if (n) { $('#say b').innerHTML = lettering(n, { h: 21, layers: CREAM, pad: 2 }); $('#say span').textContent = t; } }
  timer(t, i, par) { this.show('#timer', t !== null); if (t === null) return; $('#timer b').textContent = t.toFixed(1); this.html('#timer small', `${i} &ensp; gold ${par[0]} &ensp; silver ${par[1]} &ensp; bronze ${par[2]}`); this.show('#runhint', false); }
  runHint(t) { this.html('#runhint', t); this.show('#runhint', true); clearTimeout(this.rt); this.rt = setTimeout(() => this.show('#runhint', false), 250); }
  letterbox(on) { $('#lb').classList.toggle('on', on); this.show('#hud', !on); }
  subtitle(t) { const e = $('#sub'); if (t) e.textContent = t; e.style.opacity = t ? 1 : 0; }
  flash() { const e = $('#flash'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  /** Pin an element to a world position, or to the edge of the screen if that is out of view. */
  _pin(el, p, cam, m, up = 0) { const v = this.v.copy(p); v.y += up; v.project(cam); const w = innerWidth, h = innerHeight, behind = v.z > 1; let x = v.x, y = v.y; if (behind) { x = -x; y = -Math.abs(y) - 0.2; } const mx = 1 - m / w * 2, my = 1 - m / h * 2, off = behind || Math.abs(x) > mx || Math.abs(y) > my; if (off) { const s = Math.min(mx / Math.max(1e-3, Math.abs(x)), my / Math.max(1e-3, Math.abs(y))); x *= s; y *= s; } el.style.transform = `translate(${((x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-y * 0.5 + 0.5) * h).toFixed(1)}px)`; return off; }
  mark(o, cam, from) { this.show('#mark', !!o); if (!o) return; const e = $('#mark'), d = Math.hypot(o.p.x - from.x, o.p.y - from.y, o.p.z - from.z); const off = this._pin(e, o.p, cam, 70, 3.2); e.style.transform += ' translate(-50%, -100%)'; e.querySelector('.pt').style.opacity = off ? 0 : 1; e.style.opacity = d < 7 ? 0 : 1; this.html('#mark span', `${o.name} ${Math.round(d / 2)}m`); }
  warn(p, d) { this.gull = p ? { p, d } : null; }
  tickWarn(cam) { this.show('#warn', !!this.gull); if (this.gull) this._pin($('#warn'), this.gull.p, cam, 100, 1.4); }

  openShop(quip) { this.onShop?.(); $('#quip').textContent = quip; this.show('#shop', true); this.stock(); $('#items button')?.focus({ preventScroll: true }); }
  stock() {
    const s = this.getSave(); $('#till').textContent = `${s.crumbs} crumbs`; const box = $('#items'), at = [...box.children].indexOf(document.activeElement); box.innerHTML = '';
    for (const it of SHOP) { const b = document.createElement('button'); b.className = 'item'; const l = it.kind === 'up' ? s.up[it.id] : 0, own = it.kind !== 'up' && s.own.includes(it.id), on = own && s[it.kind] === it.id, max = it.kind === 'up' && l >= it.max, cost = it.cost[it.kind === 'up' ? l : 0]; b.innerHTML = `<b>${it.name}${it.kind === 'up' && l ? ` ${'I'.repeat(l)}` : ''}</b><small>${it.desc}</small><em>${max ? 'All the way up' : on ? 'Wearing it' : own ? 'Put it on' : `${cost} crumbs`}</em>`; if (own || max) b.classList.add('own'); else if (s.crumbs < cost) b.classList.add('poor'); b.onclick = () => { this.onBuy(it); }; box.append(b); }
    if (at >= 0) box.children[at].focus({ preventScroll: true });
  }
  coats(cur, pick) { const c = $('#coats'); c.innerHTML = ''; for (const [id, o] of Object.entries(COATS)) { const b = document.createElement('button'); b.title = o.label; b.setAttribute('aria-label', o.label); b.style.setProperty('--a', `#${o.base.getHexString()}`); b.style.setProperty('--b', `#${(o.pattern === 'tuxedo' || o.pattern === 'plain' ? o.pale : o.pattern === 'patch' ? o.alt : o.dark).getHexString()}`); if (id === cur) b.classList.add('on'); b.onclick = () => { pick(id); this.coats(id, pick); }; c.append(b); } $('#coatName').textContent = COATS[cur].label; }
  sofar(s, total) { const m = Object.values(s.medals), g = (n) => m.filter((x) => x === n).length; $('#sofar').innerHTML = `${s.lit.slice(0, 5).filter(Boolean).length} of 5 dynamos<br>${s.got.length} of ${total} crumbs found<br>${s.boops.length} of ${TOWNSFOLK.length} cats booped<br>Bagel runs: ${m.length ? `${g(3)} gold, ${g(2)} silver, ${g(1)} bronze` : `none of ${RUNS.length} yet`}`; }
  ending(s, tot) { const t = Math.round(s.stats.time), row = (a, b) => `<span>${a}</span><b>${b}</b>`; $('#stats').innerHTML = row('Time awake', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`) + row('Rotations about own axis', Math.round(s.stats.revs).toLocaleString('en-GB')) + row('Electricity generated', `${(s.stats.revs * 0.37 + 4000 / 100).toFixed(1)} kilowhisker hours`) + row('Crumbs found', `${s.got.length} / ${tot.crumbs}`) + row('Noses booped', `${s.boops.length} / ${tot.folk}`) + row('Gulls told off', s.stats.gulls) + row('Bites taken out of you', s.stats.bites) + row('Falls into cream', s.stats.falls); this.show('#end', true); this.onEnding?.(); $('#more').focus({ preventScroll: true }); }
}
export { clamp };

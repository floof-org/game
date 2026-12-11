import { getPetalIcon, petalTooltip, mobTooltip } from "./renders.js";
import { getWaveIcon } from "../index.js";
import { state, sendChatMessage, onChatMessage, captureChatMessage } from "./net.js";
import { formatAmount, createMoveHandle } from "./inventory.js";
import { SERVER_BOUND } from "./protocol.js";

const TAU = Math.PI * 2;

const decay = (x) => 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

class FrameClock {
  constructor() {
    this.last = null;
    this.dtMs = 0;
    this.frames = 0;
    this.elapsed = 0;
  }
  tick(now) {
    if (this.last === null) this.last = now;
    this.dtMs = Math.min(Math.max(now - this.last, 0), 1000);
    this.last = now;
    this.frames = this.dtMs / 16;
    this.elapsed += this.dtMs;
  }
  pause() {
    this.last = null;
    this.dtMs = 0;
    this.frames = 0;
  }
  smooth(rate) {
    return 1 - decay(rate * this.frames);
  }
}

function approach(current, target, factor) {
  const diff = target - current;
  return Math.abs(diff) < 1e-4 ? target : current + diff * factor;
}

function updateAndPrune(list) {
  for (let i = list.length - 1; i >= 0; i--) {
    const anim = list[i];
    if (!anim.done) anim.update();
    if (anim.done) list.splice(i, 1);
  }
}

class PopInTween {
  constructor(el, clock, spinTurns = 1.5) {
    this.el = el;
    this.clock = clock;
    this.spinTurns = spinTurns;
    this.progress = 0;
    this.done = false;
    this.apply();
  }
  apply() {
    this.el.style.transform =
      'scale(' + this.progress + ') rotate(' + ((1 - this.progress) * TAU * -this.spinTurns) + 'rad)';
  }
  update() {
    this.progress = approach(this.progress, 1, this.clock.smooth(0.2));
    this.apply();
    if (this.progress === 1 || !this.el.isConnected) this.done = true;
  }
}

const cellKey = (petalIdx, rarIdx) => petalIdx + '|' + rarIdx;

function applyPop(el, p) {
  el.style.transform = 'scale(' + p + ') rotate(' + ((1 - p) * TAU * -1.5) + 'rad)';
}

class CraftInventoryGrid {
  constructor({ clock, getIcon, formatAmount }) {
    this.clock = clock;
    this.getIcon = getIcon;
    this.formatAmount = formatAmount;
    this.pop = new Map();
    this.prev = null;
    this.els = new Map();
  }

  prime() { this.prev = null; this.pop.clear(); if (this.urlCache) this.urlCache.clear(); }

  diffInventory(keys) {
    if (this.prev) {
      for (const key of keys) if (!this.prev.has(key)) this.pop.set(key, 0);
    }
    this.prev = keys;
  }

  resetCells() { this.els = new Map(); }

  release(key) { this.els.delete(key); }

  cellCanvas(petalIdx, rarIdx, count, size) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    try {
      const src = this.getIcon(petalIdx, rarIdx, 'oneshot');
      if (src) ctx.drawImage(src, 0, 0, size, size);
    } catch (_) {}
    if (count > 1) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.font = 'bold ' + Math.round(size * 0.25) + 'px Ubuntu';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      const txt = 'x' + this.formatAmount(count);
      ctx.strokeText(txt, size - 4, 4);
      ctx.fillText(txt, size - 4, 4);
    }
    if (!this.urlCache) this.urlCache = new Map();
    const ukey = petalIdx + '|' + rarIdx + '|' + count + '|' + size;
    let url = this.urlCache.get(ukey);
    if (!url) {
      try { url = c.toDataURL(); } catch (_) { url = ''; }
      if (this.urlCache.size > 600) this.urlCache.clear();
      this.urlCache.set(ukey, url);
    }
    const el = document.createElement('div');
    el.style.cssText =
      'width:' + size + 'px;height:' + size + 'px;display:block;pointer-events:none;transition:none;' +
      'background-color:inherit;border-radius:inherit;background-size:100% 100%;background-repeat:no-repeat;' +
      (url ? 'background-image:url(' + url + ');' : '');
    const key = cellKey(petalIdx, rarIdx);
    this.els.set(key, el);
    const p = this.pop.get(key);
    if (p !== undefined) applyPop(el, p);
    return el;
  }

  busy() { return this.pop.size > 0; }

  update() {
    const factor = this.clock.smooth(0.2);
    for (const [key, p] of this.pop) {
      const next = approach(p, 1, factor);
      const el = this.els.get(key);
      if (next === 1) {
        this.pop.delete(key);
        if (el) el.style.transform = '';
      } else {
        this.pop.set(key, next);
        if (el) applyPop(el, next);
      }
    }
  }
}

const PANEL_W = 610;
const PANEL_H = 700;
const GRID_FULL_H = 331.4;
const CX = 205;
const CY = 178.64;
const RING_R = 90;
const SLOT = 60;
const RESULT = 70;
const SLOT_COUNT = 5;
const CELL_SIZE = 60;
const CELL_STEP = 70;
const SLOT_BG = '#B17F49';
const SLOT_BG_HI = '#BC8B53';
const SLOT_FILLED_OUTER = '#606060';
const SLOT_FILLED_INNER = '#777777';
const OUTLINE = '1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,0 1px 0 #000,0 -1px 0 #000,1px 0 0 #000,-1px 0 0 #000';

const menuIconAttrs = (viewBox) => 'class="menuIcon" viewBox="' + viewBox + '" fill="#fff"';
const ICON_INVENTORY =
  '<svg ' + menuIconAttrs('-4.8 2.5 512 512') + '><path d="M363.783 23.545c-9.782.057-16.583 3.047-20.744 10.22-17.51 30.18-38.432 61.645-48.552 97.245 2.836.83 5.635 1.787 8.373 2.853 7.353 2.863 14.38 6.482 20.542 10.858 27.534-25.542 58.165-45.21 87.45-65.462 11.356-7.854 12.273-13.584 10.183-20.83-2.09-7.246-9.868-16.365-20.525-23.176-10.658-6.81-23.87-11.33-34.73-11.68-.68-.022-1.345-.03-1.997-.027zm-68.998.746c-10.02-.182-17.792 6.393-23.924 20.24-8.94 20.194-10.212 53.436-1.446 83.185.156-.008.31-.023.467-.03 1.99-.087 3.99-.072 6 .03 9.436-34.822 27.966-64.72 44.013-91.528-10.31-8.496-18.874-11.782-25.108-11.896zM197.5 82.5 187 97.97c14.82 10.04 29.056 19.725 39.813 31.374 3.916 4.24 7.37 8.722 10.31 13.607a38.13 38.13 0 0 1 13.69-10.792c.407-.188.82-.355 1.228-.53-3.423-5.44-7.304-10.418-11.51-14.972C227.765 102.83 212.29 92.52 197.5 82.5zm223.77 12.27c-29.255 20.228-58.575 39.152-84.348 62.78.438.576.848 1.168 1.258 1.76 20.68-6.75 49.486-15.333 73.916-19.41 11.484-1.916 15.66-6.552 17.574-13.228 1.914-6.676.447-16.71-5.316-26.983a63.277 63.277 0 0 0-3.083-4.92zm-223.938 47.87c-14.95.2-29.732 4.3-43.957 12.766l9.563 16.03c21.657-12.89 42.626-14.133 65.232-4.563.52-5.592 1.765-10.66 3.728-15.21.35-.806.73-1.586 1.123-2.354-11.87-4.52-23.83-6.827-35.688-6.67zm75.8 3.934c-5.578-.083-10.597.742-14.427 2.526-4.377 2.038-7.466 4.914-9.648 9.97-.884 2.047-1.572 4.54-1.985 7.494.456-.007.91-.03 1.365-.033 16.053-.084 32.587 2.77 49.313 9.19 7.714 2.96 15.062 7.453 22.047 13.184 3.217-2.445 4.99-4.72 5.773-6.535 1.21-2.798 1.095-5.184-.634-8.82-3.46-7.275-15.207-16.955-28.856-22.27-6.824-2.658-13.98-4.224-20.523-4.614-.818-.05-1.627-.08-2.424-.092zm-24.757 38.457c-22.982.075-44.722 7.386-65 19.782-32.445 19.835-60.565 53.124-80.344 90.032-19.777 36.908-31.133 77.41-31.186 110.53-.053 33.06 10.26 57.27 32.812 67.782.043.02.082.043.125.063h.032c24.872 11.51 65.616 19.337 108.407 20.092 42.79.756 87.79-5.457 121.874-20.187 21.96-9.49 34.545-28.452 40.5-54.156 5.954-25.705 4.518-57.657-2.375-89.314-6.894-31.657-19.2-63.06-34.095-87.875-14.894-24.814-32.614-42.664-48.063-48.593-14.664-5.627-28.898-8.2-42.687-8.156z"/></svg>';
const ICON_GALLERY =
  '<svg ' + menuIconAttrs('6.4 -13.5 512 512') + '><path d="M314.78 19.47c-18.84 33-23.783 72.886 5.876 69.56 24.07-2.696 16.35-40.304-5.875-69.56zm-122.217 4c-17.095 33.8-19.95 73.854 9.5 69.218 23.9-3.764 14.227-40.983-9.5-69.22zm222.125 75.343c-21.958 30.365-30.705 69.304-.813 69.687 24.262.312 20.163-37.94.813-69.688zm-318.063 3.25C79.9 134.972 79 173.245 103.25 171.22c29.88-2.498 17.868-40.543-6.625-69.157zm217.594 8.374c-55.61 2.262-50.322 118.727 2.592 116.594 52.018-2.088 52.118-118.81-2.593-116.593zm-107.095 1.844c-.828.016-1.648.084-2.5.157-55.42 4.785-43.925 120.847 8.813 116.313 51.033-4.38 45.872-117.42-6.313-116.47zm-82.875 83.44a35.508 35.508 0 0 0-4.938.28c-55.146 6.99-38.225 122.506 14.25 115.875 49.975-6.31 40.645-115.58-9.312-116.156zm278.625 1.343c-55.653-1.027-58.487 115.502-5.53 116.5 52.054.986 60.284-115.482 5.53-116.5zm-145 67.218c-57.02 1.258-12.988 60.186-113.78 94.44-78.123 26.548-30.808 106.533 36.06 106.81 36.702.154 49.8-28.817 79.845-28.686 34.116.144 36.844 26.134 86.78 26.344 63.76.263 100.665-80.2 27.72-107.532-92.875-34.798-54-90.786-113.813-91.375-.957-.008-1.907-.02-2.812 0z"/></svg>';
const ICON_CRAFT =
  '<svg ' + menuIconAttrs('0 0 512 512') + '><path d="m352.75 39.47-33.094 83.374 111.156 111.28 58.22-58.28L352.75 39.47zm-160.344 5.218c-98.25 66.974-166.87 161.246-169.47 288.906 62.25-119.817 162.457-225.092 255.22-269.75l-85.75-19.157zM97.75 60.156 68.187 89.72c7.276 6.96 14.53 13.893 21.813 20.843 8.887-10.39 18.37-20.35 28.313-29.907l-20.563-20.5zm353.813 0L425.688 86l28.718 28.75c8.91-8.36 17.822-16.728 26.72-25.094l-29.563-29.5zm-263.938 89.75a634.862 634.862 0 0 0-28.063 27.063c25.263 24.13 50.526 48.323 75.688 72.75l26.188-26.126-73.813-73.688zm153.313 20.72L68 443.155l29.313 29.22c83.48-96.13 175.757-186.498 269.812-275.532l-26.188-26.22zm-28.25 104.155a5506.599 5506.599 0 0 0-25.97 25.314c55.896 55.38 111.166 112.353 165.157 172.437l29.438-29.374L312.688 274.78z"/></svg>';

function addMenuButtonIcon(btn, svg) {
  if (!btn || btn.querySelector('svg.menuIcon')) return;
  btn.insertAdjacentHTML('afterbegin', svg);
  const el = btn.querySelector('svg.menuIcon');
  btn.style.padding = '0';
  el.style.cssText = 'width:28px;height:28px;display:block;margin:auto;pointer-events:none;transition:none;';
}

function closeSiblingMenus(panel) {
  var parent = panel && panel.parentElement;
  if (!parent) return;
  for (var i = 0; i < parent.children.length; i++) {
    if (parent.children[i] !== panel) parent.children[i].classList.remove('active');
  }
}

function shadeHex(hex, amt) {
  var m = /^#?([\da-fA-F]{6})$/.exec(hex || '');
  if (!m) return '#606060';
  var n = parseInt(m[1], 16);
  var r = Math.round(((n >> 16) & 255) * (1 - amt));
  var g = Math.round(((n >> 8) & 255) * (1 - amt));
  var b = Math.round((n & 255) * (1 - amt));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

function outlinedText(el, px, lw) {
  el.style.fontFamily = 'Ubuntu,sans-serif';
  el.style.fontWeight = 'bold';
  el.style.fontSize = px + 'px';
  el.style.color = '#fff';
  el.style.whiteSpace = 'nowrap';
  el.style.webkitTextStroke = lw + 'px #000';
  el.style.paintOrder = 'stroke fill';
  el.style.pointerEvents = 'none';
  el.style.userSelect = 'none';
}

class CraftBoardView {
  constructor(craft, { state, clock, getIcon, formatAmount }) {
    this.craft = craft;
    this.state = state;
    this.clock = clock;
    this.getIcon = getIcon;
    this.formatAmount = formatAmount;
    this.animations = [];

    this.crafting = false;
    this.pendingResult = null;
    this.spinTarget = 0;
    this.spinPhase = 0;
    this.blend = 0;
    this.resultInfo = null;
    this.burstPending = false;
    this.failCounts = null;
    this._lastPhase = NaN;
    this._lastBlend = NaN;

    this.el = document.createElement('div');
    this.el.style.cssText =
      'position:absolute;left:0;top:0;width:' + PANEL_W + 'px;height:350px;';

    const title = document.createElement('div');
    title.textContent = 'Craft';
    title.style.cssText = 'position:absolute;left:0;top:14px;width:' + PANEL_W + 'px;text-align:center;line-height:24px;';
    outlinedText(title, 24, 2.88);
    this.el.appendChild(title);

    this.closeBtn = document.createElement('div');
    this.closeBtn.style.cssText =
      'position:absolute;left:569px;top:12.3px;width:29px;height:29px;border-radius:7px;' +
      'background:#974545;cursor:pointer;box-sizing:border-box;z-index:3;';
    const closeIn = document.createElement('div');
    closeIn.style.cssText =
      'position:absolute;left:4px;top:4px;width:21px;height:21px;border-radius:5px;background:#BB5555;';
    closeIn.innerHTML =
      '<svg viewBox="0 0 21 21" width="21" height="21" style="display:block"><path d="M5 5 L16 16 M16 5 L5 16" ' +
      'stroke="#CCCCCC" stroke-width="4.2" stroke-linecap="round" fill="none"/></svg>';
    this.closeBtn.appendChild(closeIn);
    this.closeBtn.addEventListener('click', () => this.craft.setOpen(false));
    this.closeBtn.addEventListener('mouseenter', () => {
      this.closeBtn.style.background = '#a64d4d'; closeIn.style.background = '#c96161';
    });
    this.closeBtn.addEventListener('mouseleave', () => {
      this.closeBtn.style.background = '#974545'; closeIn.style.background = '#BB5555';
    });
    this.el.appendChild(this.closeBtn);
    this.el.appendChild(createMoveHandle(craft.panel, 'craft', 'left:534px;top:12.3px;width:29px;height:29px;border-width:4px;border-radius:7px;'));

    this.ringEl = document.createElement('div');
    this.ringEl.style.cssText =
      'position:absolute;left:0;top:0;width:' + PANEL_W + 'px;height:350px;z-index:1;pointer-events:none;';
    this.el.appendChild(this.ringEl);

    this.slots = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;left:0;top:0;width:' + SLOT + 'px;height:' + SLOT + 'px;' +
        'transition:none;will-change:transform;';
      const box = document.createElement('div');
      box.style.cssText =
        'position:relative;width:' + SLOT + 'px;height:' + SLOT + 'px;border-radius:1.5px;background:' + SLOT_BG + ';';
      el.style.pointerEvents = 'auto';
      el.appendChild(box);
      const slot = { el, box, wrap: null, sig: '', petalIdx: null, rarity: null };
      el.addEventListener('click', () => {
        if (!slot.sig || this.craft.craftResult) return;
        this.craft.clearCraft();
        this.craft.refresh();
      });
      el.addEventListener('mouseenter', () => { if (slot.sig) this._hover(slot.petalIdx, slot.rarity, el); });
      el.addEventListener('mouseleave', () => { if (slot.sig) this._unhover(slot.petalIdx, slot.rarity); });
      this.ringEl.appendChild(el);
      this.slots.push(slot);
    }

    this.resultEl = document.createElement('div');
    this.resultEl.style.cssText =
      'position:absolute;left:0;top:0;display:none;cursor:pointer;z-index:1;transition:none;will-change:transform;' +
      'width:' + RESULT + 'px;height:' + RESULT + 'px;border-radius:1.5px;background:' + SLOT_BG + ';pointer-events:auto;';
    this.resultEl.addEventListener('click', () => {
      this.craft.craftResult = null;
      this.craft.craftResultToken++;
      this.craft.clearCraft();
      this.craft.refresh();
    });
    this.resultEl.addEventListener('mouseenter', () => {
      if (this.resultInfo) this._hover(this.resultInfo.petalIdx, this.resultInfo.rarity, this.resultEl);
    });
    this.resultEl.addEventListener('mouseleave', () => {
      if (this.resultInfo) this._unhover(this.resultInfo.petalIdx, this.resultInfo.rarity);
    });
    this.ringEl.appendChild(this.resultEl);

    this.craftBtn = document.createElement('div');
    this.craftBtn.style.cssText =
      'position:absolute;left:402.2px;top:161.1px;width:65.5px;height:35px;box-sizing:border-box;' +
      'border-radius:8px;background:#606060;cursor:default;z-index:2;user-select:none;transition:none;';
    this.craftInner = document.createElement('div');
    this.craftInner.style.cssText =
      'position:absolute;left:5px;top:5px;right:5px;bottom:5px;border-radius:5px;background:#777777;';
    this.craftBtn.appendChild(this.craftInner);
    const craftLabel = document.createElement('div');
    craftLabel.textContent = 'Craft';
    craftLabel.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:grid;place-items:center;';
    outlinedText(craftLabel, 16, 1.92);
    this.craftBtn.appendChild(craftLabel);
    this.craftBtn.addEventListener('click', () => { if (this._canCraft()) this.craft.doCraft(); });
    this.craftBtn.addEventListener('mouseenter', () => { if (this._canCraft()) this.craftBtn.style.filter = 'brightness(1.15)'; });
    this.craftBtn.addEventListener('mouseleave', () => { this.craftBtn.style.filter = ''; });
    this.el.appendChild(this.craftBtn);

    this.rateEl = document.createElement('div');
    this.rateEl.style.cssText =
      'position:absolute;left:434.9px;top:196px;transform:translateX(-50%);line-height:16px;';
    outlinedText(this.rateEl, 14, 1.68);
    this.el.appendChild(this.rateEl);

    this.statusEl = document.createElement('div');
    this.statusEl.style.cssText =
      'position:absolute;left:305.1px;top:306px;transform:translateX(-50%);line-height:18px;';
    outlinedText(this.statusEl, 16, 1.92);
    this.el.appendChild(this.statusEl);

    this.searchEl = document.createElement('input');
    this.searchEl.type = 'text';
    this.searchEl.id = 'craftMenuSearch';
    this.searchEl.placeholder = 'Search petals...';
    this.searchEl.autocomplete = 'off';
    this.searchEl.spellcheck = false;
    this.searchEl.value = craft.searchQuery || '';
    this.searchEl.style.cssText =
      'position:absolute;left:195.1px;top:329px;width:220px;height:24px;box-sizing:border-box;' +
      'background:#efefef;color:#555;border:2px solid #000;border-radius:3px;padding:0 6px;' +
      'font-family:Ubuntu,sans-serif;font-weight:bold;font-size:13px;outline:none;text-align:left;' +
      'user-select:text;-webkit-user-select:text;z-index:2;';
    this.searchEl.addEventListener('input', () => {
      craft.searchQuery = this.searchEl.value;
      if (craft._searchDebounceTimer) clearTimeout(craft._searchDebounceTimer);
      craft._searchDebounceTimer = setTimeout(() => {
        craft._searchDebounceTimer = null;
        craft.render();
      }, craft._SEARCH_DEBOUNCE_MS);
    });
    ['keydown', 'keyup', 'keypress'].forEach((evt) => {
      this.searchEl.addEventListener(evt, (e) => e.stopPropagation());
    });
    this.el.appendChild(this.searchEl);

    this._layout();
    this.sync();
  }

  beginCraft() {
    this.crafting = true;
    this.pendingResult = null;
    this.spinTarget = 0;
    this.spinPhase = 0;
    this.burstPending = false;
    this.failCounts = null;
    this._clearResult();
    this.sync();
  }

  receiveResult(result) {
    if (this.crafting) this.pendingResult = result;
  }

  abort() {
    this.crafting = false;
    this.pendingResult = null;
    this.spinTarget = Math.round(this.spinPhase);
    this.sync();
  }

  busy() {
    const collapsed = this._collapsed();
    return (
      this.crafting || !!this.pendingResult || this.animations.length > 0 ||
      Math.abs(this.blend - (collapsed ? 1 : 0)) > 1e-4 || Math.abs(this.spinPhase - this.spinTarget) > 1e-4 ||
      this.resultAnimating()
    );
  }

  _settled() {
    const cr = this.craft.craftResult;
    if (!cr || cr.type === 'pending') return true;
    if (this.crafting || this.pendingResult) return false;
    if (Math.abs(this.spinPhase - this.spinTarget) > 0.05) return false;
    if (cr.type === 'success') return this.blend > 0.9;
    return this.animations.every((a) => a.progress === undefined || a.progress > 0.9);
  }

  resultAnimating() {
    const cr = this.craft.craftResult;
    return !!cr && cr.type !== 'pending' && !this._settled();
  }

  holdsResult() {
    return this.crafting || !!this.pendingResult || this.resultAnimating();
  }

  _collapsed() {
    const cr = this.craft.craftResult;
    return !!cr && cr.type === 'success';
  }

  sync() {
    const craft = this.craft;
    const cr = craft.craftResult;
    const pending = !!cr && cr.type === 'pending';
    if (this.crafting && !pending) this.abort();

    const snap = !!cr && Array.isArray(cr.slots);
    const petalIdx = snap ? cr.petalIdx : craft.craftPetalIdx;
    const rarity = snap ? cr.fromRarity : craft.craftRarity;
    if (!cr) this.failCounts = null;
    const counts = this.failCounts && cr && cr.type === 'fail' ? this.failCounts : (snap ? cr.slots : craft.craftSlots);

    for (let i = 0; i < SLOT_COUNT; i++) {
      const slot = this.slots[i];
      const count = petalIdx != null && rarity != null ? counts[i] : 0;
      const sig = count > 0 ? petalIdx + '|' + rarity + '|' + count : '';
      if (sig !== slot.sig) {
        const wasEmpty = slot.sig === '';
        if (slot.wrap) { slot.wrap.remove(); slot.wrap = null; }
        slot.sig = sig;
        slot.petalIdx = sig ? petalIdx : null;
        slot.rarity = sig ? rarity : null;
        if (sig) {
          slot.wrap = this._petalEl(petalIdx, rarity, count, SLOT);
          slot.box.appendChild(slot.wrap);
          if (wasEmpty) this.animations.push(new PopInTween(slot.wrap, this.clock, 1.5));
        }
      }
      const cursor = sig && !cr ? 'pointer' : 'default';
      if (slot.el.style.cursor !== cursor) slot.el.style.cursor = cursor;
    }

    const rate = craft.getCraftRateText() + '% success chance';
    if (this.rateEl.textContent !== rate) this.rateEl.textContent = rate;
    const can = this._canCraft();
    const tier = craft.craftRarity != null && this.state.tiers ? this.state.tiers[craft.craftRarity] : null;
    const useTier = can && tier && tier.color;
    const inner = useTier ? tier.color : '#777777';
    if (this._btnInner !== inner) {
      this._btnInner = inner;
      this.craftInner.style.background = inner;
      this.craftBtn.style.background = useTier ? shadeHex(tier.color, 0.3) : '#606060';
    }
    const ptr = can ? 'pointer' : 'default';
    if (this.craftBtn.style.cursor !== ptr) this.craftBtn.style.cursor = ptr;

    let color = '#fff', text = 'Combine 5 of the same petal to craft an upgrade';
    if (cr) {
      if (cr.type === 'success' && this._settled()) { color = '#4ade80'; text = 'Success. +' + cr.delta; }
      else if (cr.type === 'fail' && this._settled()) { color = '#ff6b6b'; text = 'Failed after ' + cr.attempts + ' attempt(s).'; }
      else text = 'Crafting...';
    }
    if (this.statusEl.textContent !== text) this.statusEl.textContent = text;
    if (this.statusEl.style.color !== color) this.statusEl.style.color = color;
  }

  _petalEl(petalIdx, rarity, count, size) {
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:absolute;left:0;top:0;width:' + size + 'px;height:' + size + 'px;transition:none;';
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    c.style.cssText = 'width:' + size + 'px;height:' + size + 'px;display:block;pointer-events:none;background:' + SLOT_BG + ';border-radius:1.5px;';
    try { c.getContext('2d').drawImage(this.getIcon(petalIdx, rarity), 0, 0, size, size); } catch (_) {}
    wrap.appendChild(c);
    const badge = document.createElement('div');
    badge.textContent = 'x' + this.formatAmount(count);
    badge.style.cssText =
      'position:absolute;left:90%;bottom:80%;transform:translate(-50%,0) rotate(30deg);' +
      'font-size:14px;font-weight:bold;font-family:Ubuntu,sans-serif;color:#fff;white-space:nowrap;' +
      'pointer-events:none;text-shadow:' + OUTLINE + ';';
    wrap.appendChild(badge);
    return wrap;
  }

  _canCraft() {
    let staged = 0;
    for (let i = 0; i < SLOT_COUNT; i++) staged += this.craft.craftSlots[i] || 0;
    return !this.crafting && this.craft.craftPetalIdx != null && staged >= SLOT_COUNT;
  }

  _hover(petalIdx, rarity, el) {
    this.craft.hoverEntry = { index: petalIdx, rarity: rarity };
    this.craft.showTooltip(el);
  }
  _unhover(petalIdx, rarity) {
    const h = this.craft.hoverEntry;
    if (h && h.index === petalIdx && h.rarity === rarity) {
      this.craft.hoverEntry = null;
      this.craft.tip.style.display = 'none';
    }
  }

  _clearResult() {
    this.resultInfo = null;
    this.resultEl.style.display = 'none';
    this.resultEl.replaceChildren();
  }

  _showResult(res) {
    const rarity = res.fromRarity + 1;
    const tier = this.state && this.state.tiers && this.state.tiers[rarity];
    if (res.type !== 'success' || !tier || res.petalIdx == null) return;
    this.resultInfo = { petalIdx: res.petalIdx, rarity: rarity, count: res.delta };
    this.resultEl.replaceChildren(this._petalEl(res.petalIdx, rarity, res.delta, RESULT));
    this.resultEl.style.display = 'block';
    this.resultEl.style.transform = this._resultTransform(0);
    this.burstPending = true;
  }

  update() {
    this.sync();
    const clock = this.clock, craft = this.craft;

    if (this.crafting) {
      const fast = !!craft.FAST_CRAFT;
      const step = fast ? 1 : 2;
      const into = this.spinTarget % step;
      const advance = clock.dtMs / (fast ? 400 : 800);
      this.spinTarget += advance;
      if (into + advance > step && this.pendingResult) this._reveal(step);
    }

    this.spinPhase = approach(this.spinPhase, this.spinTarget, clock.smooth(0.1));
    this.blend = approach(this.blend, this._collapsed() ? 1 : 0, clock.smooth(0.2));

    if (this._lastPhase !== this.spinPhase || this._lastBlend !== this.blend) this._layout();
    if (this._lastBlend !== this.blend && this.resultInfo) {
      this.resultEl.style.transform = this._resultTransform(this.blend);
    }
    this._lastPhase = this.spinPhase;
    this._lastBlend = this.blend;

    if (this.burstPending && this.blend > 0.85) {
      this.burstPending = false;
      const tier = this.state.tiers[this.resultInfo.rarity];
      craft.spawnSuccessBurst(this.ringEl, CX, CY, (tier && tier.color) || '#ffd860');
    }
    if (this.resultInfo && !this._collapsed() && this.blend === 0) this._clearResult();

    updateAndPrune(this.animations);
  }

  _reveal(step) {
    const res = this.pendingResult;
    this.pendingResult = null;
    this.crafting = false;
    this.spinTarget = Math.floor(this.spinTarget / step) * step;
    if (res.type === 'fail') this.failCounts = this._failLayout(res);
    this._showResult(res);
    this.craft.setCraftResult(res);
  }

  _failLayout(res) {
    const slots = res.slots || [];
    let total = 0;
    for (let i = 0; i < SLOT_COUNT; i++) total += slots[i] || 0;
    const left = Math.max(0, total - SLOT_COUNT * (res.attempts || 0));
    const counts = new Array(SLOT_COUNT).fill(0);
    if (left < SLOT_COUNT) {
      const keep = [0, 1, 2, 3, 4];
      for (let n = SLOT_COUNT - left; n > 0; n--) keep.splice(Math.floor(Math.random() * keep.length), 1);
      for (const i of keep) counts[i] = 1;
    } else {
      const extra = left % SLOT_COUNT;
      const per = (left - extra) / SLOT_COUNT;
      for (let i = 0; i < SLOT_COUNT; i++) counts[i] = per + (i < extra ? 1 : 0);
    }
    return counts;
  }

  _layout() {
    const scale = 1 - this.blend;
    const e = (1 - 0.2 * Math.sin(this.spinPhase * TAU)) * scale;
    for (let i = 0; i < SLOT_COUNT; i++) {
      const angle = -Math.PI / 2 + (i / SLOT_COUNT) * TAU + this.spinPhase * TAU;
      const x = CX + Math.cos(angle) * RING_R * e;
      const y = CY + Math.sin(angle) * RING_R * e;
      this.slots[i].el.style.transform = 'translate(-50%, -50%) translate(' + x + 'px, ' + y + 'px) scale(' + scale + ')';
    }
  }

  _resultTransform(p) {
    return 'translate(-50%, -50%) translate(' + CX + 'px, ' + CY + 'px) rotate(' + (p * TAU) + 'rad) scale(' + p + ')';
  }
}

var craftRef = null;

(function () {
  var craft = {};
  state.craftMenu = craft;

  /**
   * Whether or not to communicate using the standardized crafting protocol
   * instead of "/craft" chat messages.
   */
  craft.useCraftingProtocol = false;

  craft.btn = null;
  craft.panel = null;
  craft.tip = null;
  craft.tipCanvas = null;
  craft.fsBtn = null;

  craft.hoverEntry = null;
  craft.isFullscreen = false;
  craft._fsWidth = null;
  craft.searchQuery = '';

  craft.craftSlots = [0, 0, 0, 0, 0];
  craft.craftPetalIdx = null;
  craft.craftRarity = null;
  craft.craftResult = null;
  craft.craftResultToken = 0;

  craft.pityRates = {};
  craft.pityInitialized = false;
  craft._pendingBotPitySends = [];
  craft._pityCurrentTier = null;
  craft._pityCurrentSinglePetal = null;
  craft._pitySuppressingCurrent = false;
  craft._pityLastMessageAt = 0;
  craft.pityInterceptorStarted = false;

  craft._loginAt = 0;
  craft._lastUsername = null;
  craft._lastTiersSig = null;

  craft.injectAttempts = 0;

  craft.clock = new FrameClock();
  craft.isOpen = false;
  craft.panelT = 0;
  craft._panelLastT = -1;
  craft.board = null;
  craft.invGrid = null;
  craft._raf = null;

  craft._debugMode = false;
  craft._simNextOutcome = null;


  craft.CRAFT_RESULT_TTL_MS = 5000;
  craft.PITY_SEND_TIMEOUT_MS = 10000;
  craft.PITY_WINDOW_MS = 2500;
  craft.POST_LOGIN_PITY_DELAY_MS = 1500;
  craft.PITY_INIT_POLL_MS = 2500;
  craft.FAST_CRAFT = false;

  craft.DESERT_PITY_MIN_TIER_IDX = 3;

  craft.PITY_HEADER_RE = /^All\s+pity\s+for\s+(.+?):/i;
  craft.PITY_NONE_RE = /^No\s+active\s+pity\s+for\s+.+?\.?\s*$/i;
  craft.PITY_SINGLE_HEADER_RE = /^(.+?)\s+pity:\s*(?:([\d.]+)%\s*\(\+([\d.]+)\s*pity\))?\s*$/i;
  craft.PITY_RATE_ONLY_RE = /^([\d.]+)%\s*\(\+([\d.]+)\s*pity\)\s*$/i;
  craft.PITY_LINE_RE = /^([^:]+?):\s*([\d.]+)%\s*\(\+([\d.]+)\s*pity\)/i;

  craft.LOBBY_PRESETS = [
    {
      name: 'Line Maze',
      short: 'Line',
      tiers: [
        'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic',
        'Ultra', 'Super', 'Unique', 'Eternal',
      ],
      rates: {
        'Uncommon': 64,
        'Rare': 32,
        'Epic': 16,
        'Legendary': 8,
        'Mythic': 4,
        'Ultra': 2,
        'Super': 1,
        'Unique': 0.1,
        'Eternal': 0.1,
      },
      match: function (s) { return !!s.room && s.room.width !== s.room.height; },
    },
    {
      name: 'MMO',
      short: 'MMO',
      tiers: [
        'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic',
        'Ultra', 'Super', 'Unique', 'Eternal',
      ],
      rates: {
        'Uncommon': 64,
        'Rare': 32,
        'Epic': 16,
        'Legendary': 8,
        'Mythic': 4,
        'Ultra': 2,
        'Super': 1,
        'Unique': 0.1,
        'Eternal': 0.1,
      },
      match: function (s) { return !!s.room && s.room.width === s.room.height; },
    },
    {
      name: 'Desert Maze',
      short: 'Desert',
      tiers: [
        'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic',
        'Ultra', 'Super', 'Ancient', 'Omega', 'Eternal', 'Unique',
        'Hyper', 'Galaxium', 'Millom', 'Fictional', 'Transcestrial',
        'Chaos', 'Absiorcadinary', 'Absolute Fictional', 'Nullified',
        'Hyperfixation', 'Atlantical', 'Alpha', 'Finalist', 'Epsilation',
        'Improbable', 'Izolational', 'Chronodynamic', 'Multiversal',
      ],
      rates: {
        'Common': 100,
        'Uncommon': 64,
        'Rare': 32,
        'Epic': 16,
        'Legendary': 8,
        'Mythic': 4,
        'Ultra': 2,
        'Super': 1,
        'Ancient': 0.5,
        'Omega': 0.4,
        'Eternal': 0.3,
        'Unique': 0.2,
        'Hyper': 0.1,
        'Galaxium': 0.09,
        'Millom': 0.08,
        'Fictional': 0.07,
        'Transcestrial': 0.05,
        'Chaos': 0.01,
        'Absiorcadinary': 0.009,
        'Absolute Fictional': 0.008,
        'Nullified': 0.007,
        'Hyperfixation': 0.006,
        'Atlantical': 0.001,
        'Alpha': 0.0003,
        'Finalist': 0.0008,
        'Epsilation': 0.0007,
        'Improbable': 0.0006,
        'Izolational': 0.0005,
        'Chronodynamic': 0.0001,
        'Multiversal': 0.00001,
      },
    },
  ];

  craft.EXPAND_SVG =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M9 7 L14 2 M10 2 L14 2 L14 6"/>' +
    '<path d="M7 9 L2 14 M2 10 L2 14 L6 14"/></svg>';
  craft.COLLAPSE_SVG =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M14 2 L9 7 M9 3 L9 7 L13 7"/>' +
    '<path d="M2 14 L7 9 M3 9 L7 9 L7 13"/></svg>';

  craft.dlog = function () {
    if (craft._debugMode) console.log.apply(console, ['[CraftMenu]'].concat([].slice.call(arguments)));
  };
  craft.dwarn = function () {
    if (craft._debugMode) console.warn.apply(console, ['[CraftMenu]'].concat([].slice.call(arguments)));
  };
  craft.derror = function () {
    if (craft._debugMode) console.error.apply(console, ['[CraftMenu]'].concat([].slice.call(arguments)));
  };

  craft.getCraftPetalName = function (s, petalIdx) {
    return (s && s.petalConfigs && s.petalConfigs[petalIdx] && s.petalConfigs[petalIdx].name) || '';
  };

  craft.getCraftRate = function (tierName) {
    var preset = craft.detectLobby(state);
    if (preset && preset.rates && preset.rates[tierName] != null) return preset.rates[tierName];
    return undefined;
  };

  /**
   * Initializes this crafting menu with the given pity data. Also tells this
   * crafting menu that the server will support the crafting protocol.
   * 
   * @param {number[][]} pityData An array of crafting rates, organized by `[rarity][petalID]`.
   */
  craft.protocolInit = function (pityData) {
    craft.useCraftingProtocol = true;

    for (let i = 0; i < state.tiers.length - 1; i++) {
      const tierName = state.tiers[i + 1].name;
      craft.pityRates[tierName] ??= {};
      for (let j = 0; j < state.petalConfigs.length; j++) {
        const petalName = state.petalConfigs[j].name;
        // Multiply by 100 because it is displayed as a percentage
        craft.pityRates[tierName][petalName] = pityData[i][j] * 100;
      }
    }
  }

  craft.startPityInterceptor = function () {
    if (craft.pityInterceptorStarted) return;
    if (typeof captureChatMessage !== 'function') return;
    craft.pityInterceptorStarted = true;

    captureChatMessage(function (e) {
      var msg = String(e.message || '');
      var now = performance.now();

      while (craft._pendingBotPitySends.length > 0 &&
             now - craft._pendingBotPitySends[0] > craft.PITY_SEND_TIMEOUT_MS) {
        craft._pendingBotPitySends.shift();
      }

      if (craft._pityLastMessageAt > 0 && now - craft._pityLastMessageAt > craft.PITY_WINDOW_MS) {
        craft._pityCurrentTier = null;
        craft._pityCurrentSinglePetal = null;
        craft._pitySuppressingCurrent = false;
      }

      var headerMatch = craft.PITY_HEADER_RE.exec(msg);
      if (headerMatch) {
        craft._pityLastMessageAt = now;
        craft._pityCurrentTier = headerMatch[1].trim();
        craft._pityCurrentSinglePetal = null;
        if (!craft.pityRates[craft._pityCurrentTier]) craft.pityRates[craft._pityCurrentTier] = {};
        if (craft._pendingBotPitySends.length > 0) {
          craft._pendingBotPitySends.shift();
          craft._pitySuppressingCurrent = true;
          return true;
        }
        craft._pitySuppressingCurrent = false;
        return false;
      }

      if (craft.PITY_NONE_RE.test(msg)) {
        craft._pityLastMessageAt = now;
        craft._pityCurrentTier = null;
        craft._pityCurrentSinglePetal = null;
        if (craft._pendingBotPitySends.length > 0) {
          craft._pendingBotPitySends.shift();
          craft._pitySuppressingCurrent = false;
          return true;
        }
        craft._pitySuppressingCurrent = false;
        return false;
      }

      var singleHeader = craft.PITY_SINGLE_HEADER_RE.exec(msg);
      if (singleHeader) {
        craft._pityLastMessageAt = now;
        var headerPrefix = singleHeader[1].trim();
        var inlineRate = singleHeader[2] != null ? parseFloat(singleHeader[2]) : null;
        var sNow = state;
        var ttn = null, pn = null;
        if (sNow && sNow.tiers) {
          for (var ti = 0; ti < sNow.tiers.length; ti++) {
            var ttname = sNow.tiers[ti].name;
            if (headerPrefix.indexOf(ttname + ' ') === 0) {
              ttn = ttname;
              pn = headerPrefix.substring(ttname.length + 1).trim();
              break;
            }
          }
        }
        if (!ttn) {
          var sp = headerPrefix.split(/\s+/);
          ttn = sp[0];
          pn = sp.slice(1).join(' ');
        }
        if (ttn && pn) {
          if (!craft.pityRates[ttn]) craft.pityRates[ttn] = {};
          if (inlineRate != null) craft.pityRates[ttn][pn] = inlineRate;
          craft._pityCurrentTier = ttn;
          craft._pityCurrentSinglePetal = { tier: ttn, petal: pn };
        }
        if (craft._pendingBotPitySends.length > 0) {
          craft._pendingBotPitySends.shift();
          craft._pitySuppressingCurrent = true;
          return true;
        }
        craft._pitySuppressingCurrent = false;
        return false;
      }

      var rateOnly = craft.PITY_RATE_ONLY_RE.exec(msg);
      if (rateOnly && craft._pityCurrentSinglePetal) {
        craft._pityLastMessageAt = now;
        var splitRate = parseFloat(rateOnly[1]);
        craft.pityRates[craft._pityCurrentSinglePetal.tier][craft._pityCurrentSinglePetal.petal] = splitRate;
        return craft._pitySuppressingCurrent;
      }

      var lineMatch = craft.PITY_LINE_RE.exec(msg);
      if (lineMatch && craft._pityCurrentTier && !craft._pityCurrentSinglePetal) {
        craft._pityLastMessageAt = now;
        craft.pityRates[craft._pityCurrentTier][lineMatch[1].trim()] = parseFloat(lineMatch[2]);
        return craft._pitySuppressingCurrent;
      }

      if (/^(?:Current\s+Attempt|Attempts\s+for\s+PRNG|Total\s+attempts):/i.test(msg)) {
        craft._pityLastMessageAt = now;
        return craft._pitySuppressingCurrent;
      }
      return false;
    }, { count: 1000000000, idleMs: 1000000000, timeoutMs: 1000000000 });
    craft.dlog('pity interceptor active');
  };

  craft.fetchPityForTier = function (targetTier, petalName) {
    if (craft.useCraftingProtocol) return;
    if (typeof sendChatMessage !== 'function') return;
    var s = state;
    if (!s || !s.socket || s.socket.readyState !== WebSocket.OPEN) return;
    var lobby = craft.detectLobby(s);
    if (!lobby || lobby.name !== 'Desert Maze') return;
    craft.startPityInterceptor();
    var cmd = '/pity ' + targetTier + (petalName ? ' ' + petalName : '');
    craft._pendingBotPitySends.push(performance.now());
    if (!sendChatMessage(cmd)) {

      craft._pendingBotPitySends.pop();
    }
  };

  craft.fetchInitialPity = function () {
    if (craft.pityInitialized) return;

    if (craft._loginAt === 0) return;
    if (performance.now() - craft._loginAt < craft.POST_LOGIN_PITY_DELAY_MS) return;
    var s = state;
    if (!s || !s.inventory || !s.tiers) return;
    if (!s.socket || s.socket.readyState !== WebSocket.OPEN) return;
    var lobby = craft.detectLobby(s);
    if (!lobby || lobby.name !== 'Desert Maze') return;
    var highestIdx = -1;
    for (var i = s.tiers.length - 1; i >= 0; i--) {
      var tn = s.tiers[i].name;
      var inv = s.inventory[tn];
      if (!inv) continue;
      var hasAny = false;
      for (var k in inv) { if (inv[k] > 0) { hasAny = true; break; } }
      if (hasAny) { highestIdx = i; break; }
    }
    if (highestIdx < 0) return;

    if (highestIdx < craft.DESERT_PITY_MIN_TIER_IDX) {
      craft.dlog('highest owned tier: ' + s.tiers[highestIdx].name +
        ' (idx ' + highestIdx + ') — below Epic threshold, /pity skipped');
      return;
    }
    craft.pityInitialized = true;
    craft.dlog('highest owned tier: ' + s.tiers[highestIdx].name +
      ' (idx ' + highestIdx + '); fetching initial pity');
    craft.fetchPityForTier(s.tiers[highestIdx].name);
    if (highestIdx - 1 >= 0) craft.fetchPityForTier(s.tiers[highestIdx - 1].name);
  };

  craft.firePityRefresh = function (petalIdx, fromRarity) {
    if (petalIdx == null || fromRarity == null) {
      craft.dlog('firePityRefresh: missing petalIdx/fromRarity', petalIdx, fromRarity);
      return;
    }
    var s = state;
    if (!s || !s.tiers) return;
    var lobby = craft.detectLobby(s);
    if (!lobby || lobby.name !== 'Desert Maze') {
      craft.dlog('firePityRefresh skipped: not Desert Maze');
      return;
    }

    var materialTier = s.tiers[fromRarity];
    if (!materialTier) {
      craft.dlog('firePityRefresh: no materialTier for fromRarity', fromRarity);
      return;
    }
    var petalName = craft.getCraftPetalName(s, petalIdx);
    if (!petalName) {
      craft.dlog('firePityRefresh: no petalName for petalIdx', petalIdx);
      return;
    }
    craft.dlog('Pity Update: ' + materialTier.name + ' ' + petalName);
    craft.fetchPityForTier(materialTier.name, petalName);
  };

  /**
   * Updates this crafting menu's pity rates for a single petal type.
   */
  craft.updatePity = function (rarity, petalIdx, pity) {
    const tierName = state.tiers[rarity + 1]?.name;
    const petalName = state.petalConfigs[petalIdx]?.name;
    if (tierName && petalName) {
      // Multiply by 100 because it is displayed as a percentage
      craft.pityRates[tierName][petalName] = pity * 100;
    }
  }

  craft.detectLobby = function (s) {
    if (!s || !Array.isArray(s.tiers)) return null;
    var names = s.tiers.map(function (t) { return t && t.name; });
    for (var i = 0; i < craft.LOBBY_PRESETS.length; i++) {
      var preset = craft.LOBBY_PRESETS[i];
      if (preset.tiers.length !== names.length) continue;
      var ok = true;
      for (var j = 0; j < preset.tiers.length; j++) {
        if (preset.tiers[j] !== names[j]) { ok = false; break; }
      }
      if (!ok) continue;
      if (typeof preset.match === 'function' && !preset.match(s)) continue;
      return preset;
    }
    return null;
  };

  craft._tooltipCache = new Map();
  craft._tooltipCacheKeys = [];
  craft._TOOLTIP_CACHE_MAX = 200;
  craft.getTooltipBitmap = function (petalIdx, rarity) {
    var key = petalIdx + '|' + rarity;
    var hit = craft._tooltipCache.get(key);
    if (hit) return hit;
    if (typeof petalTooltip !== 'function') return null;
    var src = petalTooltip(petalIdx, rarity);
    if (!src || !src.width || !src.height) return null;
    var off = (typeof OffscreenCanvas !== 'undefined')
      ? new OffscreenCanvas(src.width, src.height)
      : document.createElement('canvas');
    off.width = src.width; off.height = src.height;
    try { off.getContext('2d').drawImage(src, 0, 0); } catch (_) { return null; }
    craft._tooltipCache.set(key, off);
    craft._tooltipCacheKeys.push(key);
    if (craft._tooltipCacheKeys.length > craft._TOOLTIP_CACHE_MAX) {
      craft._tooltipCache.delete(craft._tooltipCacheKeys.shift());
    }
    return off;
  };

  craft._searchDebounceTimer = null;
  craft._SEARCH_DEBOUNCE_MS = 80;

  craft.clearCellCaches = function () {
    craft._tooltipCache.clear();
    craft._tooltipCacheKeys.length = 0;
  };

  craft._pageActive = true;
  (function () {
    if (typeof document === 'undefined') return;
    function update() {
      craft._pageActive = !document.hidden &&
        (typeof document.hasFocus !== 'function' || document.hasFocus());
    }
    update();
    document.addEventListener('visibilitychange', update, { passive: true });
    window.addEventListener('focus', update, { passive: true });
    window.addEventListener('blur', update, { passive: true });
    window.addEventListener('pageshow', update, { passive: true });
  })();

  craft.injectStyles = function () {
    if (document.getElementById('craftMenuStyles')) return;
    var st = document.createElement('style');
    st.id = 'craftMenuStyles';
    st.textContent =
      '#menus2 #craftMenuPanel{left:60px;bottom:-500px;}' +
      '#craftMenuGridWrapper,#craftMenuGridWrapper *{transition:none !important;}' +
      '#menus2 #craftMenuPanel.active{left:60px;bottom:5px;}' +
      '#craftMenuPanel ::-webkit-scrollbar{width:8px;height:8px;}' +
      '#craftMenuPanel ::-webkit-scrollbar-track{background:transparent;}' +
      '#craftMenuPanel ::-webkit-scrollbar-thumb{background:#B17F49;border-radius:4px;}' +
      '#craftMenuPanel ::-webkit-scrollbar-thumb:hover{background:#9d6f3d;}' +
      '#craftMenuPanel ::-webkit-scrollbar-corner{background:transparent;}' +
      '#craftMenuSearch::placeholder{color:#777;}' +
      '#craftMenuSearch::-webkit-input-placeholder{color:#777;}' +

      '@keyframes craftMenuSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}' +
      '.craftMenuSpinning{animation:craftMenuSpin 0.5s linear infinite;transform-origin:center center;}';
    (document.head || document.documentElement).appendChild(st);
  };

  craft.MENU_SCALE = 0.7;

  craft.applyPanelSize = function () {
    if (!craft.panel || !craft.layer) return;
    var s = Math.min(craft.MENU_SCALE, (window.innerHeight - 20) / (PANEL_H + 7), (window.innerWidth - 70) / (PANEL_W + 7));
    s = Math.max(0.25, s);
    craft._scale = s;
    var gridH = craft._gridH != null ? craft._gridH : GRID_FULL_H;
    var panelH = PANEL_H - (GRID_FULL_H - gridH);
    craft.panel.style.width = ((PANEL_W + 7) * s) + 'px';
    craft.panel.style.height = ((panelH + 7) * s) + 'px';
    craft.layer.style.height = panelH + 'px';
    craft.panel.style.borderWidth = (7 * s) + 'px';
    craft.layer.style.left = (-3.5 * s) + 'px';
    craft.layer.style.top = (-3.5 * s) + 'px';
    craft.layer.style.transform = 'scale(' + s + ')';
  };

  craft.computeIconSize = function () {
    return 60;
  };

  craft.updateButtonVisibility = function () {
    if (!craft.btn) return;
    var s = state;

    var currentUsername = s && s.username;
    if (currentUsername && currentUsername !== craft._lastUsername) {
      craft._lastUsername = currentUsername;
      craft._loginAt = performance.now();
      craft.pityInitialized = false;
      craft.dlog('login detected (' + currentUsername +
        '); /pity init scheduled for ' + craft.POST_LOGIN_PITY_DELAY_MS + 'ms later');
    }
    var names = (s && Array.isArray(s.tiers)) ? s.tiers.map(function (t) { return t && t.name; }) : null;
    var sig = names ? names.join('|') : null;
    var lobby = craft.detectLobby(s);
    if (sig !== craft._lastTiersSig) {
      craft._lastTiersSig = sig;
      craft.dlog('tiers update; matched preset=' + (lobby && lobby.name) + '; tiers=', names);

      craft.pityInitialized = false;
      craft.clearCellCaches();
      craft._fsWidth = null;
    }
    var shouldShow = craft.useCraftingProtocol || !!lobby;
    var newDisplay = shouldShow ? '' : 'none';
    if (craft.btn.style.display !== newDisplay) {
      craft.btn.style.display = newDisplay;
      if (!shouldShow) {
        if (craft.panel) craft.setOpen(false, true);
        if (craft.tip) craft.tip.style.display = 'none';
        craft.hoverEntry = null;
      }
    }
  };

  craft.inject = function () {
    try {
      craft.injectStyles();
      var c = document.getElementById('bottomButtons');
      if (!c) {
        if (craft.injectAttempts++ < 100) setTimeout(craft.inject, 200);
        return;
      }

// Mob Gallery
var galleryBtn = document.getElementById('galleryMenuButton');
var galleryPanel = document.getElementById('galleryMenuPanel');

if (!galleryPanel) {
    galleryPanel = document.createElement('div');
    galleryPanel.id = 'galleryMenuPanel';
    galleryPanel.className = 'menu';

    galleryPanel.style.background = '#e8d98b';
    galleryPanel.style.borderColor = '#c4b66e';

    document.getElementById('menus2').appendChild(galleryPanel);
}

var galleryHandle = createMoveHandle(galleryPanel, 'gallery', 'top:4px;right:38px;width:26px;height:26px;');

var galleryClose = document.createElement('div');
galleryClose.setAttribute('role', 'button');
galleryClose.setAttribute('aria-label', 'Close');
galleryClose.style.cssText =
    'position:absolute;top:4px;right:6px;width:26px;height:26px;box-sizing:border-box;' +
    'border:3px solid #974545;border-radius:4px;background:#bb5555;cursor:pointer;' +
    'display:flex;align-items:center;justify-content:center;z-index:5;';
galleryClose.innerHTML =
    '<svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="#e9c3c3" stroke-width="3" ' +
    'stroke-linecap="round" style="display:block;pointer-events:none"><path d="M2 2 L12 12 M12 2 L2 12"/></svg>';
galleryClose.addEventListener('mouseenter', function () { galleryClose.style.filter = 'brightness(1.1)'; });
galleryClose.addEventListener('mouseleave', function () { galleryClose.style.filter = ''; });
galleryClose.addEventListener('click', function () {
    galleryPanel.classList.remove('active');
    galleryTooltip.style.display = 'none';
});

galleryPanel.append(galleryHandle, galleryClose);

if (!galleryBtn) {
    galleryBtn = document.createElement('button');
    galleryBtn.id = 'galleryMenuButton';

    galleryBtn.style.width = '40px';
    galleryBtn.style.height = '40px';
    galleryBtn.style.background = '#e8d98b';
    galleryBtn.style.border = '4px solid #c4b66e';
    galleryBtn.style.color = '#fff';
    galleryBtn.style.cursor = 'pointer';

galleryBtn.addEventListener('click', function () {
    var opening = !galleryPanel.classList.contains('active');

    if (opening) closeSiblingMenus(galleryPanel);
    galleryPanel.classList.toggle('active');

    if (opening) {
        renderGalleryGrid();
    }
});

    c.appendChild(galleryBtn);
}

if (!window.galleryKeyListenerAdded) {
    window.galleryKeyListenerAdded = true;

    document.addEventListener('keydown', function (e) {
        if (e.key.toLowerCase() !== 'x') return;

        if (
            e.target.tagName === 'INPUT' ||
            e.target.tagName === 'TEXTAREA' ||
            e.target.isContentEditable
        ) return;

var opening = !galleryPanel.classList.contains('active');

if (opening) closeSiblingMenus(galleryPanel);
galleryPanel.classList.toggle('active');

if (opening) {
    renderGalleryGrid();
}
    });
}

var galleryTooltip = document.getElementById('galleryTooltip');

if (!galleryTooltip) {
    galleryTooltip = document.createElement('canvas');
    galleryTooltip.id = 'galleryTooltip';

    galleryTooltip.style.cssText =
        'position:fixed;' +
        'display:none;' +
        'pointer-events:none;' +
        'z-index:2000;' +
        'image-rendering:auto;';

    document.body.appendChild(galleryTooltip);
}

var galleryObserver = null;

function renderGalleryGrid() {
    var s = state;

    if (!s || !Array.isArray(s.mobConfigs) || !Array.isArray(s.tiers)) {
        console.warn('[Gallery] Game state is not ready yet.');
        return;
    }

    if (galleryPanel.dataset.rendered === 'true') return;

    var mobs = s.mobConfigs;
    var tiers = s.tiers;
    var iconSize = 54;
    var cellSize = 54;
    var mobLabelWidth = 150;

    var killData =
        s.MOBS_KILLED && typeof s.MOBS_KILLED === 'object'
            ? s.MOBS_KILLED
            : {};

    var oldWrapper = document.getElementById('galleryMenuGridWrapper');
    var savedScrollTop = oldWrapper ? oldWrapper.scrollTop : 0;
    var savedScrollLeft = oldWrapper ? oldWrapper.scrollLeft : 0;

    if (galleryObserver) {
        galleryObserver.disconnect();
    }

    galleryPanel.replaceChildren();
    galleryPanel.append(galleryHandle, galleryClose);

    galleryPanel.style.display = 'flex';
    galleryPanel.style.flexDirection = 'column';
    galleryPanel.style.overflow = 'hidden';

    var wrapper = document.createElement('div');
    wrapper.id = 'galleryMenuGridWrapper';

    wrapper.style.cssText =
        'flex:1 1 auto;' +
        'overflow-x:scroll;' +
        'overflow-y:auto;' +
        'min-width:0;' +
        'min-height:0;';

    galleryPanel.appendChild(wrapper);

    var mobRows = [];

    mobs.forEach(function (mob, mobIndex) {
        if (!mob || !Array.isArray(mob.tiers)) return;

        mobRows.push({
            mob: mob,
            mobIndex: mobIndex
        });
    });

    if (mobRows.length === 0) {
        var emptyMessage = document.createElement('div');

        emptyMessage.textContent = 'Mob Gallery is empty.';
        emptyMessage.style.cssText =
            'padding:20px;' +
            'font-family:Ubuntu,sans-serif;' +
            'font-size:16px;' +
            'font-weight:bold;' +
            'color:#fff;' +
            'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;';

        wrapper.appendChild(emptyMessage);
        galleryPanel.dataset.rendered = 'true';
        return;
    }

var gridColumns =
    mobLabelWidth + 'px repeat(' + tiers.length + ',' + cellSize + 'px)';

var gridStyle =
    'display:grid;' +
    'grid-template-columns:' + gridColumns + ';' +
    'gap:5px;' +
    'align-items:center;' +
    'width:max-content;';

var header = document.createElement('div');
header.style.cssText = gridStyle;
wrapper.appendChild(header);

header.appendChild(document.createElement('div'));

tiers.forEach(function (tier) {
    var heading = document.createElement('div');

    heading.textContent = tier.name || '';
    heading.style.cssText =
        'width:' + cellSize + 'px;' +
        'font-family:Ubuntu,sans-serif;' +
        'font-size:10px;' +
        'font-weight:bold;' +
        'text-align:center;' +
        'color:' + (tier.color || '#fff') + ';' +
        'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;' +
        'overflow:hidden;' +
        'text-overflow:ellipsis;' +
        'white-space:nowrap;';

    header.appendChild(heading);
});

galleryObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;

        var host = entry.target;

        if (host._renderIcon) {
            host._renderIcon();
            host._renderIcon = null;
        }

        galleryObserver.unobserve(host);
    });
}, {
    root: wrapper,
    rootMargin: '100px'
});

mobRows.forEach(function (row) {
    var mob = row.mob;
    var mobIndex = row.mobIndex;

    var mobRow = document.createElement('div');
    mobRow.style.cssText = gridStyle + 'margin-bottom:5px;';
    wrapper.appendChild(mobRow);

    var name = document.createElement('div');
    name.textContent = mob.name || ('Mob ' + mobIndex);
    name.style.cssText =
        'width:' + mobLabelWidth + 'px;' +
        'overflow:hidden;' +
        'text-overflow:ellipsis;' +
        'white-space:nowrap;' +
        'font-family:Ubuntu,sans-serif;' +
        'font-size:13px;' +
        'font-weight:bold;' +
        'color:#fff;' +
        'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;';

    mobRow.appendChild(name);

    tiers.forEach(function (_, rarityIndex) {
        var mobTier = mob.tiers[rarityIndex];
        var host = document.createElement('div');

        host.style.cssText =
            'box-sizing:border-box;' +
            'position:relative;' +
            'width:' + cellSize + 'px;' +
            'height:' + cellSize + 'px;' +
            'display:flex;' +
            'align-items:center;' +
            'justify-content:center;' +
            'padding-top:0.25px;' +
            'background:#c4b66e;' +
            'border-radius:6px;' +
            'overflow:hidden;';

        var mobKillData = killData[String(mobIndex)];

        var killCount = Number(
            mobKillData?.tiers?.[String(rarityIndex)] ?? 0
        );

        if (!mobTier || !(killCount > 0)) {
            mobRow.appendChild(host);
            return;
        }

        if (killCount > 1) {
            var amountLabel = document.createElement('div');

            var formattedAmount =
                typeof formatAmount === 'function'
                    ? formatAmount(killCount)
                    : String(killCount);

            amountLabel.textContent = 'x' + formattedAmount + '';
            amountLabel.style.cssText =
                'position:absolute;' +
                'top:1px;' +
                'right:3px;' +
                'z-index:2;' +
                'font-family:Ubuntu,sans-serif;' +
                'font-size:10px;' +
                'font-weight:bold;' +
                'white-space:nowrap;' +
                'color:#fff;' +
                'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;' +
                'pointer-events:none;';

            host.appendChild(amountLabel);
        }

        host._renderIcon = function () {
            try {
                var source = getWaveIcon({
                    index: mobIndex,
                    rarity: rarityIndex,
                    size: iconSize
                });

                if (!source || !source.width || !source.height) return;

                var iconCanvas = document.createElement('canvas');
                iconCanvas.width = source.width;
                iconCanvas.height = source.height;

                iconCanvas.style.cssText =
                    'width:100%;' +
                    'height:100%;' +
                    'display:block;' +
                    'pointer-events:none;';

                iconCanvas.getContext('2d').drawImage(source, 0, 0);
                host.appendChild(iconCanvas);
            } catch (err) {
                console.warn(
                    '[Gallery] Failed to draw mob icon:',
                    mobIndex,
                    rarityIndex,
                    err
                );
            }
        };

        galleryObserver.observe(host);

        host.addEventListener('mouseenter', function () {
            if (typeof mobTooltip !== 'function') return;

            var tooltipSource = mobTooltip(mobIndex, rarityIndex);

            if (
                !tooltipSource ||
                !tooltipSource.width ||
                !tooltipSource.height
            ) return;

            var bw = 350;
            var bh = 350 * tooltipSource.height / tooltipSource.width;

            galleryTooltip.width = bw;
            galleryTooltip.height = bh;

            var tooltipCtx = galleryTooltip.getContext('2d');

            tooltipCtx.clearRect(0, 0, bw, bh);
            tooltipCtx.imageSmoothingEnabled = true;
            tooltipCtx.imageSmoothingQuality = 'high';
            tooltipCtx.drawImage(tooltipSource, 0, 0, bw, bh);

            galleryTooltip.style.width = bw + 'px';
            galleryTooltip.style.height = bh + 'px';
            galleryTooltip.style.display = 'block';

            var rect = host.getBoundingClientRect();

            var x = rect.left + rect.width / 2 - bw / 2;
            var y = rect.top - bh - 10;

            x = Math.max(0, Math.min(x, window.innerWidth - bw));
            y = Math.max(0, Math.min(y, window.innerHeight - bh));

            galleryTooltip.style.left = x + 'px';
            galleryTooltip.style.top = y + 'px';
        });

        host.addEventListener('mouseleave', function () {
            galleryTooltip.style.display = 'none';
        });

        mobRow.appendChild(host);
    });
});

    wrapper.scrollTop = savedScrollTop;
    wrapper.scrollLeft = savedScrollLeft;

    galleryPanel.dataset.rendered = 'true';
}

window.refreshMobGallery = function () {
    if (!galleryPanel) return;

    galleryPanel.dataset.rendered = 'false';

    if (galleryPanel.classList.contains('active')) {
        renderGalleryGrid();
    }
};

if (!document.getElementById('galleryMenuStyles')) {
    var style = document.createElement('style');
    style.id = 'galleryMenuStyles';

    style.textContent =
        '#menus2 #galleryMenuPanel.movable{height:326px;padding-top:34px;}' +
        '#galleryMenuGridWrapper::-webkit-scrollbar{' +
            'width:10px;height:10px;' +
        '}' +
        '#galleryMenuGridWrapper::-webkit-scrollbar-track{' +
            'background:rgba(0,0,0,0.12);border-radius:4px;' +
        '}' +
        '#galleryMenuGridWrapper::-webkit-scrollbar-thumb{' +
            'background:rgba(0,0,0,0.35);border-radius:4px;' +
        '}' +
        '#galleryMenuGridWrapper::-webkit-scrollbar-thumb:hover{' +
            'background:rgba(0,0,0,0.55);' +
        '}';

    document.head.appendChild(style);
}

      if (document.getElementById('craftMenuButton')) return;

      craft.btn = document.createElement('button');
      craft.btn.id = 'craftMenuButton';
      craft.btn.tabIndex = -1;
      craft.btn.style.width = '40px';
      craft.btn.style.height = '40px';
      craft.btn.style.backgroundColor = '#db9d5a';
      craft.btn.style.border = '4px solid #a47040';
      craft.btn.style.display = 'none';

      craft.panel = document.createElement('div');
      craft.panel.id = 'craftMenuPanel';
      craft.panel.className = 'menu';

      craft.panel.style.cssText =
        'box-sizing:border-box;padding:0;overflow:hidden;background:#DB9D5A;' +
        'border:7px solid #B17F49;border-radius:0;font-family:Ubuntu,sans-serif;color:#fff;';
      craft.layer = document.createElement('div');
      craft.layer.style.cssText =
        'position:absolute;left:-3.5px;top:-3.5px;width:' + PANEL_W + 'px;height:' + PANEL_H + 'px;' +
        'transform-origin:0 0;transition:none;';
      craft.panel.appendChild(craft.layer);
      craft.applyPanelSize();
      (document.getElementById('menus2') || document.body).appendChild(craft.panel);
      new MutationObserver(function () { craft._syncOpenState(); })
        .observe(craft.panel, { attributes: true, attributeFilter: ['class'] });

      craft.tip = document.createElement('div');
      craft.tip.id = 'craftMenuTooltip';
      craft.tip.style.cssText =
        'position:fixed;pointer-events:none;display:none;z-index:99999;' +
        'background:transparent;';
      craft.tipCanvas = document.createElement('canvas');
      craft.tip.appendChild(craft.tipCanvas);
      document.body.appendChild(craft.tip);
      craft.initBoard();

      craft.btn.addEventListener('click', craft.togglePanel);
      window.addEventListener('resize', craft.applyPanelSize);
      c.appendChild(craft.btn);
      c.appendChild(galleryBtn);
      addMenuButtonIcon(craft.btn, ICON_CRAFT);
      addMenuButtonIcon(galleryBtn, ICON_GALLERY);
      addMenuButtonIcon(c.querySelector('#inventory'), ICON_INVENTORY);

      document.addEventListener('keydown', function (e) {
        if (e.key !== 'c' && e.key !== 'C') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (!craft.btn || craft.btn.style.display === 'none') return;
        var ae = document.activeElement;
        if (ae) {
          var tag = ae.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ae.isContentEditable) return;
        }
        e.preventDefault();
        craft.togglePanel();
      });

      craft.setupCraftChatLogger();

      craft.updateButtonVisibility();
      setInterval(craft.updateButtonVisibility, 500);

      setInterval(craft.fetchInitialPity, craft.PITY_INIT_POLL_MS);
    } catch (err) {
      craft.derror('inject failed', err);
    }
  };

  craft.scheduleResult = function (result) {
    if (!craft.craftResult || craft.craftResult.type !== 'pending') return;
    if (!craft.board) return;
    craft.board.receiveResult(result);
    craft.startLoop();
  }

  craft.setupCraftChatLogger = function () {
    craft.dlog('craft chat listener registered');
    onChatMessage(function (evt) {

      if (!evt) return;
      var msg = String(evt.message || '');

      var ok = /Crafted\s+(\d+)\b[^()]*\((\d+)\s*left/i.exec(msg);
      if (ok) {
        var gained = parseInt(ok[1], 10);
        craft.dlog('craft success (Desert), crafted ' + gained + ', ' + ok[2] + ' left');
        var prevS = craft.craftResult || {};
        craft.scheduleResult({
          type: 'success',
          delta: gained,
          petalIdx: prevS.petalIdx,
          fromRarity: prevS.fromRarity,
          slots: prevS.slots,
        });
        craft.firePityRefresh(prevS.petalIdx, prevS.fromRarity);
        return;
      }

      var lineMulti = /Mass\s*craft[^|]*?Success:\s*(\d+)\s*\|\s*(?:cosumed|consumed):\s*(\d+)/i.exec(msg);
      if (lineMulti) {
        var gained = parseInt(lineMulti[1], 10);
        var consumedMulti = parseInt(lineMulti[2], 10);
        if (gained > 0) {
          craft.dlog('craft success (Line multi), crafted ' + gained);
          var prevS = craft.craftResult || {};
          craft.scheduleResult({
            type: 'success',
            delta: gained,
            petalIdx: prevS.petalIdx,
            fromRarity: prevS.fromRarity,
            slots: prevS.slots,
          });
        } else {
          var attemptsMulti = Math.max(1, Math.round(consumedMulti / 5));
          craft.dlog('craft failed (Line multi, 0 gained), consumed ' + consumedMulti + ', ~' + attemptsMulti + ' attempts');
          var prevF = craft.craftResult || {};
          craft.scheduleResult({
            type: 'fail',
            attempts: attemptsMulti,
            petalIdx: prevF.petalIdx,
            fromRarity: prevF.fromRarity,
            slots: prevF.slots,
          });
        }
        return;
      }

      if (/^Crafted\s+[A-Za-z]/.test(msg) && !/\(/.test(msg) && !/Mass\s*craft/i.test(msg)) {
        craft.dlog('craft success (Line single), crafted 1');
        var prevS = craft.craftResult || {};
        craft.scheduleResult({
          type: 'success',
          delta: 1,
          petalIdx: prevS.petalIdx,
          fromRarity: prevS.fromRarity,
          slots: prevS.slots,
        });
        return;
      }

      var fail = /[Cc]raft[^()]*?fail[^()]*?(\d+)\s*attempt[^()]*\((\d+)\s*left/i.exec(msg);
      if (fail) {
        var attempts = parseInt(fail[1], 10);
        craft.dlog('craft failed (Desert), ' + fail[2] + ' left');

        var prevF = craft.craftResult || {};
        craft.scheduleResult({
          type: 'fail',
          attempts: attempts,
          petalIdx: prevF.petalIdx,
          fromRarity: prevF.fromRarity,
          slots: prevF.slots,
        });
        craft.firePityRefresh(prevF.petalIdx, prevF.fromRarity);
        return;
      }

      var lineFail = /Craft\s*failed!?\s*You\s+(?:cosumed|consumed)\s+(\d+)/i.exec(msg);
      if (lineFail) {
        var consumed = parseInt(lineFail[1], 10);

        var attempts = Math.max(1, Math.round(consumed / 5));
        craft.dlog('craft failed (Line), consumed ' + consumed + ', ~' + attempts + ' attempts');
        var prevF = craft.craftResult || {};
        craft.scheduleResult({
          type: 'fail',
          attempts: attempts,
          petalIdx: prevF.petalIdx,
          fromRarity: prevF.fromRarity,
          slots: prevF.slots,
        });
        return;
      }

    });
  };

  craft.togglePanel = function () {
    if (!craft.panel) return;
    craft.setOpen(!craft.isOpen);
  };

  craft.setOpen = function (open) {
    if (!craft.panel) return;
    open = !!open;
    if (open) closeSiblingMenus(craft.panel);
    craft.panel.classList.toggle('active', open);
    craft._syncOpenState();
  };

  craft._syncOpenState = function () {
    if (!craft.panel) return;
    var open = craft.panel.classList.contains('active');
    if (open === craft.isOpen) return;
    craft.isOpen = open;
    if (open) {
      craft.applyPanelSize();
      craft.invGrid && craft.invGrid.prime();
      craft.render();
      craft._invSigLast = craft._inventorySig(state);
    } else {
      craft.hoverEntry = null;
      if (craft.tip) craft.tip.style.display = 'none';
      craft._visibleUntil = performance.now() + 400;
    }
    craft.startLoop();
  };

  craft.applyPanelTransform = function () {};
  craft.updatePanelAnim = function () {};

  craft.clearCraft = function () {
    craft.craftSlots = [0, 0, 0, 0, 0];
    craft.craftPetalIdx = null;
    craft.craftRarity = null;
  };

  craft.setCraftResult = function (result) {
    var t = ++craft.craftResultToken;
    craft.craftResult = result;
    if (result && result.type === 'pending' && craft.board) craft.board.beginCraft();
    craft.startLoop();
    craft.refresh();

    if (result && result.type === 'success') return;
    setTimeout(function () {
      if (craft.craftResultToken === t) {
        craft.craftResult = null;
        craft.refresh();
      }
    }, craft.CRAFT_RESULT_TTL_MS);
  };

  /**
   * Aborts the craft attempt by setting `craftResult` to `null`.
   */
  craft.abortCraft = function () {
    craft.craftResult = null;
    clearInterval(craft.poll);
    craft.clearCraft();
    if (craft.board) craft.board.abort();
    craft.refresh();
  }

  craft._streak = 0;
  craft._streakKey = null;
  craft._streakUntil = 0;

  craft.stagedTotal = function () {
    var t = 0;
    for (var i = 0; i < 5; i++) t += craft.craftSlots[i];
    return t;
  };

  craft.isPending = function () {
    return !!craft.craftResult && craft.craftResult.type === 'pending';
  };

  craft.canUseCell = function (petalIdx, rarIdx, displayed) {
    if (craft.isPending() || displayed <= 0) return false;
    if (!(state.tiers && state.tiers[rarIdx + 1])) return false;
    var selected = craft.craftPetalIdx === petalIdx && craft.craftRarity === rarIdx;
    return displayed >= 5 || (selected && craft.stagedTotal() >= 5);
  };

  craft.loadCraft = function (petalIdx, rarity, owned, shift) {
    if (craft.isPending()) return false;
    if (!(state.tiers && state.tiers[rarity + 1])) return false;

    var same = craft.craftPetalIdx === petalIdx && craft.craftRarity === rarity;
    var staged = same ? craft.stagedTotal() : 0;
    var available = owned - staged;
    if (available <= 0) return false;

    var key = petalIdx + '|' + rarity;
    var now = performance.now();
    craft._streak = (craft._streakKey === key && now < craft._streakUntil) ? craft._streak + 1 : 1;
    craft._streakKey = key;
    craft._streakUntil = now + 500;

    var amount = Math.min(shift ? available : 5 * craft._streak, available);

    if (craft.craftResult) {
      craft.craftResult = null;
      craft.craftResultToken++;
    }
    if (craft._simNextOutcome != null) {
      craft.dlog('re-stage cleared pending SimCraft outcome:', craft._simNextOutcome);
      craft._simNextOutcome = null;
    }

    craft.craftPetalIdx = petalIdx;
    craft.craftRarity = rarity;
    var total = staged + amount;
    var extra = total % 5;
    var per = (total - extra) / 5;
    var counts = [];
    for (var i = 0; i < 5; i++) counts.push(per + (i < extra ? 1 : 0));
    craft.craftSlots = counts;
    return true;
  };

  craft.computeRows = function (s) {
    var petalIdxSet = new Set();
    Object.keys(s.inventory).forEach(function (tn) {
      var petals = s.inventory[tn] || {};
      Object.keys(petals).forEach(function (pid) {
        if (petals[pid] > 0) petalIdxSet.add(Number(pid));
      });
    });
    var rows = Array.from(petalIdxSet);
    rows.sort(function (a, b) {
      var an = (s.petalConfigs[a] || {}).name || '';
      var bn = (s.petalConfigs[b] || {}).name || '';
      return an.localeCompare(bn);
    });
    var emptyInventory = !rows.length;
    if (craft.searchQuery) {
      var q = craft.searchQuery.toLowerCase();
      rows = rows.filter(function (idx) {
        var name = ((s.petalConfigs[idx] || {}).name || '').toLowerCase();
        return name.indexOf(q) !== -1;
      });
    }
    return { rows: rows, emptyInventory: emptyInventory };
  };

  craft.rowSignature = function (rows, tiers) {
    var names = (tiers || []).map(function (t) { return t && t.name; }).join(',');
    return rows.join(',') + '|' + names + '|' + craft.searchQuery;
  };

  craft.paintCell = function (cell) {
    var tier = state.tiers[cell.rarIdx];
    var owned = (state.inventory[tier.name] || {})[cell.petalIdx] || 0;
    var selected = cell.petalIdx === craft.craftPetalIdx && cell.rarIdx === craft.craftRarity;
    var displayed = owned - (selected ? craft.stagedTotal() : 0);
    var usable = craft.canUseCell(cell.petalIdx, cell.rarIdx, displayed);
    var el = cell.el;
    cell.owned = owned;
    cell.displayed = displayed;
    cell.usable = usable;
    if (displayed > 0) {
      if (cell.shownCount !== displayed) {
        el.replaceChildren(craft.invGrid.cellCanvas(cell.petalIdx, cell.rarIdx, displayed, cell.size));
        cell.shownCount = displayed;
      }
      el.style.cursor = usable ? 'pointer' : 'default';
      el.style.filter = usable ? '' : 'grayscale(1)';
      el.style.opacity = usable ? '' : '0.55';
    } else {
      if (cell.shownCount) {
        el.replaceChildren();
        craft.invGrid.release(cellKey(cell.petalIdx, cell.rarIdx));
        cell.shownCount = 0;
        var h = craft.hoverEntry;
        if (h && h.index === cell.petalIdx && h.rarity === cell.rarIdx) {
          craft.hoverEntry = null;
          craft.tip.style.display = 'none';
        }
      }
      el.style.cursor = 'default';
      el.style.filter = '';
      el.style.opacity = '';
    }
  };

  craft.refresh = function () {
    if (!craft.panel || !craft.isOpen) return;
    if (craft.board && craft.board.resultAnimating()) { craft._refreshDeferred = true; return; }
    var s = state;
    var intact = !!(craft._grid && craft._grid.isConnected && s && s.inventory && s.tiers && s.petalConfigs);
    if (intact) {
      intact = craft.rowSignature(craft.computeRows(s).rows, s.tiers) === craft._rowSig;
    }
    if (!intact) {
      craft.render();
      return;
    }
    craft.diffInventoryForPops(s);
    for (var i = 0; i < craft._cells.length; i++) craft.paintCell(craft._cells[i]);
    craft.board.sync();
  };

  craft.doCraft = function () {
    if (craft.craftPetalIdx == null || craft.craftRarity == null) return;
    var s = state;
    if (!s) return;
    var total = 0;
    for (var i = 0; i < 5; i++) total += craft.craftSlots[i];
    if (total === 0) return;

    if (craft._simNextOutcome != null) {
      var simOutcome = craft._simNextOutcome === 'roll' ? undefined : craft._simNextOutcome;
      craft._simNextOutcome = null;
      var sim = craft._runSimulation(craft.craftPetalIdx, craft.craftRarity, total, simOutcome);
      craft.dlog('Craft Simulation Results:', sim);
      return;
    }
    var tierName = (s.tiers[craft.craftRarity] || {}).name || '';
    var petalName = craft.getCraftPetalName(s, craft.craftPetalIdx);

    if (craft.useCraftingProtocol) {
      state.socket.talk(SERVER_BOUND.CRAFT_REQUEST, {
        rarity: craft.craftRarity,
        petalId: craft.craftPetalIdx,
        amount: total,
      });
    } else {
      sendChatMessage('/craft ' + tierName + ' ' + petalName + ' ' + total);
    }

    craft.setCraftResult({
      type: 'pending',
      delta: total,
      petalIdx: craft.craftPetalIdx,
      fromRarity: craft.craftRarity,
      slots: craft.craftSlots.slice(),
      startedAt: performance.now(),
    });

    var snapshot = JSON.stringify(s.inventory);
    var deadline = Date.now() + 3000;
    craft.poll = setInterval(function () {
      var st = state;
      var fresh = JSON.stringify(st && st.inventory);
      if (fresh !== snapshot || Date.now() > deadline) {
        clearInterval(craft.poll);
        craft.clearCraft();

        if (!craft.craftResult) craft.refresh();
      }
    }, 100);
  };

  craft.mixWithWhite = function (hex, amount) {
    var m = /^#?([\da-fA-F]{6})$/.exec(hex || '');
    if (!m) return '#ffffff';
    var n = parseInt(m[1], 16);
    var r = (n >> 16) & 0xff, g = (n >> 8) & 0xff, b = n & 0xff;
    r = Math.round(r + (255 - r) * amount);
    g = Math.round(g + (255 - g) * amount);
    b = Math.round(b + (255 - b) * amount);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  };

  craft.spawnSuccessBurst = function (container, cx, cy, baseColor) {
    var N = 28;
    var c0 = baseColor || '#ffd860';
    var COLORS = [c0, craft.mixWithWhite(c0, 0.35), craft.mixWithWhite(c0, 0.65), '#ffffff'];
    var duration = 900;
    for (var i = 0; i < N; i++) {
      var size = 3 + Math.random() * 5;
      var angle = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      var dist = 50 + Math.random() * 60;
      var dx = Math.cos(angle) * dist;
      var dy = Math.sin(angle) * dist;
      var color = COLORS[Math.floor(Math.random() * COLORS.length)];
      var p = document.createElement('div');
      p.style.cssText =
        'position:absolute;width:' + size + 'px;height:' + size + 'px;' +
        'background:' + color + ';border-radius:50%;pointer-events:none;' +
        'left:' + (cx - size / 2) + 'px;top:' + (cy - size / 2) + 'px;' +
        'opacity:1;will-change:transform,opacity;' +
        'transition:transform ' + duration + 'ms cubic-bezier(0.12,0.72,0.28,1),' +
                   'opacity ' + duration + 'ms ease-out;';
      container.appendChild(p);
      (function (particle, tx, ty) {
        requestAnimationFrame(function () {
          particle.style.transform = 'translate(' + tx + 'px,' + ty + 'px)';
          particle.style.opacity = '0';
        });
        setTimeout(function () {
          if (particle.parentNode) particle.parentNode.removeChild(particle);
        }, duration + 50);
      })(p, dx, dy);
    }
  };

  craft.getCraftRateText = function () {
    var rateText = '?';
    if (craft.craftRarity != null) {
      var st = state;
      var nextTier = st && st.tiers && st.tiers[craft.craftRarity + 1];
      var tn = nextTier && nextTier.name;
      if (tn) {
        var pname = craft.craftPetalIdx != null ? craft.getCraftPetalName(st, craft.craftPetalIdx) : null;
        var pityRate = pname && craft.pityRates[tn] && craft.pityRates[tn][pname];
        if (pityRate != null) {
          rateText = craft.formatRate(pityRate);
        } else {
          var rate = craft.getCraftRate(tn);
          if (rate != null) rateText = craft.formatRate(rate);
        }
      } else {
        // If next rarity doesn't exist, the craft chance is assumed to be zero
        rateText = "0";
      }
    }
    return rateText;
  };

  craft.initBoard = function () {
    if (craft.board) return;
    craft.invGrid = new CraftInventoryGrid({ clock: craft.clock, getIcon: getPetalIcon, formatAmount: formatAmount });
    craft.board = new CraftBoardView(craft, { state: state, clock: craft.clock, getIcon: getPetalIcon, formatAmount: formatAmount });
  };

  craft.diffInventoryForPops = function (s) {
    if (!craft.invGrid) return;
    var stagedTotal = 0;
    for (var i = 0; i < 5; i++) stagedTotal += craft.craftSlots[i];
    var keys = new Set();
    s.tiers.forEach(function (tier, rarIdx) {
      var inv = s.inventory[tier.name] || {};
      for (var pid in inv) {
        var staged = (+pid === craft.craftPetalIdx && rarIdx === craft.craftRarity) ? stagedTotal : 0;
        if (inv[pid] - staged > 0) keys.add(cellKey(+pid, rarIdx));
      }
    });
    craft.invGrid.diffInventory(keys);
  };

  craft.panelVisible = function () {
    return !!craft.panel && (craft.isOpen || performance.now() < (craft._visibleUntil || 0));
  };

  craft.startLoop = function () {
    if (craft._raf) return;
    craft._raf = requestAnimationFrame(craft.frame);
  };

  craft._inventorySig = function (s) {
    if (!s || !s.inventory) return '';
    var parts = [s._inventoryVersion || 0];
    for (var tn in s.inventory) {
      var p = s.inventory[tn] || {};
      for (var pid in p) if (p[pid] > 0) parts.push(tn + ':' + pid + ':' + p[pid]);
    }
    return parts.join('|');
  };

  craft.frame = function (now) {
    craft._raf = null;
    craft.clock.tick(now);
    craft.updatePanelAnim();
    var visible = craft.panelVisible();
    if (craft.isOpen && now - (craft._lastInvCheck || 0) > 150) {
      craft._lastInvCheck = now;
      if (!(craft.board && craft.board.holdsResult())) {
        var sig = craft._inventorySig(state);
        if (sig !== craft._invSigLast || craft._refreshDeferred) {
          craft._invSigLast = sig;
          craft._refreshDeferred = false;
          craft.refresh();
        }
      }
    }
    if (craft.board) craft.board.update();
    if (craft.invGrid && visible) {
      craft.invGrid.update();
    }
    if (visible || (craft.board && craft.board.busy())) {
      craft._raf = requestAnimationFrame(craft.frame);
    } else {
      craft.clock.pause();
    }
  };

  craft.queueVisibleSync = function () {
    if (craft._syncQueued) return;
    craft._syncQueued = true;
    requestAnimationFrame(function () {
      craft._syncQueued = false;
      craft.syncVisible();
    });
  };

  craft.mountCell = function (v, r, c) {
    var host = document.createElement('div');
    host.style.cssText =
      'position:absolute;left:' + (5 + c * CELL_STEP) + 'px;top:' + (r * CELL_STEP) + 'px;' +
      'box-sizing:border-box;width:' + CELL_SIZE + 'px;height:' + CELL_SIZE + 'px;' +
      'background:' + SLOT_BG + ';border-radius:1.5px;';
    craft._grid.appendChild(host);
    var entry = { host: host, cell: null };
    if (r >= v.rows.length || !v.ready) return entry;

    var cell = { el: host, petalIdx: v.rows[r], rarIdx: c, size: CELL_SIZE, owned: 0, displayed: 0, usable: false, shownCount: 0 };
    host.addEventListener('mouseenter', function () {
      if (cell.usable) host.style.background = SLOT_BG_HI;
      if (cell.displayed <= 0) return;
      craft.hoverEntry = { index: cell.petalIdx, rarity: cell.rarIdx };
      craft.showTooltip(host);
    });
    host.addEventListener('mouseleave', function () {
      host.style.background = SLOT_BG;
      if (craft.hoverEntry && craft.hoverEntry.index === cell.petalIdx && craft.hoverEntry.rarity === cell.rarIdx) {
        craft.hoverEntry = null;
        craft.tip.style.display = 'none';
      }
    });
    host.addEventListener('click', function (ev) {
      if (!cell.usable) return;
      if (craft.loadCraft(cell.petalIdx, cell.rarIdx, cell.owned, !!ev.shiftKey)) craft.refresh();
    });
    entry.cell = cell;
    craft.paintCell(cell);
    return entry;
  };

  craft.unmountCell = function (entry) {
    var cell = entry.cell;
    if (cell) {
      if (cell.shownCount) craft.invGrid.release(cellKey(cell.petalIdx, cell.rarIdx));
      var h = craft.hoverEntry;
      if (h && h.index === cell.petalIdx && h.rarity === cell.rarIdx) {
        craft.hoverEntry = null;
        craft.tip.style.display = 'none';
      }
    }
    entry.host.remove();
  };

  craft.syncVisible = function () {
    var v = craft._virt;
    if (!v || !v.wrapper.isConnected || craft._grid !== v.wrapper.firstChild) return;
    var w = v.wrapper;
    var viewH = w.clientHeight || craft._gridH || GRID_FULL_H;
    var viewW = w.clientWidth || 578;
    var r0 = Math.max(0, Math.floor(w.scrollTop / CELL_STEP) - 1);
    var r1 = Math.min(v.rowCount - 1, Math.floor((w.scrollTop + viewH) / CELL_STEP) + 1);
    var c0 = Math.max(0, Math.floor((w.scrollLeft - 5) / CELL_STEP) - 1);
    var c1 = Math.min(v.nCols - 1, Math.floor((w.scrollLeft + viewW) / CELL_STEP) + 1);
    var changed = false;

    v.mounted.forEach(function (entry, key) {
      var r = Math.floor(key / v.nCols);
      var c = key % v.nCols;
      if (r < r0 || r > r1 || c < c0 || c > c1) {
        craft.unmountCell(entry);
        v.mounted.delete(key);
        changed = true;
      }
    });

    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        var key = r * v.nCols + c;
        if (v.mounted.has(key)) continue;
        v.mounted.set(key, craft.mountCell(v, r, c));
        changed = true;
      }
    }

    if (changed) {
      craft._cells = [];
      v.mounted.forEach(function (entry) {
        if (entry.cell) craft._cells.push(entry.cell);
      });
    }
  };

  craft.render = function () {
    try {
      var s = state;
      var getIcon = getPetalIcon;

      var oldWrap = document.getElementById('craftMenuGridWrapper');
      var savedScrollTop = oldWrap ? oldWrap.scrollTop : 0;
      var savedScrollLeft = oldWrap ? oldWrap.scrollLeft : 0;
      if (oldWrap) oldWrap.remove();

      craft._grid = null;
      craft._cells = [];

      craft.board.sync();
      if (craft.board.el.parentNode !== craft.layer) craft.layer.appendChild(craft.board.el);
      craft.startLoop();

      var ready = !!(s && s.inventory && s.tiers && s.petalConfigs && typeof getIcon === 'function');
      var rows = ready ? craft.computeRows(s).rows : [];
      var tiers = ready ? s.tiers : [];
      var nCols = tiers.length || 8;
      if (ready) craft.diffInventoryForPops(s);

      var SIZE = 60;
      var gridWrapper = document.createElement('div');
      gridWrapper.id = 'craftMenuGridWrapper';
      gridWrapper.style.cssText =
        'position:absolute;left:17px;top:358.6px;width:578px;height:331.4px;' +
        'overflow-x:auto;overflow-y:auto;';
      craft.layer.appendChild(gridWrapper);

      var grid = document.createElement('div');
      grid.style.cssText = 'position:relative;width:' + (5 + nCols * CELL_STEP) + 'px;';
      gridWrapper.appendChild(grid);

      craft.invGrid.resetCells();
      craft._grid = grid;
      craft._rowSig = craft.rowSignature(rows, tiers);

      var rowCount = craft.searchQuery ? rows.length : Math.max(5, rows.length);
      craft._gridH = Math.max(0, Math.min(GRID_FULL_H, rowCount * 70 - 2));
      gridWrapper.style.height = craft._gridH + 'px';
      craft.applyPanelSize();
      grid.style.height = Math.max(0, rowCount * CELL_STEP - 10) + 'px';
      craft._virt = { rows: rows, ready: ready, nCols: nCols, rowCount: rowCount, wrapper: gridWrapper, mounted: new Map() };
      gridWrapper.scrollTop = savedScrollTop;
      gridWrapper.scrollLeft = savedScrollLeft;
      gridWrapper.addEventListener('scroll', craft.queueVisibleSync, { passive: true });
      craft.syncVisible();
    } catch (err) {
      craft.derror('render failed', err);
    }
  };

  /**
   * A helper function to convert the given success rate into a string rounded
   * to two significant figures.
   */
  craft.formatRate = function(rate) {
    if (rate >= 99.5) {
      return "100";
    } else if (rate <= 0) {
      return "0";
    } else {
      return rate.toPrecision(2);
    }
  }

  craft.showTooltip = function (target) {
    try {
      if (!craft.hoverEntry) return;
      var img = craft.getTooltipBitmap(craft.hoverEntry.index, craft.hoverEntry.rarity);
      if (!img) return;
      var bw = 350;
      var bh = 350 * img.height / img.width;
      craft.tipCanvas.width = bw;
      craft.tipCanvas.height = bh;
      var tctx = craft.tipCanvas.getContext('2d');
      tctx.clearRect(0, 0, bw, bh);
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(img, 0, 0, bw, bh);
      craft.tipCanvas.style.width = bw + 'px';
      craft.tipCanvas.style.height = bh + 'px';
      craft.tip.style.display = 'block';

      var rect = null;
      if (target && target.getBoundingClientRect) {
        rect = target.getBoundingClientRect();
      } else {
        var wrapper = document.getElementById('craftMenuGridWrapper');
        if (wrapper) rect = wrapper.getBoundingClientRect();
      }
      if (rect) {
        var x = rect.left + rect.width / 2 - 150;
        var y = rect.top - bh - 10;
        x = Math.max(0, Math.min(x, window.innerWidth - bw));
        y = Math.max(0, Math.min(y, window.innerHeight - bh));
        craft.tip.style.left = x + 'px';
        craft.tip.style.top = y + 'px';
      }
    } catch (err) {
      craft.derror('tooltip show failed', err);
    }
  };

  craft._runSimulation = function (petalIdx, rarityIdx, count, outcome) {
    var s = state;
    var pname = (s && s.petalConfigs && s.petalConfigs[petalIdx]) ? s.petalConfigs[petalIdx].name : null;
    var targetTier = s.tiers[rarityIdx + 1];
    var targetTierName = targetTier ? targetTier.name : null;
    var forced = outcome === 'success' || outcome === 'fail';
    var attemptsCount = Math.max(1, Math.floor(count / 5));
    var pity = targetTierName && craft.pityRates[targetTierName] && craft.pityRates[targetTierName][pname];
    var rateUsed = pity != null ? pity : (targetTierName ? craft.getCraftRate(targetTierName) : null);
    if (rateUsed == null) rateUsed = 50;
    var p = rateUsed / 100;
    var successes = 0;
    if (forced) {
      if (outcome === 'success') successes = Math.max(1, Math.round(attemptsCount * p));
    } else {
      var pAnySuccess = p < 1e-10
        ? Math.min(1, attemptsCount * p)
        : 1 - Math.pow(1 - p, attemptsCount);
      if (Math.random() < pAnySuccess) {
        var expected = attemptsCount * p;
        successes = Math.max(1, Math.round(expected + (Math.random() - 0.5) * Math.sqrt(expected + 1)));
        if (successes > attemptsCount) successes = attemptsCount;
        outcome = 'success';
        craft.dlog('Simulated craft: succeeded.');
      } else {
        outcome = 'fail';
        craft.dlog('Simulated craft: failed in ' + attemptsCount + ' attempt(s).');
      }
    }
    var counts = craft.craftSlots.slice();
    craft.setCraftResult({
      type: 'pending',
      delta: count,
      petalIdx: petalIdx,
      fromRarity: rarityIdx,
      slots: counts,
      startedAt: performance.now(),
    });
    craft.clearCraft();
    craft.scheduleResult(outcome === 'fail'
      ? { type: 'fail', attempts: attemptsCount, petalIdx: petalIdx, fromRarity: rarityIdx, slots: counts }
      : { type: 'success', delta: successes, petalIdx: petalIdx, fromRarity: rarityIdx, slots: counts });
    return { outcome: outcome, forced: forced, rate: rateUsed, successes: successes, attempts: attemptsCount, targetTier: targetTierName };
  };

  craftRef = craft;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', craft.inject);
  } else {
    craft.inject();
  }
})();

function CraftDebug(on) {
  if (!craftRef) return null;
  craftRef._debugMode = !!on;
  if (craftRef._debugMode) {
    globalThis.SimCraft = SimCraft;
  } else {
    craftRef._simNextOutcome = null;
    try { delete globalThis.SimCraft; } catch (_) { globalThis.SimCraft = undefined; }
  }
  return craftRef._debugMode;
}

function SimCraft(petalName, rarityName, count) {
  if (!craftRef) return null;
  if (!craftRef._debugMode) {
    console.warn('[CraftMenu] SimCraft requires debug mode. Call CraftDebug(true) first.');
    return null;
  }
  var s = state;
  if (!s || !s.petalConfigs || !s.tiers) {
    console.warn('[CraftMenu] SimCraft: no game state'); return null;
  }
  count = +count || 5;

  var outcome = null;
  var doAutoCraft = true;
  for (var ai = 3; ai < arguments.length; ai++) {
    var v = arguments[ai];
    if (typeof v === 'boolean') {
      doAutoCraft = v;
    } else if (typeof v === 'string') {
      var low = v.toLowerCase();
      if (low === 'true') doAutoCraft = true;
      else if (low === 'false') doAutoCraft = false;
      else if (low === 'success' || low === 'fail') outcome = low;
    }
  }

  var petalIdx = -1;
  for (var i = 0; i < s.petalConfigs.length; i++) {
    if (s.petalConfigs[i] && s.petalConfigs[i].name === petalName) { petalIdx = i; break; }
  }
  if (petalIdx < 0) {
    console.warn('[CraftMenu] SimCraft: petal not found:', petalName); return null;
  }

  var rarityIdx = -1;
  for (var j = 0; j < s.tiers.length; j++) {
    if (s.tiers[j] && s.tiers[j].name === rarityName) { rarityIdx = j; break; }
  }
  if (rarityIdx < 0) {
    console.warn('[CraftMenu] SimCraft: rarity not found:', rarityName); return null;
  }

  var per = Math.floor(count / 5);
  var rem = count - per * 5;
  var counts = [per, per, per, per, per];
  for (var k = 0; k < rem; k++) counts[k]++;
  craftRef.craftSlots = counts.slice();
  craftRef.craftPetalIdx = petalIdx;
  craftRef.craftRarity = rarityIdx;

  if (!doAutoCraft) {

    craftRef._simNextOutcome = (outcome === 'success' || outcome === 'fail') ? outcome : 'roll';
    if (craftRef.panel && !craftRef.isOpen) craftRef.setOpen(true);
    craftRef.render();
    craftRef.dlog('SimCraft loaded (' + petalName + ', ' + rarityName + ', ' + count + ')');
    return {
      petalName: petalName,
      rarityName: rarityName,
      count: count,
      staged: true,
      autoCraft: false,
      pendingOutcome: craftRef._simNextOutcome,
    };
  }

  craftRef._simNextOutcome = null;
  var sim = craftRef._runSimulation(petalIdx, rarityIdx, count, outcome);
  if (craftRef.panel && !craftRef.isOpen) craftRef.setOpen(true);
  craftRef.render();
  craftRef.dlog('SimCraft started:', petalName, rarityName, 'count=' + count, 'outcome=' + sim.outcome);
  return {
    petalName: petalName,
    rarityName: rarityName,
    targetTier: sim.targetTier,
    count: count,
    outcome: sim.outcome,
    forced: sim.forced,
    rate: sim.rate,
    successes: sim.successes,
    attempts: sim.attempts,
    autoCraft: true,
  };
}

var _craftDebugExposed = false;
function _maybeExposeCraftDebug() {
  if (_craftDebugExposed) return;
  var s = state;
  if (!s) return;
  var perms = (typeof s.masterPermissions === 'number')
    ? s.masterPermissions
    : (s.player && typeof s.player.masterPermissions === 'number')
      ? s.player.masterPermissions
      : 0;
  if (perms >= 1) {
    globalThis.CraftDebug = CraftDebug;
    _craftDebugExposed = true;
  }
}
setInterval(_maybeExposeCraftDebug, 1000);
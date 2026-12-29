import * as net from "./net.js";
import { mouse } from "./net.js";
import { getPetalIcon, petalTooltip } from "./renders.js";
import { uiScale } from "./canvas.js";
import { SERVER_BOUND } from "./protocol.js";
import {
    beginInventoryDragDrop,
    inventoryDragConfig,
    dragConfig,
    DRAG_TYPE_MAINDOCKER,
    DRAG_TYPE_SECONDARYDOCKER,
    settleOnSlot,
} from "./dragAndDrop.js";

const SLOT_SIZE = 45;
const TOOLTIP_WIDTH = 280;
const TOOLTIP_GAP = 8;
const MAX_PANEL_HEIGHT = 430;
const DRAG_THRESHOLD = 5;
const TAP_MS = 300;
const TAP_TO_EQUIP = true;
const TOGGLE_KEY = "z";
const EAGER_SLOTS = 40;
const HIGHEST_RARITY_FIRST = true;
const STACK_GROUP = -1;

export function formatAmount(v) {
    if (!isFinite(v)) return "∞";
    if (isNaN(v)) return "0";

    const f = (num, div, suffix) => {
        const val = num / div;
        if (!isFinite(val)) return "∞";

        const truncated = Math.floor(val * 10) / 10;
        const str = truncated.toFixed(1);

        return str.endsWith(".0") ? str.slice(0, -2) + suffix : str + suffix;
    };

    if (v >= 1e30) return f(v, 1e30, "Nv");
    if (v >= 1e27) return f(v, 1e27, "Oc");
    if (v >= 1e24) return f(v, 1e24, "Sp");
    if (v >= 1e21) return f(v, 1e21, "Sx");
    if (v >= 1e18) return f(v, 1e18, "Qt");
    if (v >= 1e15) return f(v, 1e15, "Qd");
    if (v >= 1e12) return f(v, 1e12, "t");
    if (v >= 1e9) return f(v, 1e9, "b");
    if (v >= 1e6) return f(v, 1e6, "m");
    if (v >= 1e3) return f(v, 1e3, "k");

    return Math.floor(v).toString();
}

function loadPref(key, fallback) {
    try {
        const v = localStorage.getItem("floof.inventory." + key);
        return v === null ? fallback : v;
    } catch {
        return fallback;
    }
}

function savePref(key, value) {
    try {
        localStorage.setItem("floof.inventory." + key, String(value));
    } catch {}
}

const MOVE_STYLE_ID = "movableMenuStyles";
const MOVE_STORAGE_PREFIX = "floof.menuPosition.";

const MOVE_ICON =
    '<svg viewBox="0 0 512 512" fill="#fff"><path d="m256 34.47-90.51 90.51h67.883v108.393H124.98V165.49L34.47 256l90.51 90.51v-67.883h108.393V387.02H165.49L256 477.53l90.51-90.51h-67.883V278.627H387.02v67.883L477.53 256l-90.51-90.51v67.883H278.627V124.98h67.883L256 34.47z"/></svg>';

function injectMoveStyles() {
    if (document.getElementById(MOVE_STYLE_ID)) return;

    const moveStyle = document.createElement("style");
    moveStyle.id = MOVE_STYLE_ID;
    moveStyle.textContent = `
#menus2 .menu.movable { left: var(--menu-x, 60px) !important; }
#menus2 .menu.movable.active { bottom: var(--menu-bottom, 5px) !important; }
#menus2 .menu.movable.dragging {
    scale: 1.03;
    box-shadow: 0 14px 30px rgba(0, 0, 0, 0.45);
    will-change: translate;
    transition: scale 0.2s ease-out, box-shadow 0.2s ease-out !important;
}
.menu-move {
    position: absolute;
    box-sizing: border-box;
    background: #55bb77;
    border: 3px solid #459760;
    border-radius: 4px;
    cursor: grab;
    touch-action: none;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 5;
}
.menu-move:hover { filter: brightness(1.1); }
.menu-move svg { width: 60%; height: 60%; display: block; pointer-events: none; transition: none; }
.menu-move.dragging { cursor: grabbing; filter: brightness(0.9); }
.menu-move.dragging svg { animation: menuMovePulse 0.6s ease-in-out infinite alternate; }
@keyframes menuMovePulse {
    from { transform: scale(0.8); }
    to { transform: scale(1.15); }
}
`;
    document.head.appendChild(moveStyle);
}

function loadMovePosition(storageKey) {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (Number.isFinite(saved?.x) && Number.isFinite(saved?.bottom)) return saved;
    } catch {}
    return null;
}

function saveMovePosition(storageKey, position) {
    try {
        localStorage.setItem(storageKey, JSON.stringify(position));
    } catch {}
}

export function createMoveHandle(panel, key, css) {
    injectMoveStyles();
    panel.classList.add("movable");

    const storageKey = MOVE_STORAGE_PREFIX + key;
    let position = loadMovePosition(storageKey);
    let drag = null;

    const handle = document.createElement("div");
    handle.className = "menu-move";
    handle.style.cssText = css;
    handle.setAttribute("role", "button");
    handle.setAttribute("aria-label", "Move menu");
    handle.innerHTML = MOVE_ICON;

    const clamp = (value, max) => Math.max(0, Math.min(value, max));

    const place = () => {
        if (!position || drag) return;
        panel.style.setProperty("--menu-x", clamp(position.x, window.innerWidth - panel.offsetWidth) + "px");
        panel.style.setProperty("--menu-bottom", clamp(position.bottom, window.innerHeight - panel.offsetHeight) + "px");
    };

    const target = (d) => ({
        x: clamp(d.left + d.lastX - d.startX, d.maxX),
        bottom: clamp(d.bottom - (d.lastY - d.startY), d.maxBottom),
    });

    const render = () => {
        if (!drag) return;
        drag.frame = 0;
        const t = target(drag);
        panel.style.translate = t.x - drag.left + "px " + (drag.bottom - t.bottom) + "px";
    };

    handle.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || drag) return;
        e.preventDefault();
        drag = {
            id: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            left: panel.offsetLeft,
            bottom: window.innerHeight - panel.offsetTop - panel.offsetHeight,
            maxX: window.innerWidth - panel.offsetWidth,
            maxBottom: window.innerHeight - panel.offsetHeight,
            frame: 0,
        };
        handle.setPointerCapture(e.pointerId);
        handle.classList.add("dragging");
        panel.classList.add("dragging");
    });

    handle.addEventListener("pointermove", (e) => {
        if (e.pointerId !== drag?.id) return;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        if (!drag.frame) drag.frame = requestAnimationFrame(render);
    });

    handle.addEventListener("lostpointercapture", (e) => {
        if (e.pointerId !== drag?.id) return;
        const finished = drag;
        drag = null;
        if (finished.frame) cancelAnimationFrame(finished.frame);
        position = target(finished);
        place();
        panel.style.translate = "";
        void panel.offsetWidth;
        handle.classList.remove("dragging");
        panel.classList.remove("dragging");
        saveMovePosition(storageKey, position);
    });

    window.addEventListener("resize", place);
    new ResizeObserver(place).observe(panel);
    place();

    return handle;
}

let searchTerms = [];
let stackMode = loadPref("stack", "0") === "1";
let lastRenderedVersion = -1;
let refreshQueued = false;
let needsRetry = false;
let pendingAnimate = false;

const slots = new Map();
const sections = new Map();

const menu = document.querySelector("#menus2 #inventory");

if (!menu) {
    console.warn("[inventory] #menus2 #inventory not found, inventory UI disabled");
}

const style = document.createElement("style");
style.textContent = `
#menus2 #inventory {
    display: flex; flex-direction: column; width: 285px; height: auto; max-height: min(${MAX_PANEL_HEIGHT}px, 75vh);
    padding: 5px 0 12px; overflow: hidden; border-width: 5px; border-radius: 4px;
    background-color: #5a9fdb !important; border-color: #4981b1 !important;
    color: #fff; text-align: center; font-family: "Ubuntu", "Segoe UI", Arial, sans-serif; font-weight: 700;
}
.inv-root, .inv-root * { box-sizing: border-box; transition: none; }
.inv-root { display: flex; flex-direction: column; min-height: 0; flex: 1 1 auto; }
.inv-txt { -webkit-text-stroke: 3px #1b2a3a; paint-order: stroke fill; }
.inv-title { font-size: 18px; line-height: 24px; flex: 0 0 auto; }
.inv-close { position: absolute; top: 7px; right: 6px; width: 20px; height: 20px; background: #bb5555; border: 3px solid #974545; border-radius: 4px; cursor: pointer; }
.inv-close:hover { filter: brightness(1.1); }
.inv-close::before, .inv-close::after { content: ""; position: absolute; left: 50%; top: 50%; width: 10px; height: 3px; background: #e9c3c3; transform: translate(-50%, -50%) rotate(45deg); }
.inv-close::after { transform: translate(-50%, -50%) rotate(-45deg); }
.inv-sub { font-size: 11px; line-height: 14px; margin-top: 7px; flex: 0 0 auto; }
.inv-row { margin: 9px 11px 0 14px; height: 24px; display: flex; align-items: center; flex: 0 0 auto; }
.inv-box { width: 20px; height: 20px; background: #666; border: 3px solid #333; border-radius: 2px; cursor: pointer; flex: none; position: relative; }
.inv-box.on::after { content: ""; position: absolute; inset: 2px; background: #fff; opacity: 0.85; }
.inv-lbl { font-size: 12px; margin: 0 9px 0 7px; flex: none; cursor: pointer; }
.inv-search { flex: 1; min-width: 0; height: 24px; border: 2px solid #000; background: #eee; border-radius: 0; outline: none; padding: 0 4px; font: inherit; font-size: 12px; color: #222; user-select: text; -webkit-user-select: text; }
.inv-search::placeholder { color: #888; }
.inv-list { overflow-y: auto; margin-top: 4px; scrollbar-width: none; flex: 1 1 auto; min-height: 0; }
.inv-list::-webkit-scrollbar { display: none; }
.inv-rarity { margin-top: 12px; }
.inv-rarity.inv-flat { margin-top: 0; }
.inv-divider { position: relative; height: 12px; margin: 0 23px 0 12px; }
.inv-divider::before { content: ""; position: absolute; left: 0; right: 0; top: 5px; height: 3px; background: #4981b1; border-radius: 2px; }
.inv-divider span { position: absolute; left: 50%; top: 0; transform: translateX(-50%); background: #5a9fdb; padding: 0 6px; font-size: 10px; line-height: 12px; white-space: nowrap; -webkit-text-stroke-width: 2.5px; }
.inv-slots { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; padding: 7px 8px 0; min-height: 4px; }
.inv-slot { position: relative; width: ${SLOT_SIZE}px; height: ${SLOT_SIZE}px; cursor: grab; touch-action: none; }
.inv-slot:hover { filter: brightness(1.12); }
.inv-slot canvas { width: 100%; height: 100%; display: block; pointer-events: none; }
.inv-count { position: absolute; pointer-events: none; line-height: 1; -webkit-text-stroke: 2.5px #1b2a3a; paint-order: stroke fill; }
.inv-count { right: 3px; top: 3px; font-size: 11px; }
.inv-empty { padding: 18px 8px 6px; font-size: 12px; -webkit-text-stroke: 3px #1b2a3a; paint-order: stroke fill; }
.inv-tooltip-layer { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 999999; display: none; }
.inv-tooltip-layer canvas { position: fixed; transition: none; }
`;
document.head.appendChild(style);

let root, boxEl, searchInput, listEl;
const emptyEl = document.createElement("div");
emptyEl.className = "inv-empty";

if (menu) {
    root = document.createElement("div");
    root.className = "inv-root";

    const title = document.createElement("div");
    title.className = "inv-title inv-txt";
    title.textContent = "Inventory";

    const sub = document.createElement("div");
    sub.className = "inv-sub inv-txt";
    sub.textContent = "Drag a petal to equip it";
    sub.title = "Click a petal to equip it into the first free slot, or drag it onto a slot";

    const row = document.createElement("div");
    row.className = "inv-row";

    boxEl = document.createElement("div");
    boxEl.className = "inv-box" + (stackMode ? " on" : "");
    boxEl.title = "One slot per petal type showing its highest rarity";

    const lbl = document.createElement("span");
    lbl.className = "inv-lbl inv-txt";
    lbl.textContent = "Stack";

    const toggleStack = () => {
        stackMode = !stackMode;
        boxEl.classList.toggle("on", stackMode);
        savePref("stack", stackMode ? "1" : "0");
        refreshInventory();
        listEl.scrollTop = 0;
    };
    boxEl.addEventListener("click", toggleStack);
    lbl.addEventListener("click", toggleStack);

    searchInput = document.createElement("input");
    searchInput.type = "text";
    searchInput.className = "inv-search";
    searchInput.placeholder = "Search petals...";
    searchInput.setAttribute("aria-label", "Search petals");
    searchInput.tabIndex = -1;
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;

    searchInput.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Escape") searchInput.blur();
    });
    searchInput.addEventListener("keyup", (e) => e.stopPropagation());
    searchInput.addEventListener("input", () => {
        searchTerms = searchInput.value.trim().toLowerCase().replace(/_/g, " ").split(/\s+/).filter(Boolean);
        refreshInventory();
        listEl.scrollTop = 0;
    });

    row.append(boxEl, lbl, searchInput);

    listEl = document.createElement("div");
    listEl.className = "inv-list";

    root.append(title, sub, row, listEl);

    const closeBtn = document.createElement("div");
    closeBtn.className = "inv-close";
    closeBtn.setAttribute("role", "button");
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.addEventListener("click", () => setInventoryOpen(false));

    menu.replaceChildren(root, closeBtn, createMoveHandle(menu, "inventory", "top:7px;right:38px;width:26px;height:26px;"));
}

const observer = menu
    ? new IntersectionObserver(
          (entries) => {
              for (const entry of entries) {
                  if (entry.isIntersecting) {
                      const rec = entry.target._rec;
                      if (rec) drawSlotIcon(rec);
                  }
              }
          },
          { root: listEl, rootMargin: "120px" }
      )
    : null;

function isOpen() {
    return !!menu && menu.classList.contains("active");
}

export function isInventoryOpen() {
    return isOpen();
}

export function setInventoryOpen(open) {
    if (!menu) return;
    if (open && menu.parentElement) {
        for (const sibling of menu.parentElement.children) {
            if (sibling !== menu) sibling.classList.remove("active");
        }
    }
    menu.classList.toggle("active", open);
}

export function toggleInventory() {
    setInventoryOpen(!isOpen());
}

function petalName(petalId) {
    return net.state.petalConfigs?.[petalId]?.name ?? "Unknown";
}

function matchesSearch(haystack) {
    for (const term of searchTerms) {
        if (!haystack.includes(term)) return false;
    }
    return true;
}

function collectGroups() {
    const inventory = net.state.inventory;
    const tiers = net.state.tiers ?? [];
    const all = [];
    let total = 0;
    const rarityTotals = new Map();

    if (!inventory) return { groups: [], total, rarityTotals };

    for (const [tierName, petals] of Object.entries(inventory)) {
        const rarity = tiers.findIndex((t) => t.name === tierName);
        if (rarity === -1) continue;

        for (const [id, count] of Object.entries(petals)) {
            if (!(count > 0)) continue;
            const petalId = Number(id);

            total += count;
            rarityTotals.set(rarity, (rarityTotals.get(rarity) ?? 0) + count);
            all.push({ petalId, rarity, count, tierName, name: petalName(petalId) });
        }
    }

    if (stackMode) {
        const best = new Map();
        for (const e of all) {
            const cur = best.get(e.petalId);
            if (!cur || e.rarity > cur.rarity) best.set(e.petalId, e);
        }

        const entries = [...best.values()]
            .filter((e) => matchesSearch(e.name.toLowerCase()))
            .map((e) => ({ key: e.rarity + "_" + e.petalId, petalId: e.petalId, rarity: e.rarity, count: e.count, name: e.name }))
            .sort((x, y) => x.name.localeCompare(y.name));

        return { groups: entries.length ? [{ rarity: STACK_GROUP, entries }] : [], total, rarityTotals };
    }

    const byRarity = new Map();
    for (const s of all) {
        if (searchTerms.length && !matchesSearch((s.name + " " + s.tierName).toLowerCase())) continue;
        if (!byRarity.has(s.rarity)) byRarity.set(s.rarity, []);
        byRarity.get(s.rarity).push({ key: s.rarity + "_" + s.petalId, petalId: s.petalId, rarity: s.rarity, count: s.count, name: s.name });
    }

    const groups = [...byRarity.entries()]
        .sort((a, b) => (HIGHEST_RARITY_FIRST ? b[0] - a[0] : a[0] - b[0]))
        .map(([rarity, list]) => ({ rarity, entries: list.sort((a, b) => a.name.localeCompare(b.name)) }));

    return { groups, total, rarityTotals };
}

function tierColor(rarity) {
    return net.state.tiers?.[rarity]?.color ?? "#ffffff";
}

function popIn(el) {
    if (typeof el.animate !== "function") return;
    el.animate(
        [
            { transform: "scale(0) rotate(-540deg)" },
            { transform: "scale(1) rotate(0deg)" },
        ],
        { duration: 400, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" }
    );
}

function drawSlotIcon(rec) {
    if (rec.drawn) return;

    try {
        const source = getPetalIcon(rec.petalId, rec.rarity, "oneshot");
        const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
        const px = Math.round(SLOT_SIZE * ratio);
        rec.canvas.width = px;
        rec.canvas.height = px;
        const c = rec.canvas.getContext("2d");
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = "high";
        c.clearRect(0, 0, px, px);
        c.drawImage(source, 0, 0, px, px);
        rec.drawn = true;
    } catch (e) {
        rec.drawn = false;
        needsRetry = true;
    }
}

function createSlot(entry) {
    const el = document.createElement("div");
    el.className = "inv-slot";

    const canvas = document.createElement("canvas");
    el.appendChild(canvas);

    const countEl = document.createElement("div");
    countEl.className = "inv-count";
    el.appendChild(countEl);

    const rec = {
        key: entry.key,
        petalId: entry.petalId,
        rarity: entry.rarity,
        count: -1,
        el,
        canvas,
        countEl,
        drawn: false,
    };

    el._rec = rec;
    attachSlotEvents(rec);
    observer.observe(el);

    return rec;
}

function createSection(rarity) {
    const el = document.createElement("div");
    el.className = "inv-rarity";

    const slotsEl = document.createElement("div");
    slotsEl.className = "inv-slots";

    if (rarity === STACK_GROUP) {
        el.classList.add("inv-flat");
        el.append(slotsEl);
        return { el, slotsEl, label: null, divider: null };
    }

    const divider = document.createElement("div");
    divider.className = "inv-divider";
    const label = document.createElement("span");
    label.className = "inv-txt";
    label.textContent = net.state.tiers?.[rarity]?.name ?? "?";
    label.style.color = tierColor(rarity);
    divider.appendChild(label);

    el.append(divider, slotsEl);

    return { el, slotsEl, label, divider };
}

export function refreshInventory() {
    if (!menu) return;

    refreshQueued = false;
    lastRenderedVersion = net.state._inventoryVersion || 0;

    const animateNew = pendingAnimate;
    pendingAnimate = false;

    const { groups, total, rarityTotals } = collectGroups();

    const wanted = new Set();
    for (const g of groups) for (const e of g.entries) wanted.add(e.key);
    for (const [key, rec] of slots) {
        if (!wanted.has(key)) {
            observer.unobserve(rec.el);
            rec.el.remove();
            slots.delete(key);
        }
    }

    const wantedRarities = new Set(groups.map((g) => g.rarity));
    for (const [rarity, section] of sections) {
        if (!wantedRarities.has(rarity)) {
            section.el.remove();
            sections.delete(rarity);
        }
    }

    let drawnCount = 0;
    let sectionPos = 0;
    for (const group of groups) {
        let section = sections.get(group.rarity);
        if (!section) {
            section = createSection(group.rarity);
            sections.set(group.rarity, section);
        }

        const tier = net.state.tiers?.[group.rarity];
        if (section.label) {
            if (tier && section.label.textContent !== tier.name) section.label.textContent = tier.name;
            section.divider.title = Math.floor(rarityTotals.get(group.rarity) ?? 0).toLocaleString("en-US") + " " + (tier?.name ?? "");
        }

        const currentSection = listEl.children[sectionPos];
        if (currentSection !== section.el) listEl.insertBefore(section.el, currentSection ?? null);
        sectionPos++;

        let slotPos = 0;
        for (const entry of group.entries) {
            let rec = slots.get(entry.key);
            if (!rec) {
                rec = createSlot(entry);
                rec.popIn = animateNew;
                slots.set(entry.key, rec);
            }

            if (rec.count !== entry.count) {
                rec.count = entry.count;
                rec.countEl.textContent = entry.count > 1 ? "x" + formatAmount(entry.count) : "";
            }

            if (!rec.drawn && drawnCount < EAGER_SLOTS) drawSlotIcon(rec);
            drawnCount++;

            const currentSlot = section.slotsEl.children[slotPos];
            if (currentSlot !== rec.el) section.slotsEl.insertBefore(rec.el, currentSlot ?? null);
            slotPos++;

            if (rec.popIn) {
                rec.popIn = false;
                popIn(rec.el);
            }
        }
    }

    if (groups.length === 0) {
        emptyEl.textContent = total > 0 ? "No petals match your search." : "Your inventory is empty :(";
        if (emptyEl.parentNode !== listEl) listEl.appendChild(emptyEl);
    } else if (emptyEl.parentNode === listEl) {
        emptyEl.remove();
    }

    requestAnimationFrame(drawVisibleUndrawn);
}

function drawVisibleUndrawn() {
    needsRetry = false;
    const g = listEl.getBoundingClientRect();
    for (const rec of slots.values()) {
        if (rec.drawn) continue;
        const r = rec.el.getBoundingClientRect();
        if (r.bottom >= g.top - 120 && r.top <= g.bottom + 120) drawSlotIcon(rec);
    }
}

function queueRefresh(animate = false) {
    if (animate) pendingAnimate = true;
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(() => refreshInventory());
}

let tooltipLayer, tooltipCanvas, tooltipKey = null;

if (menu) {
    tooltipLayer = document.createElement("div");
    tooltipLayer.className = "inv-tooltip-layer";
    tooltipCanvas = document.createElement("canvas");
    tooltipLayer.appendChild(tooltipCanvas);
    document.body.appendChild(tooltipLayer);
}

function showTooltip(rec) {
    if (!tooltipLayer) return;

    let img;
    try {
        img = petalTooltip(rec.petalId, rec.rarity, 0, 0);
    } catch (e) {
        return;
    }
    if (!img || !img.width) return;

    const rect = rec.el.getBoundingClientRect();

    let bw = TOOLTIP_WIDTH;
    let bh = (bw * img.height) / img.width;
    const maxH = window.innerHeight * 0.7;
    if (bh > maxH) {
        bw = (bw * maxH) / bh;
        bh = maxH;
    }

    let x = rect.left + rect.width / 2 - bw / 2;
    let y = rect.top - bh - TOOLTIP_GAP;
    if (y < 0) y = rect.bottom + TOOLTIP_GAP;

    x = Math.max(0, Math.min(x, window.innerWidth - bw));
    y = Math.max(0, Math.min(y, window.innerHeight - bh));

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const key = rec.key + "|" + Math.round(bw) + "x" + Math.round(bh) + "@" + dpr;
    if (tooltipKey !== key) {
        tooltipKey = key;
        tooltipCanvas.width = Math.round(bw * dpr);
        tooltipCanvas.height = Math.round(bh * dpr);
        tooltipCanvas.style.width = bw + "px";
        tooltipCanvas.style.height = bh + "px";
        const c = tooltipCanvas.getContext("2d");
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = "high";
        c.clearRect(0, 0, tooltipCanvas.width, tooltipCanvas.height);
        c.drawImage(img, 0, 0, tooltipCanvas.width, tooltipCanvas.height);
    }

    tooltipCanvas.style.left = x + "px";
    tooltipCanvas.style.top = y + "px";
    tooltipLayer.style.display = "block";
}

function hideTooltip() {
    if (!tooltipLayer) return;
    tooltipLayer.style.display = "none";
    tooltipKey = null;
}

function socketReady() {
    return net.state.socket?.readyState === WebSocket.OPEN;
}

function sendEquip(drag, drop) {
    net.state.socket.talk(SERVER_BOUND.INVENTORY_CHANGE_LOADOUT, { drag, drop });
}

function pointInRect(rect, mX, mY) {
    return !!rect && mX >= rect.x && mX <= rect.x + rect.size && mY >= rect.y && mY <= rect.y + rect.size;
}

function mainDrop(slot, i) {
    // Empty slots have index -1. Writer.setUint8 silently skips values outside 0-255,
    // which would shorten the packet and make the server reject it, so send 255 instead.
    const empty = slot.index === -1 || slot.index === undefined;
    return {
        type: DRAG_TYPE_MAINDOCKER,
        index: i,
        rarity: empty ? 255 : slot.rarity,
        petalIndex: empty ? 255 : slot.index,
    };
}

function secondaryDrop(slot, i) {
    return {
        type: DRAG_TYPE_SECONDARYDOCKER,
        index: i,
        rarity: slot.rarity ?? 255,
        petalIndex: slot.index === -1 ? 255 : slot.index,
    };
}

function processInventoryDrop() {
    if (!socketReady()) return false;

    const drag = {
        index: inventoryDragConfig.index,
        rarity: inventoryDragConfig.rarity,
    };

    const sc = uiScale();
    const mX = mouse.x / sc;
    const mY = mouse.y / sc;

    for (let i = 0; i < net.state.slots.length; i++) {
        const slot = net.state.slots[i];
        if (pointInRect(slot.rect, mX, mY)) {
            sendEquip(drag, mainDrop(slot, i));
            settleOnSlot(inventoryDragConfig, DRAG_TYPE_MAINDOCKER, i);
            return true;
        }
    }

    for (let i = 0; i < net.state.secondarySlots.length; i++) {
        const slot = net.state.secondarySlots[i];
        if (pointInRect(slot.rect, mX, mY)) {
            sendEquip(drag, secondaryDrop(slot, i));
            settleOnSlot(inventoryDragConfig, DRAG_TYPE_SECONDARYDOCKER, i);
            return true;
        }
    }

    return false;
}

function quickEquip(rec) {
    if (!socketReady()) return;

    const drag = { index: rec.petalId, rarity: rec.rarity };

    const main = net.state.slots.findIndex((s) => s.index === -1);
    if (main !== -1) {
        sendEquip(drag, mainDrop(net.state.slots[main], main));
        return;
    }

    const secondary = net.state.secondarySlots.findIndex((s) => s.index === -1);
    if (secondary !== -1) {
        sendEquip(drag, secondaryDrop(net.state.secondarySlots[secondary], secondary));
    }
}

function beginDragFromSlot(rec, onDrop) {
    if (inventoryDragConfig.enabled || dragConfig.enabled) return false;

    const rect = rec.el.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const sc = uiScale();

    const x = ((rect.left + rect.width / 2) * dpr) / sc;
    const y = ((rect.top + rect.height / 2) * dpr) / sc;
    const size = (rect.width * dpr) / sc;

    hideTooltip();
    beginInventoryDragDrop(x, y, size, rec.petalId, rec.rarity);
    inventoryDragConfig.index = rec.petalId;
    inventoryDragConfig.rarity = rec.rarity;
    inventoryDragConfig.item.stableSize = size;
    inventoryDragConfig.onDrop = onDrop;

    setInventoryOpen(false);

    return true;
}

function attachSlotEvents(rec) {
    const el = rec.el;

    el.addEventListener("pointerenter", () => {
        if (!inventoryDragConfig.enabled) showTooltip(rec);
    });

    el.addEventListener("pointerleave", hideTooltip);

    el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;

        const startX = e.clientX;
        const startY = e.clientY;
        const isTouch = e.pointerType === "touch";
        const downTime = performance.now();
        let moved = false;
        let tap = false;

        if (isTouch) {
            mouse.x = e.clientX * (window.devicePixelRatio || 1);
            mouse.y = e.clientY * (window.devicePixelRatio || 1);
            mouse.left = true;
        }

        const picked = beginDragFromSlot(rec, () => {
            if (tap) quickEquip(rec);
            else processInventoryDrop();
            setInventoryOpen(true);
            queueRefresh();
        });
        if (!picked) return;

        const onMove = (ev) => {
            if (isTouch) {
                mouse.x = ev.clientX * (window.devicePixelRatio || 1);
                mouse.y = ev.clientY * (window.devicePixelRatio || 1);
            }
            if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) >= DRAG_THRESHOLD) moved = true;
        };

        const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);

            tap = TAP_TO_EQUIP && !moved && performance.now() - downTime < TAP_MS;
            if (isTouch) mouse.left = false;
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
    });
}

function typingInOtherField() {
    const ae = document.activeElement;
    if (!ae || ae === searchInput) return false;
    const tag = ae.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ae.isContentEditable;
}

if (menu) {
    new MutationObserver(() => {
        if (isOpen()) {
            refreshInventory();
        } else {
            hideTooltip();
            if (document.activeElement === searchInput) searchInput.blur();
        }
    }).observe(menu, { attributes: true, attributeFilter: ["class"] });

    setInterval(() => {
        if (!isOpen()) return;
        if ((net.state._inventoryVersion || 0) !== lastRenderedVersion) queueRefresh(true);
        else if (needsRetry) requestAnimationFrame(drawVisibleUndrawn);
    }, 150);

    window.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        if (e.key === "Escape" && isOpen() && !inventoryDragConfig.enabled) {
            setInventoryOpen(false);
            return;
        }

        if (e.key.toLowerCase() !== TOGGLE_KEY) return;
        if (net.ChatMessage.showInput || document.activeElement === searchInput || typingInOtherField()) return;
        toggleInventory();
    });
}

const tradeStyle = document.createElement("style");
tradeStyle.textContent = `
#tradeWindow { position: fixed; left: 50%; top: 50%; z-index: 90; display: none; flex-wrap: wrap; justify-content: center; align-items: stretch; gap: 10px; width: max-content; max-width: 96vw; transform: translate(-50%, -50%); color: #fff; text-align: center; font-family: "Ubuntu", "Segoe UI", Arial, sans-serif; font-weight: 700; }
#tradeWindow.active { display: flex; }
#tradeWindow, #tradeWindow * { box-sizing: border-box; transition: none; }
.trade-panel { position: relative; display: flex; flex-direction: column; height: min(400px, 90vh); padding: 5px 0 12px; border: 5px solid #4981b1; border-radius: 4px; background: #5a9fdb; }
.trade-main { width: min(480px, 94vw); }
.trade-side { width: 285px; }
#tradeWindow .inv-title, #tradeWindow .inv-sub { flex: 0 0 auto; }
#tradeWindow .inv-slot { cursor: pointer; }
#tradeWindow .inv-slots { padding: 6px 8px; }
.trade-cols { display: flex; flex: 1 1 auto; gap: 8px; min-height: 0; padding: 10px 12px 0; }
.trade-col { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.trade-name { flex: 0 0 auto; margin-bottom: 4px; font-size: 13px; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trade-box { flex: 1 1 auto; min-height: 0; overflow-y: auto; border-radius: 3px; background: rgba(0, 0, 0, 0.15); scrollbar-width: none; }
.trade-box::-webkit-scrollbar { display: none; }
.trade-box .inv-slots { align-content: flex-start; justify-content: flex-start; }
.trade-status { flex: 0 0 auto; margin-top: 6px; font-size: 11px; line-height: 14px; }
.trade-status.ready { color: #7eef6d; }
.trade-timer { flex: 0 0 auto; height: 16px; margin-top: 8px; font-size: 12px; line-height: 16px; color: #ffd75a; }
.trade-buttons { display: flex; flex: 0 0 auto; justify-content: center; gap: 10px; margin-top: 6px; }
.trade-btn { min-width: 100px; height: 30px; padding: 0 14px; border: 3px solid; border-radius: 4px; color: #fff; font: inherit; font-size: 14px; cursor: pointer; -webkit-text-stroke: 3px #1b2a3a; paint-order: stroke fill; }
.trade-btn:hover { filter: brightness(1.1); }
.trade-btn.accept { background: #55b865; border-color: #409050; }
.trade-btn.accept.on { background: #7eef6d; border-color: #5fc050; }
.trade-btn.cancel { background: #bb5555; border-color: #974545; }
`;
document.head.appendChild(tradeStyle);

const tradeEl = document.createElement("div");
tradeEl.id = "tradeWindow";
(document.body ?? document.documentElement).appendChild(tradeEl);

for (const type of ["mousedown", "mouseup", "contextmenu", "wheel"]) {
    tradeEl.addEventListener(type, (e) => e.stopPropagation());
}

let tradeVersion = -1;
let tradeEnds = 0;
let timerEl = null;
let pendingRequest = null;
let tradeTerms = [];
let lastTradeRender = 0;
let tradeSeq = 0;

const tradeMain = document.createElement("div");
tradeMain.className = "trade-panel trade-main";

const tradeSide = document.createElement("div");
tradeSide.className = "trade-panel trade-side";

const tradeSearch = document.createElement("input");
tradeSearch.type = "text";
tradeSearch.className = "inv-search";
tradeSearch.placeholder = "Search petals...";
tradeSearch.setAttribute("aria-label", "Search petals");
tradeSearch.tabIndex = -1;
tradeSearch.autocomplete = "off";
tradeSearch.spellcheck = false;

tradeSearch.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") tradeSearch.blur();
});
tradeSearch.addEventListener("keyup", (e) => e.stopPropagation());
tradeSearch.addEventListener("input", () => {
    tradeTerms = tradeSearch.value.trim().toLowerCase().replace(/_/g, " ").split(/\s+/).filter(Boolean);
    renderTrade();
    tradeList.scrollTop = 0;
});

const tradeRow = document.createElement("div");
tradeRow.className = "inv-row";
tradeRow.appendChild(tradeSearch);

const tradeList = document.createElement("div");
tradeList.className = "inv-list";

tradeSide.append(tradeText("inv-title inv-txt", "Inventory"), tradeText("inv-sub inv-txt", "Click a petal to offer it"), tradeRow, tradeList);
tradeEl.append(tradeMain, tradeSide);

const tradeSlots = new Map();

const tradeObserver = new IntersectionObserver(
    (entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting && entry.target._rec) drawSlotIcon(entry.target._rec);
        }
    },
    { root: tradeList, rootMargin: "120px" }
);

function tradeSend(data) {
    net.state.socket?.talk(SERVER_BOUND.TRADE_ACTION, data);
}

function tradeText(className, text) {
    const el = document.createElement("div");
    el.className = className;
    el.textContent = text;
    return el;
}

function onPress(el, fn) {
    el.addEventListener("mousedown", (e) => {
        if (e.button === 0) fn(e);
    });
}

function createTradeSlot(petalId, rarity) {
    const el = document.createElement("div");
    el.className = "inv-slot";

    const canvas = document.createElement("canvas");
    const countEl = tradeText("inv-count", "");
    el.append(canvas, countEl);

    const rec = { key: rarity + "_" + petalId, petalId, rarity, el, canvas, countEl, drawn: false, onClick: null };
    el._rec = rec;

    onPress(el, (e) => rec.onClick?.(e.shiftKey));
    el.addEventListener("mouseenter", () => showTooltip(rec));
    el.addEventListener("mouseleave", hideTooltip);

    return rec;
}

function setSlotCount(rec, count) {
    const text = count > 1 ? "x" + formatAmount(count) : "";
    if (rec.countEl.textContent !== text) rec.countEl.textContent = text;
}

function tradeSlot(petalId, rarity, count, onClick) {
    const rec = createTradeSlot(petalId, rarity);
    rec.onClick = onClick;
    setSlotCount(rec, count);
    drawSlotIcon(rec);
    return rec.el;
}

function inventorySlot(petalId, rarity, count, onClick) {
    const key = rarity + "_" + petalId;
    let rec = tradeSlots.get(key);

    if (!rec) {
        rec = createTradeSlot(petalId, rarity);
        tradeSlots.set(key, rec);
        tradeObserver.observe(rec.el);
    }

    rec.onClick = onClick;
    setSlotCount(rec, count);
    return rec.el;
}

function changeOffer(add, rarity, id, all) {
    const trade = net.state.trade;
    if (!trade?.open) return;

    const offer = trade.you.offer;
    const index = offer.findIndex((o) => o.rarity === rarity && o.id === id);
    const offered = index === -1 ? 0 : offer[index].count;
    const have = net.state.inventory?.[net.state.tiers?.[rarity]?.name]?.[id] ?? 0;
    const amount = Math.min(all ? Infinity : 1, add ? have - offered : offered);

    if (amount < 1 || (add && index === -1 && offer.length >= 30)) return;

    if (index === -1) offer.push({ rarity, id, count: amount });
    else if ((offer[index].count += add ? amount : -amount) <= 0) offer.splice(index, 1);

    trade.you.ready = trade.them.ready = false;
    tradeEnds = 0;
    tradeSend({ a: add ? "add" : "remove", rarity, id, count: all ? 1e9 : 1, seq: ++tradeSeq });
    renderTrade();
}

function toggleReady() {
    const trade = net.state.trade;
    if (!trade?.open) return;

    const ready = !trade.you.ready;

    if (ready && !trade.you.offer.length && !trade.them.offer.length) {
        tradeSend({ a: "ready", value: true, seq: tradeSeq });
        return;
    }

    trade.you.ready = ready;
    tradeEnds = ready && trade.them.ready ? performance.now() + 5000 : 0;
    tradeSend({ a: "ready", value: ready, seq: ++tradeSeq });
    renderTrade();
}

function tradeColumn(title, side, onClick) {
    const col = document.createElement("div");
    col.className = "trade-col";

    const box = document.createElement("div");
    box.className = "trade-box";

    const slotsEl = document.createElement("div");
    slotsEl.className = "inv-slots";

    for (const o of side.offer) {
        slotsEl.appendChild(tradeSlot(o.id, o.rarity, o.count, (all) => onClick(o, all)));
    }

    box.appendChild(slotsEl);

    const status = tradeText("trade-status inv-txt" + (side.ready ? " ready" : ""), side.ready ? "Accepted" : "Waiting...");

    col.append(tradeText("trade-name inv-txt", title), box, status);
    return col;
}

function closeTrade() {
    hideTooltip();
    tradeEnds = 0;
    timerEl = null;
    tradeSearch.blur();
    tradeSearch.value = "";
    tradeTerms = [];
    tradeSeq = 0;
    tradeEl.classList.remove("active");
    tradeMain.replaceChildren();
    tradeList.replaceChildren();
    tradeObserver.disconnect();
    tradeSlots.clear();
}

function tickTrade() {
    if (!timerEl) return;
    const text = tradeEnds > 0 ? "Trading in " + Math.max(1, Math.ceil((tradeEnds - performance.now()) / 1000)) + "..." : "";
    if (timerEl.textContent !== text) timerEl.textContent = text;
}

function renderTrade() {
    const trade = net.state.trade;

    if (!trade?.open) {
        closeTrade();
        return;
    }

    hideTooltip();
    tradeVersion = net.state._inventoryVersion || 0;
    lastTradeRender = performance.now();

    const wasOpen = tradeEl.classList.contains("active");
    const scroll = tradeList.scrollTop;

    const title = tradeText("inv-title inv-txt", "Trade with " + trade.them.name);
    const sub = tradeText("inv-sub inv-txt", "Both players must accept");

    const close = document.createElement("div");
    close.className = "inv-close";
    close.setAttribute("role", "button");
    close.setAttribute("aria-label", "Cancel trade");
    onPress(close, cancelTrade);

    const offered = new Map(trade.you.offer.map((o) => [o.rarity + "_" + o.id, o.count]));

    const cols = document.createElement("div");
    cols.className = "trade-cols";
    cols.append(
        tradeColumn("Your offer", trade.you, (o, all) => changeOffer(false, o.rarity, o.id, all)),
        tradeColumn(trade.them.name + "'s offer", trade.them, () => {})
    );

    const list = document.createDocumentFragment();
    const groups = new Map();
    const tiers = net.state.tiers ?? [];

    for (const [tierName, petals] of Object.entries(net.state.inventory ?? {})) {
        const rarity = tiers.findIndex((t) => t.name === tierName);
        if (rarity === -1) continue;

        for (const [id, count] of Object.entries(petals)) {
            const left = count - (offered.get(rarity + "_" + id) ?? 0);
            const name = petalName(Number(id));
            if (left <= 0 || !tradeTerms.every((t) => (name + " " + tierName).toLowerCase().includes(t))) continue;

            if (!groups.has(rarity)) groups.set(rarity, []);
            groups.get(rarity).push({ petalId: Number(id), count: left, name });
        }
    }

    const order = [...groups.keys()].sort((a, b) => (HIGHEST_RARITY_FIRST ? b - a : a - b));

    for (const rarity of order) {
        const section = createSection(rarity);

        for (const p of groups.get(rarity).sort((a, b) => a.name.localeCompare(b.name))) {
            section.slotsEl.appendChild(inventorySlot(p.petalId, rarity, p.count, (all) => changeOffer(true, rarity, p.petalId, all)));
        }

        list.appendChild(section.el);
    }

    if (order.length === 0) {
        list.appendChild(tradeText("inv-empty", tradeTerms.length ? "No petals found" : "No petals left to offer"));
    }

    const counting = tradeEnds > 0;

    const accept = document.createElement("button");
    accept.className = counting ? "trade-btn cancel" : "trade-btn accept" + (trade.you.ready ? " on" : "");
    accept.textContent = counting ? "Decline" : trade.you.ready ? "Accepted" : "Accept";
    accept.tabIndex = -1;
    onPress(accept, toggleReady);

    const cancel = document.createElement("button");
    cancel.className = "trade-btn cancel";
    cancel.textContent = "Cancel";
    cancel.tabIndex = -1;
    onPress(cancel, cancelTrade);

    const buttons = document.createElement("div");
    buttons.className = "trade-buttons";
    buttons.append(accept, cancel);

    timerEl = tradeText("trade-timer inv-txt", "");

    tradeMain.replaceChildren(title, sub, close, cols, timerEl, buttons);
    tradeList.replaceChildren(list);
    tradeEl.classList.add("active");
    tradeList.scrollTop = scroll;
    tickTrade();

    if (!wasOpen && typeof tradeEl.animate === "function") {
        tradeEl.animate(
            [
                { transform: "translate(-50%, -50%) scale(0.8)", opacity: 0 },
                { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
            ],
            { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" }
        );
    }
}

function cancelTrade() {
    tradeSend({ a: "cancel" });
    net.state.trade = null;
    closeTrade();
}

function stripActions(el) {
    el?.querySelectorAll(".chat-action").forEach((action) => action.remove());
}

function showTradeRequest(name) {
    stripActions(pendingRequest);
    pendingRequest = null;

    if (!name) return;

    const reply = (a, item) => {
        stripActions(item);
        item.append(a === "accept" ? " Accepting..." : " Declined");
        tradeSend({ a, name });
    };

    pendingRequest = new net.ChatMessage(1, name + " wants to trade with you.", "#5a9fdb", [
        { label: "[Accept]", color: "#7eef6d", onClick: (item) => reply("accept", item) },
        { label: "[Decline]", color: "#ff5555", onClick: (item) => reply("decline", item) },
    ]).element;
}

function handleTrade(data) {
    try {
        if ("request" in data) {
            showTradeRequest(data.request);
            return;
        }

        if (data.open && net.state.trade?.open && data.you.seq < tradeSeq) {
            data.you.offer = net.state.trade.you.offer;
            data.you.ready = net.state.trade.you.ready;
            data.countdown = 0;
        }

        net.state.trade = data;
        tradeEnds = data.countdown > 0 ? performance.now() + data.countdown : 0;
        renderTrade();
    } catch (e) {
        console.error("[trade]", e);
    }
}

function bindTrade() {
    try {
        net.state.onTrade = handleTrade;
    } catch {
        setTimeout(bindTrade, 50);
    }
}

bindTrade();

setInterval(() => {
    try {
        if (!tradeEl.classList.contains("active")) return;
        if ((net.state._inventoryVersion || 0) !== tradeVersion && performance.now() - lastTradeRender > 300) renderTrade();
        else tickTrade();
    } catch {}
}, 100);

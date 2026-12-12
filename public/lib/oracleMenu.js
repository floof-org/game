import { getPetalIcon } from "./renders.js";
import { state } from "./net.js";
import { SERVER_BOUND } from "./protocol.js";
import { formatAmount, createMoveHandle } from "./inventory.js";
import { closeSiblingMenus } from "./craftMenu.js";

const PANEL_W = 610;
const PANEL_H = 700;
const SLOT = 60;
const SLOT_BG = "#526E82";
const SLOT_BG_HI = "#607F94";
const OUTLINE = "1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,0 1px 0 #000,0 -1px 0 #000,1px 0 0 #000,-1px 0 0 #000";
const TAU = Math.PI * 2;

function outlinedText(el, size, stroke = 2) {
    el.style.fontFamily = "Ubuntu,sans-serif";
    el.style.fontWeight = "bold";
    el.style.fontSize = size + "px";
    el.style.color = "#fff";
    el.style.whiteSpace = "nowrap";
    el.style.webkitTextStroke = stroke + "px #000";
    el.style.paintOrder = "stroke fill";
    el.style.pointerEvents = "none";
    el.style.userSelect = "none";
}

function shadeHex(hex, amount) {
    const match = /^#?([\da-fA-F]{6})$/.exec(hex || "");
    if (!match) return "#606060";
    const value = parseInt(match[1], 16);
    const r = Math.round(((value >> 16) & 255) * (1 - amount));
    const g = Math.round(((value >> 8) & 255) * (1 - amount));
    const b = Math.round((value & 255) * (1 - amount));
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

function makePetalCell(petalId, rarity, owned, requirement, size = SLOT, preview = false) {
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:relative;width:" + size + "px;height:" + size + "px;pointer-events:none;";

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    canvas.style.cssText =
        "width:" + size + "px;height:" + size + "px;display:block;pointer-events:none;" +
        "background:" + SLOT_BG + ";border-radius:1.5px;";
    try {
        const icon = getPetalIcon(petalId, rarity, "oneshot");
        if (icon) canvas.getContext("2d").drawImage(icon, 0, 0, size, size);
    } catch (_) { }
    wrap.appendChild(canvas);

    if (owned > 0) {
        const badge = document.createElement("div");
        badge.textContent = preview ? "x" + formatAmount(owned) : formatAmount(owned) + "/" + formatAmount(requirement);
        badge.style.cssText =
            "position:absolute;left:90%;bottom:80%;transform:translate(-50%,0) rotate(30deg)!important;transform-origin:center;" +
            "font-size:14px;font-weight:bold;font-family:Ubuntu,sans-serif;color:#fff;white-space:nowrap;" +
            "pointer-events:none;text-shadow:" + OUTLINE + ";";
        wrap.appendChild(badge);
    }

    return wrap;
}

class OracleMenu {
    constructor(buttonContainer) {
        this.buttonContainer = buttonContainer;
        this.selected = null;
        this.resultPreview = null;
        this.previewKey = "";
        this.previewAnimating = false;
        this.searchQuery = "";
        this.pending = false;
        this.cooldownUntil = 0;
        this.message = "";
        this.messageUntil = 0;
        this.lastInventorySignature = "";
        this.cells = [];

        this._virtualGrid = null;
        this._syncQueued = false;

        this.createButton();
        this.createPanel();
        this.refresh();

        this.refreshTimer = setInterval(() => {
            if (!this.panel || !this.panel.classList.contains("active")) return;
            const signature = this.inventorySignature();
            if (signature !== this.lastInventorySignature) {
                this.lastInventorySignature = signature;
                this.refresh();
            }
            this.updateAction();
        }, 250);

        state.oracleMenu = this;
    }

    setAvailable(available) {
        this.button.style.display = available ? "flex" : "none";

        if (!available && this.panel.classList.contains("active")) {
            this.setOpen(false);
        }
    }

    _hover(petalId, rarity, element) {
        const craft = state.craftMenu;
        if (!craft || !craft.showTooltip || !craft.tip) return;

        craft.hoverEntry = {
            index: petalId,
            rarity,
        };

        craft.showTooltip(element);
    }

    _unhover(petalId, rarity) {
        const craft = state.craftMenu;
        if (!craft) return;

        const hover = craft.hoverEntry;

        if (hover && hover.index === petalId && hover.rarity === rarity) {
            craft.hoverEntry = null;
            if (craft.tip) craft.tip.style.display = "none";
        }
    }

    createButton() {
        this.button = document.createElement("button");
        this.button.id = "oracleMenuButton";
        this.button.tabIndex = -1;
        this.button.style.cssText =
            "width:40px;height:40px;padding:0;background:#506D81;border:4px solid #375468;" +
            "display:none;align-items:center;justify-content:center;cursor:pointer;";
        this.button.innerHTML =
            '<svg class="menuIcon" viewBox="0 0 512 512" width="28" height="28" fill="#fff">' +
            '<path d="M256 64c-105 0-192 86-192 192s87 192 192 192 192-86 192-192S361 64 256 64zm0 54c76 0 138 62 138 138s-62 138-138 138-138-62-138-138 62-138 138-138zm0 45a93 93 0 1 0 0 186 93 93 0 0 0 0-186zm0 53a40 40 0 1 1 0 80 40 40 0 0 1 0-80z"/>' +
            '<path d="M256 0v45M256 467v45M0 256h45M467 256h45M75 75l32 32M405 405l32 32M437 75l-32 32M107 405l-32 32" stroke="#fff" stroke-width="22" stroke-linecap="round"/>' +
            "</svg>";
        this.button.addEventListener("click", () => this.toggle());
        const last = this.buttonContainer.lastElementChild;
        if (last) this.buttonContainer.insertBefore(this.button, last);
        else this.buttonContainer.appendChild(this.button);
    }

    createPanel() {
        document.getElementById("oracleMenuPanel")?.remove();

        this.panel = document.createElement("div");
        this.panel.id = "oracleMenuPanel";
        this.panel.className = "menu";
        this.panel.style.cssText =
            "box-sizing:border-box;padding:0;overflow:hidden;background:#65859D;" +
            "border:7px solid #506D81;border-radius:7px;font-family:Ubuntu,sans-serif;color:#fff;";

        this.layer = document.createElement("div");
        this.layer.style.cssText =
            "position:absolute;left:-3.5px;top:-3.5px;width:" + PANEL_W + "px;height:" + PANEL_H + "px;" +
            "transform-origin:0 0;transition:none;";
        this.panel.appendChild(this.layer);

        const style = document.createElement("style");
        style.id = "oracleMenuStyles";
        style.textContent =
            "#menus2 #oracleMenuPanel{left:60px;bottom:-500px;}" +
            "#menus2 #oracleMenuPanel.active{left:60px;bottom:5px;}" +
            "#oracleMenuPanel *{box-sizing:border-box;}" +
            "#oracleMenuPanel .oracle-grid-wrapper::-webkit-scrollbar{width:8px;height:8px;}" +
            "#oracleMenuPanel .oracle-grid-wrapper::-webkit-scrollbar-thumb{background:#405D71;border-radius:4px;}" +
            "#oracleMenuPanel .oracle-cell:hover{background:#607F94!important;}";
        if (!document.getElementById("oracleMenuStyles")) {
            (document.head || document.documentElement).appendChild(style);
        }

        (document.getElementById("menus2") || document.body).appendChild(this.panel);
        this.applyPanelSize();
        window.addEventListener("resize", () => this.applyPanelSize());

        const title = document.createElement("div");
        title.textContent = "Oracle";
        title.style.cssText = "position:absolute;left:0;top:14px;width:" + PANEL_W + "px;text-align:center;line-height:24px;";
        outlinedText(title, 24, 2.88);
        this.layer.appendChild(title);

        this.closeButton = document.createElement("div");
        this.closeButton.style.cssText =
            "position:absolute;left:569px;top:12.3px;width:29px;height:29px;border-radius:7px;" +
            "background:#974545;cursor:pointer;box-sizing:border-box;z-index:3;";
        const closeInner = document.createElement("div");
        closeInner.style.cssText =
            "position:absolute;left:4px;top:4px;width:21px;height:21px;border-radius:5px;background:#BB5555;";
        closeInner.innerHTML =
            '<svg viewBox="0 0 21 21" width="21" height="21" style="display:block"><path d="M5 5 L16 16 M16 5 L5 16" stroke="#CCCCCC" stroke-width="4.2" stroke-linecap="round" fill="none"/></svg>';
        this.closeButton.appendChild(closeInner);
        this.closeButton.addEventListener("click", () => this.setOpen(false));
        this.closeButton.addEventListener("mouseenter", () => {
            this.closeButton.style.background = "#a64d4d";
            closeInner.style.background = "#c96161";
        });
        this.closeButton.addEventListener("mouseleave", () => {
            this.closeButton.style.background = "#974545";
            closeInner.style.background = "#BB5555";
        });
        this.layer.appendChild(this.closeButton);
        this.layer.appendChild(
            createMoveHandle(
                this.panel,
                "oracle",
                "left:534px;top:12.3px;width:29px;height:29px;border-width:4px;border-radius:7px;"
            )
        );

        this.preview = document.createElement("div");
        this.preview.style.cssText =
            "position:absolute;left:175px;top:145px;width:70px;height:70px;" +
            "background:" + SLOT_BG + ";border-radius:1.5px;cursor:pointer;overflow:visible;";
        this.preview.addEventListener("click", () => this.removePreview());
        this.preview.addEventListener("mouseenter", () => {
            const data = this.previewData();
            if (data) this._hover(data.petalId, data.rarity, this.preview);
        });

        this.preview.addEventListener("mouseleave", () => {
            const data = this.previewData();
            if (data) this._unhover(data.petalId, data.rarity);
        });
        this.layer.appendChild(this.preview);

        this.effectLayer = document.createElement("div");
        this.effectLayer.style.cssText =
            "position:absolute;left:0;top:0;width:" + PANEL_W + "px;height:" + PANEL_H + "px;" +
            "pointer-events:none;overflow:visible;z-index:4;";
        this.layer.appendChild(this.effectLayer);

        this.actionButton = document.createElement("div");
        this.actionButton.style.cssText =
            "position:absolute;left:402.2px;top:161.1px;width:65.5px;height:35px;box-sizing:border-box;" +
            "border-radius:8px;background:#606060;cursor:default;z-index:2;user-select:none;transition:none;";
        this.actionInner = document.createElement("div");
        this.actionInner.style.cssText =
            "position:absolute;left:5px;top:5px;right:5px;bottom:5px;border-radius:5px;background:#777777;";
        this.actionButton.appendChild(this.actionInner);
        const actionLabel = document.createElement("div");
        actionLabel.textContent = "Craft";
        actionLabel.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:grid;place-items:center;";
        outlinedText(actionLabel, 16, 1.92);
        this.actionButton.appendChild(actionLabel);
        this.actionButton.addEventListener("click", () => this.requestUpgrade());
        this.actionButton.addEventListener("mouseenter", () => {
            if (this.canUpgrade()) this.actionButton.style.filter = "brightness(1.15)";
        });
        this.actionButton.addEventListener("mouseleave", () => { this.actionButton.style.filter = ""; });
        this.layer.appendChild(this.actionButton);

        this.rateEl = document.createElement("div");
        this.rateEl.style.cssText = "position:absolute;left:434.9px;top:196px;transform:translateX(-50%);line-height:16px;";
        outlinedText(this.rateEl, 14, 1.68);
        this.layer.appendChild(this.rateEl);

        this.status = document.createElement("div");
        this.status.style.cssText = "position:absolute;left:305.1px;top:306px;transform:translateX(-50%);line-height:18px;";
        outlinedText(this.status, 16, 1.92);
        this.layer.appendChild(this.status);

        this.search = document.createElement("input");
        this.search.type = "text";
        this.search.id = "oracleMenuSearch";
        this.search.placeholder = "Search petals...";
        this.search.autocomplete = "off";
        this.search.spellcheck = false;
        this.search.style.cssText =
            "position:absolute;left:195.1px;top:329px;width:220px;height:24px;box-sizing:border-box;" +
            "background:#efefef;color:#555;border:2px solid #000;border-radius:3px;padding:0 6px;" +
            "font-family:Ubuntu,sans-serif;font-weight:bold;font-size:13px;outline:none;text-align:left;" +
            "user-select:text;-webkit-user-select:text;z-index:2;";
        this.search.addEventListener("input", () => {
            this.searchQuery = this.search.value;
            this.renderGrid();
        });
        ["keydown", "keyup", "keypress"].forEach(evt => {
            this.search.addEventListener(evt, event => event.stopPropagation());
        });
        this.layer.appendChild(this.search);

        this.gridWrapper = document.createElement("div");
        this.gridWrapper.id = "oracleMenuGridWrapper";
        this.gridWrapper.className = "oracle-grid-wrapper";
        this.gridWrapper.style.cssText =
            "position:absolute;left:17px;top:358.6px;width:578px;height:331.4px;overflow-x:auto;overflow-y:auto;";
        this.layer.appendChild(this.gridWrapper);
        this.gridWrapper.addEventListener(
            "scroll",
            () => this.queueVisibleSync(),
            { passive: true }
        );

        this.panel.addEventListener("click", () => { });
    }

    applyPanelSize() {
        if (!this.panel || !this.layer) return;
        let scale = Math.min(0.7, (window.innerHeight - 20) / (PANEL_H + 7), (window.innerWidth - 70) / (PANEL_W + 7));
        scale = Math.max(0.25, scale);
        this.scale = scale;
        this.panel.style.width = ((PANEL_W + 7) * scale) + "px";
        this.panel.style.height = ((PANEL_H + 7) * scale) + "px";
        this.panel.style.borderWidth = (7 * scale) + "px";
        this.panel.style.borderRadius = (7 * scale) + "px";
        this.layer.style.left = (-3.5 * scale) + "px";
        this.layer.style.top = (-3.5 * scale) + "px";
        this.layer.style.transform = "scale(" + scale + ")";
    }

    toggle() {
        this.setOpen(!this.panel.classList.contains("active"));
    }

    setOpen(open) {
        if (open) closeSiblingMenus(this.panel);
        this.panel.classList.toggle("active", !!open);
        if (open) {
            this.lastInventorySignature = this.inventorySignature();
            this.refresh();
            this.search.focus();
        }
        if (!open) {
            const craft = state.craftMenu;
            if (craft) {
                craft.hoverEntry = null;
                if (craft.tip) craft.tip.style.display = "none";
            }
        }
    }

    inventorySignature() {
        const inventory = state.inventory || {};
        const parts = [];
        for (const tier of state.tiers || []) {
            const items = inventory[tier.name] || {};
            for (const id in items) {
                if (items[id] > 0) parts.push(tier.name + ":" + id + ":" + items[id]);
            }
        }
        return parts.join("|");
    }

    getCost(rarity) {
        const costs = state.oracleConfig && state.oracleConfig.costs;
        const cost = costs && costs[rarity];
        return Number.isSafeInteger(cost) && cost > 0 ? cost : 0;
    }

    getOwned(rarity, petalId) {
        const tier = state.tiers && state.tiers[rarity];
        if (!tier) return 0;
        return Number((state.inventory && state.inventory[tier.name] || {})[petalId]) || 0;
    }

    computePetalIds() {
        const ids = new Set();
        for (const tier of state.tiers || []) {
            const inventory = state.inventory && state.inventory[tier.name] || {};
            for (const id in inventory) if (inventory[id] > 0) ids.add(Number(id));
        }
        return Array.from(ids).filter(id => {
            const petal = state.petalConfigs && state.petalConfigs[id];
            return petal && petal.name !== "Basic" &&
                (!this.searchQuery || petal.name.toLowerCase().includes(this.searchQuery.toLowerCase()));
        }).sort((a, b) => {
            const an = state.petalConfigs[a].name || "";
            const bn = state.petalConfigs[b].name || "";
            return an.localeCompare(bn);
        });
    }

    refresh() {
        this.renderGrid();
        this.updateAction();
    }

    queueVisibleSync() {
        if (this._syncQueued) return;
        this._syncQueued = true;

        requestAnimationFrame(() => {
            this._syncQueued = false;
            this.syncVisible();
        });
    }

    mountCell(v, row, rarity) {
        const host = document.createElement("div");
        host.className = "oracle-cell";
        host.style.cssText =
            "position:absolute;left:" + (5 + rarity * 70) + "px;top:" + (row * 70) + "px;" +
            "box-sizing:border-box;width:" + SLOT + "px;height:" + SLOT + "px;" +
            "background:" + SLOT_BG + ";border-radius:1.5px;cursor:default;";

        const entry = { host, cell: null };

        if (row < v.petalIds.length) {
            const petalId = v.petalIds[row];
            const owned = this.getOwned(rarity, petalId);
            const requirement = this.getCost(rarity);
            const usable = owned >= requirement && requirement > 0;
            const selected = this.selected &&
                this.selected.petalId === petalId &&
                this.selected.rarity === rarity;

            const cell = {
                el: host,
                petalId,
                rarity,
                owned,
                requirement,
                usable,
            };

            entry.cell = cell;

            if (owned > 0) {
                host.appendChild(makePetalCell(petalId, rarity, owned, requirement));
                host.style.filter = usable ? "" : "grayscale(1)";
                host.style.opacity = usable ? "" : "0.55";
                host.style.cursor = usable ? "pointer" : "default";

                if (selected) host.style.background = SLOT_BG_HI;

                host.addEventListener("mouseenter", () => {
                    this._hover(petalId, rarity, host);
                    if (cell.usable) host.style.background = SLOT_BG_HI;
                });

                host.addEventListener("mouseleave", () => {
                    this._unhover(petalId, rarity);
                    host.style.background = selected ? SLOT_BG_HI : SLOT_BG;
                });

                host.addEventListener("click", () => {
                    if (!cell.usable || this.pending) return;

                    this.selected = { petalId, rarity };
                    this.previewKey = "";
                    this.renderPreview(true);
                    this.renderGrid();
                    this.updateAction();
                });
            }
        }

        v.grid.appendChild(host);
        return entry;
    }

    unmountCell(entry) {
        if (entry.cell) {
            this._unhover(entry.cell.petalId, entry.cell.rarity);
        }

        entry.host.remove();
    }

    syncVisible() {
        const v = this._virtualGrid;
        if (!v || !this.gridWrapper) return;

        const wrapper = this.gridWrapper;
        const scrollTop = wrapper.scrollTop;
        const scrollLeft = wrapper.scrollLeft;
        const viewWidth = wrapper.clientWidth || 578;
        const viewHeight = wrapper.clientHeight || 331;

        const firstRow = Math.max(0, Math.floor(scrollTop / 70) - 1);
        const lastRow = Math.min(
            v.rowCount - 1,
            Math.floor((scrollTop + viewHeight) / 70) + 1
        );

        const firstCol = Math.max(
            0,
            Math.floor((scrollLeft - 5) / 70) - 1
        );
        const lastCol = Math.min(
            v.tierCount - 1,
            Math.floor((scrollLeft + viewWidth - 5) / 70) + 1
        );

        const wanted = new Set();

        for (let row = firstRow; row <= lastRow; row++) {
            for (let col = firstCol; col <= lastCol; col++) {
                wanted.add(row + ":" + col);
            }
        }

        for (const [key, entry] of v.mounted) {
            if (!wanted.has(key)) {
                this.unmountCell(entry);
                v.mounted.delete(key);
            }
        }

        for (const key of wanted) {
            if (v.mounted.has(key)) continue;

            const [row, col] = key.split(":").map(Number);
            v.mounted.set(key, this.mountCell(v, row, col));
        }

        this.cells = [];

        for (const entry of v.mounted.values()) {
            if (entry.cell) this.cells.push(entry.cell);
        }
    }

    renderGrid() {
        if (!this.gridWrapper || !state.tiers || !state.inventory || !state.petalConfigs) return;

        const oldScrollTop = this.gridWrapper.scrollTop;
        const oldScrollLeft = this.gridWrapper.scrollLeft;

        if (this._virtualGrid) {
            for (const entry of this._virtualGrid.mounted.values()) {
                this.unmountCell(entry);
            }
        }

        this._virtualGrid = null;
        this.cells = [];

        const petalIds = this.computePetalIds();
        const tierCount = Math.max(1, state.tiers.length - 1);
        const rowCount = this.searchQuery
            ? petalIds.length
            : Math.max(5, petalIds.length);

        this.gridWrapper.style.height =
            Math.max(0, Math.min(331.4, rowCount * 70 - 2)) + "px";

        const grid = document.createElement("div");
        grid.style.cssText =
            "position:relative;width:" + (5 + tierCount * 70) + "px;" +
            "height:" + Math.max(0, rowCount * 70 - 10) + "px;";

        this.gridWrapper.replaceChildren(grid);

        if (!petalIds.length) {
            const empty = document.createElement("div");
            empty.textContent = this.searchQuery
                ? "No matching petals"
                : "No petals in your inventory";

            empty.style.cssText =
                "position:absolute;left:0;top:0;padding:20px;color:#fff;" +
                "font:bold 14px Ubuntu,sans-serif;text-shadow:1px 1px #000;";

            grid.appendChild(empty);
        } else {
            this._virtualGrid = {
                petalIds,
                tierCount,
                rowCount,
                grid,
                mounted: new Map(),
            };
        }

        this.gridWrapper.scrollTop = oldScrollTop;
        this.gridWrapper.scrollLeft = oldScrollLeft;

        this.syncVisible();
        this.updateAction();
    }

    canUpgrade() {
        if (!this.selected || this.pending || Date.now() < this.cooldownUntil) return false;
        const cost = this.getCost(this.selected.rarity);
        return cost > 0 && this.getOwned(this.selected.rarity, this.selected.petalId) >= cost;
    }

    previewData() {
        if (this.resultPreview) {
            return {
                petalId: this.resultPreview.petalId,
                rarity: this.resultPreview.rarity,
                amount: this.resultPreview.amount,
                result: true,
            };
        }
        if (!this.selected) return null;
        const owned = this.getOwned(this.selected.rarity, this.selected.petalId);
        const requirement = this.getCost(this.selected.rarity);
        if (!this.pending && (!requirement || owned < requirement)) return null;
        return {
            petalId: this.selected.petalId,
            rarity: this.selected.rarity,
            amount: Math.min(owned, requirement),
            result: false,
        };
    }

    renderPreview(animate = false) {
        if (this.previewAnimating) return;
        const data = this.previewData();
        const key = data ? [data.petalId, data.rarity, data.amount, data.result ? 1 : 0].join("|") : "";
        if (key === this.previewKey) return;
        this.previewKey = key;
        this.preview.replaceChildren();
        if (!data) return;

        const cell = makePetalCell(data.petalId, data.rarity, data.amount, data.amount, 70, true);
        cell.style.pointerEvents = "none";
        this.preview.appendChild(cell);
        if (animate) {
            cell.style.transformOrigin = "center center";
            cell.style.transform = "scale(0.35) rotate(" + (TAU * 0.35) + "rad)";
            cell.style.opacity = "0";
            requestAnimationFrame(() => {
                if (!cell.isConnected) return;
                cell.style.transition = "transform 220ms cubic-bezier(0,0,0.2,1),opacity 220ms ease-out";
                cell.style.transform = "scale(1) rotate(0rad)";
                cell.style.opacity = "1";
            });
        }
    }

    removePreview(auto = false) {
        if (this.pending || this.previewAnimating) return;

        const craft = state.craftMenu;
        if (craft) {
            craft.hoverEntry = null;
            if (craft.tip) craft.tip.style.display = "none";
        }

        const cell = this.preview.firstElementChild;
        if (!cell) return;
        this.previewAnimating = true;
        if (this.resultPreview) this.resultPreview = null;
        else this.selected = null;

        cell.style.transformOrigin = "center center";
        cell.style.transition = "transform 220ms cubic-bezier(0.4,0,1,1),opacity 220ms ease-in";
        cell.style.transform = "scale(0.35) rotate(" + (TAU * 0.35) + "rad)";
        cell.style.opacity = "0";
        setTimeout(() => {
            if (cell.parentNode === this.preview) cell.remove();
            this.previewKey = "";
            this.previewAnimating = false;
            this.renderPreview(false);
            this.renderGrid();
            this.updateAction();
        }, 230);
    }

    updateAction() {
        if (!this.actionButton) return;
        if (!this.pending && !this.resultPreview && this.selected) {
            const requirement = this.getCost(this.selected.rarity);
            const owned = this.getOwned(this.selected.rarity, this.selected.petalId);
            if (!requirement || owned < requirement) {
                this.removePreview(true);
                return;
            }
        }
        const selected = this.selected;
        const remaining = Math.max(0, Math.ceil((this.cooldownUntil - Date.now()) / 1000));
        const ready = remaining <= 0;
        const cost = selected ? this.getCost(selected.rarity) : 0;
        const owned = selected ? this.getOwned(selected.rarity, selected.petalId) : 0;
        const can = this.canUpgrade();

        const tier = selected && state.tiers ? state.tiers[selected.rarity] : null;
        const useTierColor = can && tier && tier.color;
        this.renderPreview(false);
        this.actionInner.style.background = useTierColor ? tier.color : "#777777";
        this.actionButton.style.background = useTierColor ? shadeHex(tier.color, 0.3) : "#606060";
        this.actionButton.style.cursor = can ? "pointer" : "default";

        if (this.pending) {
            this.rateEl.textContent = "Upgrading...";
        } else if (!ready) {
            this.rateEl.textContent = "Cooldown " + Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0");
        } else {
            this.rateEl.textContent = "";
        }

        let text = "Select a petal to guarantee an upgrade";
        let color = "#fff";
        if (Date.now() < this.messageUntil) {
            text = this.message;
            color = "#4ade80";
        } else if (selected && cost && owned < cost) {
            text = "You need " + formatAmount(cost - owned) + " more petals";
        } else if (this.pending) {
            text = "Upgrading...";
        } else if (selected && can) {
            text = "Ready to guarantee an upgrade";
        } else if (!ready) {
            text = "The Oracle is recharging";
        }
        this.status.textContent = text;
        this.status.style.color = color;
        this.status.style.display = "block";
    }

    requestUpgrade() {
        if (!this.canUpgrade() || !state.socket) return;
        const { petalId, rarity } = this.selected;
        this.resultPreview = null;
        this.pending = true;
        this.updateAction();
        state.socket.talk(SERVER_BOUND.ORACLE_REQUEST, { rarity, petalId });
    }

    handleResult(data) {
        this.pending = false;
        this.cooldownUntil = Date.now() + Math.max(0, Number(data.cooldown) || 0);

        const fromRarity = Number(data.fromRarity ?? data.rarity);
        const petalId = Number(data.petalIdx ?? data.petalId);
        const nextRarity = fromRarity + 1;
        if (Number.isInteger(petalId) && Number.isInteger(nextRarity) && state.tiers && state.tiers[nextRarity]) {
            this.selected = null;
            this.resultPreview = {
                petalId,
                rarity: nextRarity,
                amount: 1,
            };
            this.previewKey = "";
            this.renderPreview(true);
            const tier = state.tiers[nextRarity];
            const craft = state.craftMenu;
            if (craft && typeof craft.spawnSuccessBurst === "function") {
                craft.spawnSuccessBurst(this.effectLayer, 210, 180, tier.color || "#ffd860");
            }
        }
        this.message = "Oracle upgrade successful!";
        this.messageUntil = Date.now() + 4000;
        this.refresh();
    }

    abortOracle() {
        this.pending = false;
        this.updateAction();
    }
}

export function initOracleMenu(buttonContainer) {
    if (!buttonContainer || document.getElementById("oracleMenuButton")) return;
    return new OracleMenu(buttonContainer);
}

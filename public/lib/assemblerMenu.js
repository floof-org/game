import { getPetalIcon } from "./renders.js";
import { state } from "./net.js";
import { SERVER_BOUND } from "./protocol.js";
import { formatAmount } from "./inventory.js";
import { closeSiblingMenus } from "./craftMenu.js";

const PANEL_W = 410;
const PANEL_H = 570;
const BORDER = 5;
const SLOT = 64;
const RING_CX = PANEL_W / 2;
const RING_CY = 205;
const RING_R = 94;
const RING_MAX_R = 135;
const BTN_W = 105;
const BTN_H = 39;
const BTN_TOP = 372;
const ARROW_W = 24;
const BOX_W = 46;
const STEP_H = 28;
const STEP_TOP = BTN_TOP + BTN_H + 10;
const MAX_AMOUNT = 99999;
const ASSEMBLE_ANIMATION_MS = 420;

const PANEL_BG = "#999999";
const PANEL_BORDER = "#7c7c7c";
const SLOT_OUT = "#606060";
const SLOT_IN = "#737373";
const OUTLINE = "1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,0 1px 0 #000,0 -1px 0 #000,1px 0 0 #000,-1px 0 0 #000";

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

// Petal-only icon: no slot frame, background, label, or inventory badge.
function makePetalIcon({ petalId, rarity, size, dim = false, badge = "" }) {
    const wrap = document.createElement("div");
    wrap.style.cssText =
        "position:absolute;width:" + size + "px;height:" + size + "px;" +
        "pointer-events:auto;cursor:pointer;transform-origin:center center;";

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(size * 2);
    canvas.height = Math.ceil(size * 2);
    canvas.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;" +
        (dim ? "filter:grayscale(1) brightness(.85);" : "");
    try {
        const icon = getPetalIcon(petalId, rarity, "oneshot");
        if (icon) canvas.getContext("2d").drawImage(icon, 0, 0, canvas.width, canvas.height);
    } catch (_) {}
    wrap.appendChild(canvas);

    if (badge) {
        const tag = document.createElement("div");
        tag.textContent = badge;
        tag.style.cssText =
            "position:absolute;left:90%;bottom:80%;transform:translate(-50%,0) rotate(30deg);" +
            "transform-origin:center;font-size:15px;font-weight:bold;font-family:Ubuntu,sans-serif;" +
            "color:#fff;white-space:nowrap;pointer-events:none;text-shadow:" + OUTLINE + ";";
        wrap.appendChild(tag);
    }

    return wrap;
}

class AssemblerMenu {
constructor(buttonContainer) {
        this.buttonContainer = buttonContainer;
        this.amount = 1;
        this.pending = false;
        this.animating = false;
        this.resultShown = false;
        this.resultAnimating = false;
        this.pendingResult = null;
        this.animationFrame = null;
        this.lastInventorySignature = "";

        this.createButton();
        this.createPanel();
        this.refresh();

        this.refreshTimer = setInterval(() => {
            if (!this.panel || !this.panel.classList.contains("active") || this.pending || this.animating || this.resultShown) return;
            const signature = this.inventorySignature();
            if (signature !== this.lastInventorySignature) {
                this.lastInventorySignature = signature;
                this.refresh();
            }
        }, 250);

        state.assemblerMenu = this;
    }

setAvailable(available) {
    this.button.style.display = available ? "flex" : "none";

    if (!available && this.panel.classList.contains("active")) {
        this.setOpen(false);
    }
}
setRecipe(recipe) {
        state.assemblerRecipe = recipe || null;
        this.pending = false;
        this.animating = false;
        this.resultShown = false;
        this.pendingResult = null;
        this.clearResult();
        this.refresh();
    }

    getAmount() {
        return this.amount;
    }
requestAssemble() {
        if (!this.canAssemble() || !state.socket) return;

        const amount = this.getAmount();
        this.pending = true;
        this.pendingResult = null;
        this.updateAction();
        this.animateIngredientsToCenter();

        state.socket.talk(SERVER_BOUND.ASSEMBLER_REQUEST, { amount });
    }

    // Reveal the output. outputs: [{ petalId, rarity?, amount }]
showResult(outputs) {
        this.clearResult();
        const list = (outputs || []).filter(o => o && Number.isInteger(Number(o.petalId)));
        if (!list.length) {
            this.restoreIngredients(false);
            return;
        }

        this.resultShown = true;
        this.slotLayer.replaceChildren();
        const recipe = this.getRecipe();
        const gap = 8;
        const size = list.length === 1 ? 64 : Math.max(34, Math.min(54, 330 / list.length));
        const total = list.length * size + (list.length - 1) * gap;
        const left = RING_CX - total / 2;

        list.forEach((o, i) => {
            const petalId = Number(o.petalId);
            const rarity = o.rarity ?? (recipe ? recipe.rarity : 0);
            const amount = Number(o.amount) || 1;
            const slot = makePetalIcon({
                petalId,
                rarity,
                size,
                badge: amount > 1 ? "x" + formatAmount(amount) : "",
            });
            slot.style.left = (left + i * (size + gap)) + "px";
            slot.style.top = (RING_CY - size / 2) + "px";
            slot.style.zIndex = "3";
            slot.dataset.resultOutput = "1";
            slot.style.cursor = "pointer";
            slot.style.transform = "scale(.25) rotate(-540deg)";
            slot.style.opacity = "0";
            slot.addEventListener("click", () => this.dismissResult());
            slot.addEventListener("mouseenter", () => this._hover(petalId, rarity, slot));
            slot.addEventListener("mouseleave", () => this._unhover(petalId, rarity));
            this.resultLayer.appendChild(slot);
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    if (!slot.isConnected) return;
            
                    slot.style.transition =
                        "transform 320ms cubic-bezier(.16,.8,.24,1),opacity 260ms ease-out";
                    slot.style.transform = "scale(1) rotate(0deg)";
                    slot.style.opacity = "1";
                });
            });
        });

        const tier = state.tiers && state.tiers[recipe?.rarity];
        const craft = state.craftMenu;
        if (craft && typeof craft.spawnSuccessBurst === "function") {
            craft.spawnSuccessBurst(this.resultLayer, RING_CX, RING_CY, tier?.color || "#ffd860");
        }
        this.updateAction();
    }
dismissResult() {
        if (this.resultAnimating || !this.resultShown) return;
        this.resultAnimating = true;
        const outputs = Array.from(this.resultLayer.querySelectorAll('[data-result-output="1"]'));
        const animations = outputs.map(output => output.animate(
            [
                { transform: "scale(1) rotate(0deg)", opacity: 1 },
                { transform: "scale(0.35) rotate(126deg)", opacity: 0 },
            ],
            {
                duration: 220,
                easing: "cubic-bezier(0.4,0,1,1)",
                fill: "forwards",
            }
        ));
        Promise.all(animations.map(animation => animation.finished.catch(() => {})))
            .then(() => this.restoreIngredients(true));
    }

clearResult() {
        if (this.resultLayer) this.resultLayer.replaceChildren();
        this._hideTip();
    }
onSlotClick() {
        // Ingredient icons are display-only.
    }

    animateIngredientsToCenter() {
        if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
        this.animating = true;
        const icons = Array.from(this.slotLayer.children);
        const start = performance.now();
        const duration = ASSEMBLE_ANIMATION_MS;

        const tick = now => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            icons.forEach((icon, i) => {
                const fromX = Number(icon.dataset.centerX);
                const fromY = Number(icon.dataset.centerY);
                const size = Number(icon.dataset.iconSize);
                const dx = fromX + size / 2 - RING_CX;
                const dy = fromY + size / 2 - RING_CY;
                const startAngle = Math.atan2(dy, dx);
                const startRadius = Math.hypot(dx, dy);
                const angle = startAngle + eased * Math.PI * 3;
                const radius = startRadius * (1 - eased);
                const x = RING_CX + Math.cos(angle) * radius - size / 2;
                const y = RING_CY + Math.sin(angle) * radius - size / 2;
                icon.style.left = x + "px";
                icon.style.top = y + "px";
                icon.style.transform = "rotate(" + (eased * (360 + i * 24)) + "deg) scale(" + (1 - eased * .78) + ")";
                icon.style.opacity = String(1 - eased);
            });
            if (t < 1) {
                this.animationFrame = requestAnimationFrame(tick);
            } else {
                this.animationFrame = null;
                this.animating = false;
                this.slotLayer.replaceChildren();
                if (this.restoreAfterAnimation) {
                    this.restoreAfterAnimation = false;
                    this.restoreIngredients(true);
                } else if (this.pendingResult) {
                    const result = this.pendingResult;
                    this.pendingResult = null;
                    this.finishResult(result);
                } else {
                    this.updateAction();
                }
            }
        };
        this.animationFrame = requestAnimationFrame(tick);
    }

    handleResult(data) {
        this.pending = false;
        if (!data || data.error) {
            this.pendingResult = null;
            if (this.animating) {
                // Let the inward animation finish, then softly restore the ingredients.
                this.restoreAfterAnimation = true;
            } else {
                this.restoreIngredients(true);
            }
            this.updateAction();
            return;
        }

        if (this.animating) this.pendingResult = data;
        else this.finishResult(data);
    }

    finishResult(data) {
        if (!data || data.error) {
            this.restoreIngredients(true);
            return;
        }
        this.showResult(data.outputs);
        this.lastInventorySignature = this.inventorySignature();
    }

    restoreIngredients(animate = true) {
        if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
        this.animationFrame = null;
        this.animating = false;
        this.pending = false;
        this.pendingResult = null;
        this.resultShown = false;
        this.resultAnimating = false;
        this.clearResult();
        this.refresh();

        if (!animate) return;
        const icons = Array.from(this.slotLayer.children);
        icons.forEach(icon => {
            const animation = icon.animate(
                [
                    { opacity: 0, transform: "scale(.25) rotate(540deg)" },
                    { opacity: 1, transform: "scale(1) rotate(0deg)" },
                ],
                {
                    duration: 300,
                    easing: "cubic-bezier(.16,.8,.24,1)",
                    fill: "forwards",
                }
            );
            animation.onfinish = () => {
                icon.style.opacity = "1";
                icon.style.transform = "scale(1) rotate(0deg)";
                animation.cancel();
            };
        });
        this.updateAction();
    }

    // ---- tooltips (reuses the craft menu tooltip, like the Oracle) ---------

    _hover(petalId, rarity, element) {
        const craft = state.craftMenu;
        if (!craft || !craft.showTooltip || !craft.tip) return;
        craft.hoverEntry = { index: petalId, rarity };
        craft.showTooltip(element);
    }

    _unhover(petalId, rarity) {
        const craft = state.craftMenu;
        if (!craft) return;
        const hover = craft.hoverEntry;
        if (hover && hover.index === petalId && hover.rarity === rarity) this._hideTip();
    }

    _hideTip() {
        const craft = state.craftMenu;
        if (!craft) return;
        craft.hoverEntry = null;
        if (craft.tip) craft.tip.style.display = "none";
    }

    // ---- DOM ---------------------------------------------------------------

    createButton() {
        this.button = document.createElement("button");
        this.button.id = "assemblerMenuButton";
        this.button.tabIndex = -1;
        this.button.style.cssText =
            "width:40px;height:40px;padding:0;background:#999999;border:4px solid #6e6e6e;" +
            "display:none;align-items:center;justify-content:center;cursor:pointer;";
        // Cogwheel: ring + hub + 8 teeth.
        this.button.innerHTML =
            '<svg class="menuIcon" viewBox="0 0 512 512" width="28" height="28">' +
            '<circle cx="256" cy="256" r="128" fill="none" stroke="#fff" stroke-width="64"/>' +
            '<path d="M256 52V120M256 392V460M52 256H120M392 256H460M112 112L160 160M352 352L400 400M400 112L352 160M160 352L112 400" ' +
            'stroke="#fff" stroke-width="64" stroke-linecap="butt" fill="none"/>' +
            '<circle cx="256" cy="256" r="40" fill="#fff"/>' +
            "</svg>";
        this.button.addEventListener("click", () => this.toggle());
        const last = this.buttonContainer.lastElementChild;
        if (last) this.buttonContainer.insertBefore(this.button, last);
        else this.buttonContainer.appendChild(this.button);
    }

    createPanel() {
        document.getElementById("assemblerMenuPanel")?.remove();

        this.panel = document.createElement("div");
        this.panel.id = "assemblerMenuPanel";
        this.panel.className = "menu";
        this.panel.style.cssText =
            "box-sizing:border-box;padding:0;overflow:hidden;background:" + PANEL_BG + ";" +
            "border:" + BORDER + "px solid " + PANEL_BORDER + ";border-radius:3px;font-family:Ubuntu,sans-serif;color:#fff;";

        this.layer = document.createElement("div");
        this.layer.style.cssText =
            "position:absolute;left:" + (-BORDER / 2) + "px;top:" + (-BORDER / 2) + "px;width:" + PANEL_W + "px;height:" + PANEL_H + "px;" +
            "transform-origin:0 0;transition:none;";
        this.panel.appendChild(this.layer);

        if (!document.getElementById("assemblerMenuStyles")) {
            const style = document.createElement("style");
            style.id = "assemblerMenuStyles";
            style.textContent =
                "#menus2 #assemblerMenuPanel{left:60px;bottom:-500px;}" +
                "#menus2 #assemblerMenuPanel.active{left:60px;bottom:5px;}" +
                "#assemblerMenuPanel *{box-sizing:border-box;}" +
                "#assemblerMenuAmount::selection{background:#9bb7ff;}" +
                "#assemblerMenuPanel .asm-arrow polygon{fill:#717171;stroke:#454545;}" +
                "#assemblerMenuPanel .asm-arrow:hover polygon{fill:#868686;stroke:#454545;}" +
                "#assemblerMenuPanel .asm-arrow:active polygon{fill:#5f5f5f;stroke:#383838;}";
            (document.head || document.documentElement).appendChild(style);
        }

        (document.getElementById("menus2") || document.body).appendChild(this.panel);
        this.applyPanelSize();
        window.addEventListener("resize", () => this.applyPanelSize());

        // Title
        const title = document.createElement("div");
        title.textContent = "Assemble";
        title.style.cssText = "position:absolute;left:0;top:14px;width:" + PANEL_W + "px;text-align:center;line-height:24px;";
        outlinedText(title, 24, 2.88);
        this.layer.appendChild(title);

        // Close button
        this.closeButton = document.createElement("div");
        this.closeButton.style.cssText =
            "position:absolute;left:" + (PANEL_W - 29 - 14) + "px;top:12px;width:29px;height:29px;border-radius:7px;" +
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

        // Ingredient ring (rebuilt on refresh) and output layer (hidden until assembled)
        this.slotLayer = document.createElement("div");
        this.slotLayer.style.cssText = "position:absolute;left:0;top:0;width:" + PANEL_W + "px;height:" + PANEL_H + "px;pointer-events:none;";
        this.layer.appendChild(this.slotLayer);

        this.resultLayer = document.createElement("div");
        this.resultLayer.style.cssText = "position:absolute;left:0;top:0;width:" + PANEL_W + "px;height:" + PANEL_H + "px;pointer-events:none;z-index:2;";
        this.layer.appendChild(this.resultLayer);

        // Assemble button
        this.actionButton = document.createElement("div");
        this.actionButton.style.cssText =
            "position:absolute;left:" + ((PANEL_W - BTN_W) / 2) + "px;top:" + BTN_TOP + "px;width:" + BTN_W + "px;height:" + BTN_H + "px;" +
            "border-radius:9px;background:" + SLOT_OUT + ";cursor:default;z-index:2;user-select:none;transition:none;";
        this.actionInner = document.createElement("div");
        this.actionInner.style.cssText =
            "position:absolute;left:4px;top:4px;right:4px;bottom:4px;border-radius:6px;background:" + SLOT_IN + ";";
        this.actionButton.appendChild(this.actionInner);
        const actionLabel = document.createElement("div");
        actionLabel.textContent = "Assemble";
        actionLabel.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:grid;place-items:center;";
        outlinedText(actionLabel, 18, 2.2);
        this.actionButton.appendChild(actionLabel);
        this.actionButton.addEventListener("click", () => this.requestAssemble());
        this.actionButton.addEventListener("mouseenter", () => {
            if (this.canAssemble()) this.actionButton.style.filter = "brightness(1.12)";
        });
        this.actionButton.addEventListener("mouseleave", () => { this.actionButton.style.filter = ""; });
        this.layer.appendChild(this.actionButton);

        // Amount stepper:  <  [ 1 ]  >
        const stepper = document.createElement("div");
        const stepW = ARROW_W * 2 + BOX_W;
        stepper.style.cssText =
            "position:absolute;left:" + ((PANEL_W - stepW) / 2) + "px;top:" + STEP_TOP + "px;" +
            "width:" + stepW + "px;height:" + STEP_H + "px;display:flex;z-index:2;";
        const makeArrow = dir => {
            const arrow = document.createElement("div");
            arrow.className = "asm-arrow";
            arrow.style.cssText = "width:" + ARROW_W + "px;height:" + STEP_H + "px;cursor:pointer;touch-action:none;";
            const points = dir < 0 ? "21,3 3,14 21,25" : "3,3 21,14 3,25";
            arrow.innerHTML =
                '<svg viewBox="0 0 ' + ARROW_W + " " + STEP_H + '" width="' + ARROW_W + '" height="' + STEP_H + '" style="display:block;pointer-events:none">' +
                '<polygon points="' + points + '" stroke-width="3" stroke-linejoin="round"/></svg>';
            this.bindHold(arrow, dir);
            return arrow;
        };
        this.amountInput = document.createElement("input");
        this.amountInput.type = "text";
        this.amountInput.id = "assemblerMenuAmount";
        this.amountInput.inputMode = "numeric";
        this.amountInput.autocomplete = "off";
        this.amountInput.spellcheck = false;
        this.amountInput.maxLength = String(MAX_AMOUNT).length;
        this.amountInput.value = "1";
        this.amountInput.style.cssText =
            "width:" + BOX_W + "px;height:" + STEP_H + "px;background:#eeeeee;color:#000;border:3px solid #000;border-radius:0;" +
            "padding:0;margin:0;text-align:center;font-family:Ubuntu,sans-serif;font-weight:bold;font-size:18px;outline:none;" +
            "user-select:text;-webkit-user-select:text;";
        this.amountInput.addEventListener("focus", () => this.amountInput.select());
        this.amountInput.addEventListener("input", () => {
            const digits = this.amountInput.value.replace(/\D/g, "").slice(0, String(MAX_AMOUNT).length);
            if (digits !== this.amountInput.value) this.amountInput.value = digits;
            // Thresholds follow the typed number live; the box is tidied on blur.
            if (digits !== "") this.applyAmount(parseInt(digits, 10), false);
        });
        this.amountInput.addEventListener("blur", () => {
            this.applyAmount(parseInt(this.amountInput.value, 10) || 1, true);
        });
        this.amountInput.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === "Escape") this.amountInput.blur();
        });
        ["keydown", "keyup", "keypress"].forEach(evt => {
            this.amountInput.addEventListener(evt, event => event.stopPropagation());
        });
        stepper.append(makeArrow(-1), this.amountInput, makeArrow(1));
        this.layer.appendChild(stepper);

        // Description
        const desc = document.createElement("div");
        desc.textContent = "Combine specific petals to assemble a new petal.";
        desc.style.cssText =
            "position:absolute;left:" + ((PANEL_W - 330) / 2) + "px;top:" + (STEP_TOP + STEP_H + 38) + "px;width:330px;" +
            "text-align:center;line-height:20px;";
        outlinedText(desc, 15, 1.8);
        desc.style.whiteSpace = "normal";
        desc.style.textWrap = "balance"; // avoids a lone word on the second line
        this.layer.appendChild(desc);

    }

    // Press once = one step; hold = repeat.
    bindHold(el, dir) {
        let delay = 0;
        let repeat = 0;
        const stop = () => { clearTimeout(delay); clearInterval(repeat); };
        el.addEventListener("pointerdown", event => {
            event.preventDefault();
            stop();
            this.amountInput.blur();
            this.applyAmount(this.amount + dir, true);
            delay = setTimeout(() => {
                repeat = setInterval(() => this.applyAmount(this.amount + dir, true), 70);
            }, 350);
        });
        ["pointerup", "pointerleave", "pointercancel"].forEach(evt => el.addEventListener(evt, stop));
    }

    applyPanelSize() {
        if (!this.panel || !this.layer) return;
        let scale = Math.min(0.7, (window.innerHeight - 20) / (PANEL_H + BORDER), (window.innerWidth - 70) / (PANEL_W + BORDER));
        scale = Math.max(0.25, scale);
        this.scale = scale;
        this.panel.style.width = ((PANEL_W + BORDER) * scale) + "px";
        this.panel.style.height = ((PANEL_H + BORDER) * scale) + "px";
        this.panel.style.borderWidth = (BORDER * scale) + "px";
        this.panel.style.borderRadius = (3 * scale) + "px";
        this.layer.style.left = (-BORDER / 2 * scale) + "px";
        this.layer.style.top = (-BORDER / 2 * scale) + "px";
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
        } else {
            this.amountInput.blur();
            if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
            this.pending = false;
            this.animating = false;
            this.pendingResult = null;
            this.restoreAfterAnimation = false;
            this.resultShown = false;
            this.clearResult();
            this.refresh();
        }
    }

    // ---- data --------------------------------------------------------------

    applyAmount(value, rewriteInput) {
        const next = Math.min(MAX_AMOUNT, Math.max(1, Math.floor(Number(value)) || 1));
        const changed = next !== this.amount;
        this.amount = next;
        if (rewriteInput) this.amountInput.value = String(next);
        if (changed) this.refresh();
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

    getOwned(rarity, petalId) {
        const tier = state.tiers && state.tiers[rarity];
        if (!tier) return 0;
        return Number((state.inventory && state.inventory[tier.name] || {})[petalId]) || 0;
    }

getRecipe() {
    return state.assemblerRecipe || null;
}
hasIngredients(recipe) {
        if (!recipe || !Array.isArray(recipe.inputs)) return false;
        const required = new Map();
        for (const entry of recipe.inputs) {
            const total = (required.get(entry.petalId) || 0) + entry.amount * this.amount;
            if (!Number.isSafeInteger(total)) return false;
            required.set(entry.petalId, total);
        }
        for (const [petalId, amount] of required) {
            if (this.getOwned(recipe.rarity, petalId) < amount) return false;
        }
        return true;
    }
canAssemble() {
        return !this.pending && !this.animating && !this.resultShown &&
            this.hasIngredients(this.getRecipe());
    }

    // ---- rendering ---------------------------------------------------------

    refresh() {
        this.renderSlots();
        this.updateAction();
    }
renderSlots() {
        if (!this.slotLayer || this.animating || this.resultShown) return;
        this._hideTip();
        const recipe = this.getRecipe();
        const nodes = [];
        if (recipe && recipe.inputs && recipe.inputs.length) {
            const count = recipe.inputs.length;
            const radius = Math.min(
                RING_MAX_R,
                Math.max(95, (SLOT * count * 1.5) / (Math.PI * 2))
            );
            const size = Math.min(SLOT, Math.max(30, (radius * Math.PI * 2) / (count * 1.12)));
            recipe.inputs.forEach((entry, i) => {
                const angle = -Math.PI / 2 + (i * Math.PI * 2) / count;
                const cx = RING_CX + Math.cos(angle) * radius;
                const cy = RING_CY + Math.sin(angle) * radius;
                const owned = this.getOwned(recipe.rarity, entry.petalId);
                const required = entry.amount * this.amount;
                const ok = owned >= required;
                const icon = makePetalIcon({
                    petalId: entry.petalId,
                    rarity: recipe.rarity,
                    size,
                    dim: !ok,
                    badge: formatAmount(owned) + "/" + formatAmount(required),
                });
                const x = cx - size / 2;
                const y = cy - size / 2;
                icon.style.left = x + "px";
                icon.style.top = y + "px";
                icon.dataset.centerX = String(x);
                icon.dataset.centerY = String(y);
                icon.dataset.iconSize = String(size);
                icon.addEventListener("mouseenter", () => this._hover(entry.petalId, recipe.rarity, icon));
                icon.addEventListener("mouseleave", () => this._unhover(entry.petalId, recipe.rarity));
                nodes.push(icon);
            });
        }
        this.slotLayer.replaceChildren(...nodes);
    }
updateAction() {
        if (!this.actionButton) return;
        const can = this.canAssemble();
        const tier = this.getRecipe() && state.tiers && state.tiers[this.getRecipe().rarity];
        const color = can && tier && tier.color ? tier.color : SLOT_IN;
        this.actionInner.style.background = color;
        this.actionButton.style.background = can ? shadeHex(color, 0.3) : SLOT_OUT;
        this.actionButton.style.cursor = can ? "pointer" : "default";
        this.actionButton.style.filter = "";
    }
}

export function initAssemblerMenu(buttonContainer) {
    if (!buttonContainer || document.getElementById("assemblerMenuButton")) return;
    // Never let a problem in this menu take the whole game down with it.
    try {
        const menu = new AssemblerMenu(buttonContainer);
        return menu;
    } catch (err) {
        document.getElementById("assemblerMenuButton")?.remove();
        document.getElementById("assemblerMenuPanel")?.remove();
    }
}



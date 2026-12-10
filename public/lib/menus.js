import { mixColors } from "./canvas.js";
import { options, colors } from "./util.js";
import * as net from "./net.js";

export function showMenu(menuID) {
    document.getElementById(menuID).classList.add("active");
}

const topButtons = document.getElementById("topButtons");
const bottomButtons = document.getElementById("bottomButtons");
const menuContainer = document.getElementById("menus");
const buttonsContainer = document.getElementById("menus2");

const menuColors = [
    "#C8C8C8",
    "#88C8BA",
    "#C8BA88",
    "#7289DA",
    "#C88888"
];

const buttonColors = [
    colors.inventory
];
const closeButton = topButtons.querySelector("#closeButton");
for (let i = 0; i < 5; i++) {
    const child = topButtons.children.item(i);

    child.style.backgroundColor = menuColors[i % menuColors.length];
    child.style.borderColor = mixColors(menuColors[i % menuColors.length], "#000000", .2);

    const image = new Image();
    image.src = "./assets/" + child.id + ".svg";
    image.onload = function () {
        child.appendChild(image);
    }

    if (i === 4) {
        child.onclick = function () {
            for (let j = 0; j < menuContainer.children.length; j++) {
                menuContainer.children.item(j).classList.remove("active");
            }

            closeButton.classList.add("inactive");
        }
    } else if (i === 3) {
        child.onclick = function () {
            window.open("https://discord.gg/floof-1068705909607501914");
        }
    } else {
        const menu = menuContainer.children.item(i);
        if (menu.classList.contains("settings")) {
            menu.querySelectorAll(".tab").forEach(tab => {
                tab.onclick = () => menu.querySelectorAll(".tab, .tab-page").forEach(e => e.classList.toggle("active", e === tab || e.dataset.page === tab.dataset.tab));
            });
            menu.querySelector("#settingsClose").onclick = () => closeButton.click();

            let gear, hover = false;
            const updateGear = () => {
                const img = child.querySelector("img");
                if (!img) return;

                const spin = hover || menu.classList.contains("active");
                if (spin === (gear?.id === "spin")) return;

                const m = new DOMMatrix(getComputedStyle(img).transform);
                const a = (Math.atan2(m.b, m.a) * 180 / Math.PI + 360) % 360;

                gear?.cancel();
                gear = spin
                    ? img.animate({ transform: [`rotate(${a}deg)`, `rotate(${a + 360}deg)`] }, { duration: 6000, iterations: Infinity })
                    : img.animate({ transform: [`rotate(${a}deg)`, `rotate(${a > 180 ? 360 : 0}deg)`] }, { duration: 500 + Math.min(a, 360 - a) * 8, easing: "ease-in-out" });
                gear.id = spin ? "spin" : "back";
            };
            child.addEventListener("mouseenter", () => { hover = true; updateGear(); });
            child.addEventListener("mouseleave", () => { hover = false; updateGear(); });
            new MutationObserver(updateGear).observe(menu, { attributes: true, attributeFilter: ["class"] });
        } else {
            menu.style.backgroundColor = menuColors[i % menuColors.length];
            menu.style.borderColor = mixColors(menuColors[i % menuColors.length], "#000000", .2);
        }

        child.onclick = function () {
            if (menu.classList.contains("active")) {
                for (let j = 0; j < menuContainer.children.length; j++) {
                    menuContainer.children.item(j).classList.remove("active");
                }

                closeButton.classList.add("inactive");
                return;
            }


            for (let j = 0; j < menuContainer.children.length; j++) {
                menuContainer.children.item(j).classList.remove("active");
            }

            menu.classList.toggle("active");
            closeButton.classList.remove("inactive");
        }
    }
}

for (let i = 0; i < 1; i++) {
    const child = bottomButtons.children.item(i);

    child.style.backgroundColor = colors.inventory;
    child.style.borderColor = mixColors(colors.inventory, "#000000", .2);

    child.style.left = "10px";
    child.style.bottom = "10px";

    const menu = buttonsContainer.children.item(i);
    menu.style.backgroundColor = colors.inventory
    menu.style.borderColor = mixColors(colors.inventory, "#000000", .2);

    child.onclick = function () {
        if (menu.classList.contains("active")) {
            for (let j = 0; j < buttonsContainer.children.length; j++) {
                buttonsContainer.children.item(j).classList.remove("active");
            }
            return;
        }

        for (let j = 0; j < buttonsContainer.children.length; j++) {
            buttonsContainer.children.item(j).classList.remove("active");
        }

        menu.classList.toggle("active");
    }
}

export function showMenus() {
    document.getElementById("menuContainer").classList.add("active");
}

export function hideMenus() {
    document.getElementById("menuContainer").classList.remove("active");
    for (let j = 0; j < menuContainer.children.length; j++) {
        menuContainer.children.item(j).classList.remove("active");
    }
}

function bindCheckbox(option, elementID) {
    const element = document.getElementById(elementID);

    if (!element) {
        console.warn("Missing checkbox:", elementID);
        return;
    }

    const saved = localStorage.getItem("options-" + option);

    if (saved !== null) {
        options[option] = saved === "true";
    }

    element.checked = options[option];

    element.onchange = function () {
        options[option] = element.checked;

        localStorage.setItem(
            "options-" + option,
            String(element.checked)
        );
    };
}

function bindNumber(option, elementID, {
    min = -Infinity,
    max = Infinity
} = {}) {

    const element = document.getElementById(elementID);

    if (!element) {
        console.warn("Missing number input:", elementID);
        return;
    }

    const saved = localStorage.getItem("options-" + option);

    if (saved !== null) {
        const value = Number(saved);

        if (!Number.isNaN(value)) {
            options[option] = value;
        }
    }

    element.value = options[option];

    element.oninput = function () {
        let value = Number(element.value);

        if (Number.isNaN(value)) {
            value = 0;
        }

        value = Math.max(min, Math.min(max, value));

        options[option] = value;

        localStorage.setItem(
            "options-" + option,
            String(value)
        );
    };
}

function bindOptionToggle(option, elementID) {
    const element = document.getElementById(elementID); // checkbox

    element.onchange = function () {
        options[option] = element.checked;
        localStorage.setItem("options-" + option, element.checked);
    }

    element.checked = options[option];
    if (localStorage.getItem("options-" + option) === "true") {
        element.checked = true;
        options[option] = true;
    }
}

bindCheckbox("showDebug", "show-debug");
bindCheckbox("hideGrid", "hide-grid");
bindCheckbox("rigidInterpolation", "rigid-interpolation");
bindCheckbox("mouseMovement", "mouse-movement");
bindCheckbox("hideEntityUI", "hide-entity-ui");
bindCheckbox("disableTiledBackground", "disable-tiled-background");
bindCheckbox("fancyGraphics", "extra-graphics");
bindCheckbox("showHitboxes", "show-hitboxes");
bindCheckbox("showDamageNumbers", "show-damage-numbers");
bindCheckbox("cacheMobAssets", "cache-mob-assets");
bindCheckbox("cachePetalAssets", "cache-petal-assets");

bindCheckbox("disableGradients", "disable-gradients");

bindNumber(
    "minimumGradientRarity",
    "minimum-gradient-rarity",
    {
        min: 0,
        max: 999
    }
);

export async function loadAndRenderChangelogs() {
    const changelogs = [];

    try {
        const data = await (await fetch("./assets/changelog.md")).text();
        changelogs.push(...data.split("\n"));
    } catch (e) {
        return false;
    }

    const latestChangelog = changelogs[0];
    if (localStorage.getItem("latestChangelog") !== latestChangelog) {
        const button = document.querySelector("button#changelogMenu");
        const img = new Image();
        img.src = "./assets/alert.svg";
        img.classList.add("alert");
        button.appendChild(img);

        button.addEventListener("click", () => {
            button.removeChild(img);
            localStorage.setItem("latestChangelog", latestChangelog);
        });
    }

    const container = document.querySelector(".menu#changelogMenu");
    while (changelogs.length) {
        const line = changelogs.shift();
        if (!line.startsWith("#")) {
            console.warn("Invalid first line of block:", line);
            return false;
        }

        const h = document.createElement("span");
        h.textContent = line.slice(2);
        container.appendChild(h);

        const cc = document.createElement("ul");

        while (true) {
            const subLine = changelogs.shift();

            if (!subLine || !subLine.startsWith("-")) {
                container.appendChild(document.createElement("br"));
                break;
            }

            const l = document.createElement("li");
            l.textContent = subLine.slice(2);
            l.style.fontWeight = "normal";
            cc.appendChild(l);
        }

        container.appendChild(cc);
    }

    return true;
}

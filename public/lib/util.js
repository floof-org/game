export const SERVER_URL = process.env.ROUTING_SERVER;
export function lerp(a, b, t) {
    return a + (b - a) * t;
}

export function lerpAngle(a, b, t) {
    const CS = (1 - t) * Math.cos(a) + t * Math.cos(b);
    const SN = (1 - t) * Math.sin(a) + t * Math.sin(b);
    return Math.atan2(SN, CS);
}

export function shakeElement(element) {
    element.classList.add("shake");
    setTimeout(element.classList.remove.bind(element.classList, "shake"), 500);
}

export const colors = {
    "common": "#7EEF6D",
    "uncommon": "#FFE65D",
    "rare": "#455FCF",
    "epic": "#7633CB",
    "legendary": "#C13328",
    "mythic": "#1ED2CB",
    "ultra": "#ff2b75",
    "super": "#2affa3",
    "ancient": "#ff7b29",
    "omega": "#d966e8",
    "???": "#333333",
    "unique": "#FFFFFF",
    "account": "#7EEF6D",
    "absorb": "#895adc",
    "skillTree": "#dc5a5a",
    "inventory": "#5a9edb",
    "settings": "#C8C8C8",
    "crafting": "#DB9D5A",
    "mobGallery": "#DBD64A",
    "team1": "#00B2E1",
    "team2": "#F14E54",
    // RENDER COLORS
    white: "#FFFFFF",
    peach: "#FFF0B7",
    sponge: "#FFD09F",
    cumWhite: "#ffffC9",
    black: "#000000",
    rosePink: "#FC93C5",
    jellyPink: "#e3b8df",
    irisPurple: "#CD75DE",
    pollenGold: "#FEE86B",
    peaGreen: "#8CC05B",
    sandGold: "#DDC758",
    grapePurple: "#C973D8",
    leafGreen: "#3AB54A",
    uraniumLime: "#66BB2A",
    honeyGold: "#F5D230",
    hornet: "#FED263",
    lightningTeal: "#00FFFF",
    rockGray: "#7B727C",
    stingerBlack: "#222222",
    lighterBlack: "#353535",
    cactusGreen: "#39C660",
    cactusLightGreen: "#75D68F",
    bubbleGrey: "#B8B8B8",
    playerYellow: "#FFE763",
    scorpionBrown: "#C69A2D",
    diepBlue: "#00BEFF",
    diepSquare: "#ffe46b",
    diepTriangle: "#fc7676",
    diepPentagon: "#768cfc",
    ladybugRed: "#EB4034",
    evilLadybugRed: "#962921",
    shinyLadybugGold: "#ebeb34",
    hellMobColor: "#AA1C1D",
    beeYellow: "#FFE763",
    pincer: "#2a2a2a",
    antHole: "#A8711E",
    ants: "#555555",
    fireAnt: "#a82a01",
    termite: "#d3a35b",
    wasp: "#c8803c",
    jellyfish: "#EFEFEF",
    spider: "#4f412e",
    darkGreen: "#118240",
    beetlePurple: "#915db0",
    roach: "#9D4F23",
    roachHead: "#6C3419",
    sand: "#E1C85D",
    jelly: "#D5B5D3",
    orange: "#F1BC48",
    starfish: "#c74a48",
    book: "#c28043",
    shrubGreen: "#0b7240",
    crabBodyOrange: "#dc704b",
    crabLimbBrown: "#4d2621",
    jelly: "#D5B5D3",
    stickBrown: "#6A4923",

    defaultGray: "#718083",
    gardenGreen: "#1EA660",
    desertYellow: "#ECDCB8",
    oceanBlue: "#6D96BE",
    antHellBrown: "#8E603F",
    hellRed: "#973332",
    sewersGreen: "#676733",
    darkForestGreen: "#2C5037",
    halloweenOrange: "#CF5704"
};
export function rgbToHex(r, g, b) {
    return (
        "#" +
        [r, g, b]
            .map(v => v.toString(16).padStart(2, "0"))
            .join("")
    );
}
export function hexToRGB(h) {
    h = h.replace("#", "");

    return {
        r: parseInt(h.substring(0, 2), 16),
        g: parseInt(h.substring(2, 4), 16),
        b: parseInt(h.substring(4, 6), 16)
    };
}
export function chatGradient(speed, type, c1 = "#000000", c2 = "#ffffff") {
    const a = performance.now() * speed;
    switch (type) {
        case 0: {
            const t = hexToRGB(c1);
            const e = hexToRGB(c2);

            const mix = (Math.sin(a) + 1) / 2;

            const r = Math.round(t.r + (e.r - t.r) * mix);
            const g = Math.round(t.g + (e.g - t.g) * mix);
            const b = Math.round(t.b + (e.b - t.b) * mix);

            return rgbToHex(r, g, b);
        }
        case 1: {
            const hue = a % 360;
            return `hsl(${hue}, 100%, 60%)`;
        }
        default:
            return "#ffffff";
    }
}

export function formatLargeNumber(number, type = 0) {
    let returnedNumber = number;
    if (type === 1) {
        if (number >= 1e15) {
            returnedNumber = (number / 1e15).toFixed(1) + "q";
        } else if (number >= 1e12) {
            returnedNumber = (number / 1e12).toFixed(2) + "t";
        } else if (number >= 1e9) {
            returnedNumber = (number / 1e9).toFixed(2) + "b";
        } else if (number >= 1e6) {
            returnedNumber = (number / 1e6).toFixed(2) + "m";
        } else if (number >= 1e3) {
            returnedNumber = (number / 1e3).toFixed(1) + "k";
        }
    } else {
        if (number >= 1e15) {
            returnedNumber = (number / 1e15).toFixed(2) + "q";
        } else if (number >= 1e12) {
            returnedNumber = (number / 1e12).toFixed(2) + "t";
        } else if (number >= 1e9) {
            returnedNumber = (number / 1e9).toFixed(2) + "b";
        } else if (number >= 1e6) {
            returnedNumber = (number / 1e6).toFixed(2) + "m";
        } else if (number >= 1e3) {
            returnedNumber = (number / 1e3).toFixed(2) + "k";
        }
    }
    return returnedNumber;
}

const DROP_ALPHA = [5, 20, 200, 3000, 60000, 3000000, 450000000, 120000000000, 120000000000];
const DROP_BOUND_DIST = [1, 0.1410440183523076, 0.0036110612886768, 0.0001752373620861, 0.0000034461657565, 0.0000000103418301, 0.0000000000343583, 0, 0];

export function getDropProbabilities(mobRarity, dropConstant = 25) {
    const n = Math.min(1, Math.max(0, dropConstant / 100));
    const alpha = DROP_ALPHA[Math.min(8, Math.max(0, mobRarity))];
    const maxRarity = Math.max(1, Math.min(8, mobRarity));
    const noDrop = Math.pow(1 - n, alpha);
    const probs = new Array(maxRarity + 1).fill(0);
    let sum = noDrop;
    for (let d = 0; d < maxRarity; d++) {
        const p = Math.exp(alpha * Math.log1p(-n * DROP_BOUND_DIST[d + 1])) - Math.exp(alpha * Math.log1p(-n * DROP_BOUND_DIST[d]));
        probs[d] = Math.max(0, p);
        sum += probs[d];
    }
    probs[maxRarity] = Math.max(0, 1 - sum);
    return { probs, noDrop };
}

export function getDropRarity(mobRarity, dropConstant = 25) {
    const { probs, noDrop } = getDropProbabilities(mobRarity, dropConstant);
    const maxRarity = probs.length - 1;
    const u = Math.random();
    if (u < noDrop) return -1;
    let cum = noDrop;
    for (let d = 0; d < maxRarity; d++) {
        cum += probs[d];
        if (u < cum) return d;
    }
    return maxRarity;
}

export function getWaveMobRarity(wave, scaling, raritiesLength) {
    let progress = (wave % scaling) / scaling
    let baseMobRarity = Math.floor(wave / scaling)
    let mobRarity = baseMobRarity

    if (Math.random() < progress) {
        mobRarity++
    }

    if (Math.random() < .082) {
        mobRarity++
        if (Math.random() < .023) {
            mobRarity++
        }
    }

    if (Math.random() < .091) {
        mobRarity--
    }
    if (Math.random() < .074) {
        mobRarity--
    }
    if (Math.random() < .025) {
        mobRarity--
    }
    
    return Math.min(raritiesLength, Math.max(0, mobRarity));
}

export function testCaseDrops(mobRarity, dropConstant = 0.25, count = 100000) {
    const results = [];

    for (let i = 0; i < count; i++) {
        const rarity = getDropRarity(mobRarity, dropConstant);
        if (rarity < 0) {
            results[-1] = (results[-1] || 0) + 1;
        } else {
            results[rarity] = (results[rarity] || 0) + 1;
        }
    }

    return results.map(c => (c / count * 100).toFixed(2));
}

export function angleDiff(a, b) {
    const diff = a - b;
    return Math.atan2(Math.sin(diff), Math.cos(diff));
}

export function quickDiff(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
}

const FLORR_XP_STEP = [15, 170, 300, 470, 630, 850, 1100, 1400, 1700, 2100, 2600, 3100, 3700, 4400, 5200, 6100, 7200, 8300, 9700, 11000, 13000, 15000, 17000, 20000, 23000, 26000, 30000, 35000, 39000, 45000, 51000, 58000, 66000, 75000, 85000, 97000, 110000, 120000, 140000, 160000, 180000, 200000, 230000, 260000, 290000, 330000, 370000, 420000, 470000, 530000, 590000, 670000, 750000, 840000, 950000, 1100000, 1200000, 1300000, 1500000, 1700000];
for (let i = 0; i < FLORR_XP_STEP.length; i++) FLORR_XP_STEP[i] = Math.round(FLORR_XP_STEP[i] * 2 / 3);
const _xpCum = [0];
for (let i = 0; i < FLORR_XP_STEP.length; i++) _xpCum.push(_xpCum[i] + FLORR_XP_STEP[i]);
export function xpForLevel(level) {
    if (level <= 0) return 0;
    if (level < _xpCum.length) return _xpCum[level];
    let total = _xpCum[_xpCum.length - 1];
    let step = FLORR_XP_STEP[FLORR_XP_STEP.length - 1];
    for (let l = _xpCum.length; l <= level; l++) { step *= 1.115; total += step; }
    return Math.round(total);
}
export function totalSPForLevel(level) {
    return Math.round((level + 10 * Math.floor(level / 10)) * 1.5);
}

export const options = {
    showDebug: false,
    hideGrid: false,
    rigidInterpolation: false,
    mouseMovement: false,
    hideEntityUI: false,
    disableTiledBackground: false,
    fancyGraphics: false,
    showHitboxes: false,
    showDamageNumbers: true,
    cacheMobAssets: false,
    cachePetalAssets: false,

    disableGradients: true,
    minimumGradientRarity: 6
};

export function applyArticle(word, capitalize = false) {
    if (/^[aeiou]/i.test(word)) {
        return (capitalize ? "An" : "an") + " " + word;
    } else {
        return (capitalize ? "A" : "a") + " " + word;
    }
}

export function applyPlural(word, capitalize = false) {
    const rules = {
        y: "ies",
        h: "hes",
        s: "ses",
        x: "xes",
        o: "oes"
    };

    for (const [ending, replacement] of Object.entries(rules)) {
        if (word.endsWith(ending)) {
            word = word.slice(0, -ending.length) + replacement;
            break;
        }
    }

    if (!Object.keys(rules).some(e => word.endsWith(rules[e]))) {
        word += "s";
    }

    if (capitalize) {
        word = word.charAt(0).toUpperCase() + word.slice(1);
    }

    return word;
}

// Between Oct 31st and Nov 7th
export const isHalloween = (() => {
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();

    return month === 10 && day >= 31 || month === 11 && day <= 7;
})();

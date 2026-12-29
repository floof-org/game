import * as util from "./util.js";
import { rainbowColorAt } from "./rainbow.js";

export const canvas = document.querySelector("canvas");
export const ctx = canvas.getContext("2d");

function resize() {
    canvas.width = window.innerWidth * window.devicePixelRatio;
    canvas.height = window.innerHeight * window.devicePixelRatio;

    ctx.lineCap = ctx.lineJoin = "round";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
}

window.addEventListener("resize", resize);
resize();

export function uiScale() {
    if (canvas.height > canvas.width) {
        return canvas.height / 1080;
    }

    return canvas.width / 1920;
}

export function gameScale(fov) {
    const width = canvas.width / fov;
    const height = canvas.height / fov / 1080 * 1920;

    return Math.max(width, height);
}

const colorCache = new Map();
export function mixColors(primary, secondary, amount = .5) {
    const key = `${primary}${secondary}${amount}`;

    if (colorCache.has(key)) {
        return colorCache.get(key);
    }

    const pr = parseInt(primary.slice(1), 16);
    const sc = parseInt(secondary.slice(1), 16);

    const hex = `#${(
        1 << 24 |
        (util.lerp((pr >> 16) & 255, (sc >> 16) & 255, amount) | 0) << 16 |
        (util.lerp((pr >> 8) & 255, (sc >> 8) & 255, amount) | 0) << 8 |
        (util.lerp(pr & 255, sc & 255, amount) | 0)
    ).toString(16).slice(1)}`;

    colorCache.set(key, hex);

    return hex;
}

export function text(text, x, y, size, fill = "#FFFFFF", _ctx = ctx, lineWidth = .2) {
    const font = `bold ${size}px Ubuntu`;
    if (_ctx.font !== font) _ctx.font = font;
    _ctx.fillStyle = fill;
    _ctx.strokeStyle = mixColors(fill, "#000000", .8);
    _ctx.lineWidth = size * lineWidth;
    _ctx.strokeText(text, x, y);
    _ctx.fillText(text, x, y);
    return _ctx.measureText(text).width;
}

export function rainbowText(text, x, y, size, _ctx = ctx, lineWidth = .2) {
    const chars = Array.from(text);
    const visibleCount = chars.filter(char => !/\s/.test(char)).length;
    const font = `bold ${size}px Ubuntu`;

    if (_ctx.font !== font) _ctx.font = font;

    _ctx.textAlign = "left";
    _ctx.lineWidth = size * lineWidth;

    const widths = chars.map(char => _ctx.measureText(char).width);
    let cursor = x - widths.reduce((total, width) => total + width, 0) / 2;
    let visibleIndex = 0;

    for (let i = 0; i < chars.length; i++) {
        const char = chars[i];

        if (!/\s/.test(char)) {
            const fill = rainbowColorAt(visibleIndex, visibleCount);
            _ctx.fillStyle = fill;
            _ctx.strokeStyle = mixColors(fill, "#000000", .8);
            _ctx.strokeText(char, cursor, y);
            _ctx.fillText(char, cursor, y);
            visibleIndex++;
        }

        cursor += widths[i];
    }

    return cursor;
}

export function setStyle(main, lineWidth = .1, strength = .2, _ctx = ctx) {
    _ctx.fillStyle = main;
    _ctx.strokeStyle = mixColors(main, "#000000", strength);
    _ctx.lineWidth = lineWidth;
}

export function roundedRectangle(centerX, centerY, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(centerX - width / 2, centerY - height / 2, width, height, radius);
}

export function setColor(color) {
    ctx.fillStyle = color;
    ctx.strokeStyle = mixColors(color, "#000000", .2);
}

export function drawBar(x1, x2, y, thickness, color = "#555555") {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;

    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.closePath();
    ctx.stroke();
}

const tileImageCache = new Map();

function getTile(name) {
    if (tileImageCache.has(name)) {
        return tileImageCache.get(name);
    }

    const img = new Image();
    img.src = name.startsWith("data:")
        ? name
        : `./assets/${name}`;

    img.onload = () => {
        img.ready = true;
    }

    tileImageCache.set(name, img);

    return img;
}

const tileCacheMap = new Map();

export function drawBackground(camX, camY, scale, doBorder = false, mapWidth, mapHeight, biomeInfo, isRadial = false) {
    ctx.fillStyle = biomeInfo === null ? "rgba(200,119,85,1)" : biomeInfo.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!util.options.disableTiledBackground && biomeInfo !== null && biomeInfo.tile) {
        const tile = getTile(biomeInfo.tile);

        if (tile.ready) {
            const cacheKey = `${biomeInfo.tile}_${scale}`;
            let cache = tileCacheMap.get(cacheKey);

            const tileWidth = tile.width * scale;
            const tileHeight = tile.height * scale;

            if (!cache) {
                const offscreen = document.createElement("canvas");
                offscreen.width = tileWidth * 3;
                offscreen.height = tileHeight * 3;

                const offctx = offscreen.getContext("2d");
                for (let i = -tileWidth; i < offscreen.width + tileWidth; i += tileWidth) {
                    for (let j = -tileHeight; j < offscreen.height + tileHeight; j += tileHeight) {
                        offctx.drawImage(tile, i - 1, j - 1, tileWidth + 2, tileHeight + 2);
                    }
                }

                cache = offscreen;
                tileCacheMap.set(cacheKey, cache);
            }

            const centerX = canvas.width / 2;
            const centerY = canvas.height / 2;

            const startX = (-((camX % tileWidth) + tileWidth * 2)) + centerX % tileWidth;
            const startY = (-((camY % tileHeight) + tileHeight * 2)) + centerY % tileHeight;

            for (let i = startX; i < canvas.width + tileWidth * 3; i += cache.width) {
                for (let j = startY; j < canvas.height + tileHeight * 3; j += cache.height) {
                    ctx.drawImage(cache, i, j);
                }
            }
        }
    }

    if (doBorder) {
        const mWidth = mapWidth * scale;
        const mHeight = mapHeight * scale;
        ctx.fillStyle = "rgba(0, 0, 0, .3)";
        ctx.beginPath();
        ctx.rect(0, 0, canvas.width, canvas.height);
        if (isRadial) {
            ctx.arc(canvas.width * .5 - camX, canvas.height * .5 - camY, mWidth * .5, 0, Math.PI * 2);
        } else {
            ctx.rect(
                canvas.width * .5 - camX - mWidth * .5,
                canvas.height * .5 - camY - mHeight * .5,
                mWidth,
                mHeight
            );
        }
        ctx.fill("evenodd");
    }

    if (!util.options.hideGrid && util.options.disableTiledBackground) {
        const gridSize = 32 * scale;

        ctx.save();
        ctx.beginPath();
        ctx.globalAlpha = .075;
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 1.15 * scale;

        for (let x = (canvas.width * .5 - camX) % gridSize; x <= canvas.width; x += gridSize) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
        }
        for (let y = (canvas.height * .5 - camY) % gridSize; y <= canvas.height; y += gridSize) {
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
        }

        ctx.stroke();
        ctx.closePath();
        ctx.restore();
    }
}

const overlayCacheMap = new Map();

export function drawBackgroundOverlay(camX, camY, scale, biomeInfo) {
    if (!biomeInfo || !biomeInfo.alt) return;

    const tile = getTile(biomeInfo.alt);
    if (!tile.ready) return;

    const key = `${biomeInfo.alt}-${scale}`;
    let cache = overlayCacheMap.get(key);

    if (!cache) {
        const tileWidth = tile.width * scale;
        const tileHeight = tile.height * scale;

        const offscreen = document.createElement("canvas");
        offscreen.width = tileWidth * 3;
        offscreen.height = tileHeight * 3;

        const offctx = offscreen.getContext("2d");
        for (let i = -tileWidth; i < offscreen.width + tileWidth; i += tileWidth) {
            for (let j = -tileHeight; j < offscreen.height + tileHeight; j += tileHeight) {
                offctx.drawImage(tile, i - 1, j - 1, tileWidth + 2, tileHeight + 2);
            }
        }

        cache = offscreen;
        overlayCacheMap.set(key, cache);
    }

    ctx.globalAlpha = 0.2;

    const tileWidth = tile.width * scale;
    const tileHeight = tile.height * scale;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    const startX = (-((camX % tileWidth) + tileWidth * 2)) + centerX % tileWidth;
    const startY = (-((camY % tileHeight) + tileHeight * 2)) + centerY % tileHeight;

    for (let i = startX; i < canvas.width + tileWidth * 3; i += cache.width) {
        for (let j = startY; j < canvas.height + tileHeight * 3; j += cache.height) {
            ctx.drawImage(cache, i, j);
        }
    }

    ctx.globalAlpha = 1;
}

const TAU = Math.PI * 2;
const PI10 = -Math.PI / 10;
const PI10_2 = PI10 + Math.PI / 2;
const diam = .334 - .15;
export function drawNormalEye(x, y, lookAngle, mood, expression, isLeft = true, _ctx = ctx) {
    _ctx.save();
    _ctx.translate(x, y);
    _ctx.beginPath();

    switch (expression) {
        case 1:
            _ctx.ellipse(0, 0, .334, .667, 0, 0, TAU);
            break;
        case 2:
            if (isLeft) {
                _ctx.ellipse(0, 0, .334, .667, 0, PI10, PI10 - (PI10_2) * (mood / 2));
            } else {
                _ctx.ellipse(0, 0, .334, .667, 0, PI10 - (PI10_2) * (mood / 2), Math.PI - PI10);
            }
            break;
        case 3:
            _ctx.ellipse(0, 0, .334, .667, 0, 0, TAU);
            break;
    }

    _ctx.closePath();
    _ctx.fillStyle = util.colors.stingerBlack; // "#04190E"
    _ctx.strokeStyle = util.colors.stingerBlack; // "#04190E"
    _ctx.lineWidth = .1;
    _ctx.stroke();
    _ctx.fill();
    _ctx.clip();

    _ctx.beginPath();
    _ctx.arc(Math.cos(lookAngle) * diam, Math.sin(lookAngle) * diam * 2.15, .3, 0, TAU);
    _ctx.fillStyle = "#FFFFFF";
    _ctx.fill();
    _ctx.closePath();

    _ctx.restore();
}

export function drawDeadEye(x, y, _ctx = ctx) {
    _ctx.save();
    _ctx.translate(x, y);
    _ctx.beginPath();
    _ctx.moveTo(-.4, -.4);
    _ctx.lineTo(.4, .4);
    _ctx.moveTo(.4, -.4);
    _ctx.lineTo(-.4, .4);
    _ctx.strokeStyle = "#000000";
    _ctx.lineWidth = .2;
    _ctx.stroke();
    _ctx.restore();
}

export function drawNormalMouth(mouthDip, _ctx = ctx) {
    _ctx.beginPath();
    _ctx.moveTo(-.67, 1.1);
    _ctx.quadraticCurveTo(0, mouthDip, .67, 1.1);
    _ctx.strokeStyle = util.colors.stingerBlack; // "#04190E"
    _ctx.lineWidth = .2;
    _ctx.lineCap = "round";
    _ctx.stroke();
    _ctx.closePath();
}

export function drawFace(size, lookAngle, mood, mouthDip, expression, dead = false, _ctx = ctx) {
    _ctx.scale(size, size);
    if (dead) {
        drawDeadEye(-.75, -.5, _ctx);
        drawDeadEye(.75, -.5, _ctx);
    } else {
        drawNormalEye(-.75, -.5, lookAngle, mood, expression, true, _ctx);
        drawNormalEye(.75, -.5, lookAngle, mood, expression, false, _ctx);
    }
    drawNormalMouth(mouthDip, _ctx);
    _ctx.scale(1 / size, 1 / size);
}

export function drawWrappedText(text, x, y, size, maxWidth, fill = "#FFFFFF", _ctx = ctx, wrapTo = x) {
    _ctx.font = `bold ${size}px Ubuntu`;

    _ctx.strokeStyle = mixColors(fill, "#000000", .8);
    _ctx.lineWidth = size * .2;
    _ctx.fillStyle = fill;

    const lines = [];

    const lineBreaks = text.split("\n");

    if (maxWidth <= 0 || isNaN(maxWidth)) {
        return 0;
    }

    for (let p = 0; p < lineBreaks.length; p++) {
        const words = lineBreaks[p].split(" ");

        if (words.length === 1) {
            lines.push(words[0]);
        } else {
            let line = "";

            for (let i = 0; i < words.length; i++) {
                // Handle words that are too long to fit in maxWidth by splitting them
                while (_ctx.measureText(words[i]).width > maxWidth) {
                    const oldWord = words[i];
                    const newWords = [];
                    let wordSegment = "";

                    for (let j = 0; j < oldWord.length; j++) {
                        const testSegment = wordSegment + oldWord[j];
                        if (_ctx.measureText(testSegment).width > maxWidth) {
                            if (wordSegment !== "") {
                                newWords.push(wordSegment);
                                wordSegment = "";
                            }
                        }
                        wordSegment += oldWord[j];
                    }
                    newWords.push(wordSegment); // Push last remaining segment

                    if (newWords.length === 1 && newWords[0] === oldWord) {
                        lines.push(oldWord);
                        words.splice(i, 1);
                        i--;
                        break;
                    }

                    // Replace the current word with the new segments
                    words.splice(i, 1, ...newWords);

                    // If the word was split into one piece, stop splitting
                    if (newWords.length === 1) break;
                }

                if (words[i] === undefined) continue;

                const testLine = line + words[i] + " ";
                const testWidth = _ctx.measureText(testLine).width;

                if (testWidth > maxWidth && line) {
                    lines.push(line.trim());
                    line = words[i] + " ";
                } else {
                    line = testLine;
                }
            }

            lines.push(line.trim());
        }

        // spacing
        if (p !== lineBreaks.length - 1) {
            lines.push("");
        }
    }

    // Render each line with wrapping applied
    for (let i = 0; i < lines.length; i++) {
        const lineY = y + size * i;
        const lineX = i > 0 ? wrapTo : x;

        _ctx.strokeText(lines[i], lineX, lineY);
        _ctx.fillText(lines[i], lineX, lineY);
    }

    // Return the height used for text rendering
    return _ctx.measureText("M").width * lines.length;
}
const wallBrown = [
    "#4f5b5e", // default
    "#68472E", // garden
    "#ab9476", // desert
    "#68472E", // ocean
    "#68472E", // ant hell
    "#682A24", // hell
    "#68472E", // sewers
    "#68472E", // dark forest
    "#353535", // halloween
    "#DCE7E9"  // tundra
];
const wallDark = [
    "#414d4f", // default
    "#4F3422", // garden
    "#806e58", // desert
    "#4F3422", // ocean
    "#4F3422", // ant hell
    "#4E1F1B", // hell
    "#4F3422", // sewers
    "#4F3422", // dark forest
    "#252525", // halloween
    "#A9BBC2"  // tundra
];
const terrainShadows = [
    "rgba(0, 0, 0, .3)", // default
    "rgba(0, 0, 0, .3)", // garden
    "rgba(0, 0, 0, .3)", // desert
    "rgba(0, 0, 0, .3)", // ocean
    "rgba(0, 0, 0, .3)", // ant hell
    "rgba(0, 0, 0, .3)", // hell
    "rgba(0, 0, 0, .3)", // sewers
    "rgba(0, 0, 0, .3)", // dark forest
    "rgba(0, 0, 0, .3)", // halloween
    "rgba(105, 125, 132, .25)" // tundra
];

// BlockType 1: Ice lake
const iceTerrain = {
    base: "#B9DDE8",
    crack: "rgba(76, 142, 166, .4)",
    highlight: "rgba(255, 255, 255, .4)",
    shadow: "rgba(188, 225, 245, 0.66)",
    outline: "#78B5CC"
};

// BlockType 2: Default colors, independent of biome (Cave)
const defaultTerrain = {
    wallBrown: wallBrown[0],
    wallDark: wallDark[0],
    shadow: terrainShadows[0]
};

// BlockType 3: Water
const waterTerrain = {
    base: "#579DBB",
    wave: "rgba(37, 105, 137, .35)",
    highlight: "rgba(190, 231, 245, .45)",
    shadow: "rgba(35, 91, 119, .55)",
    outline: "#397F9D"
};

// BlockType 4: Lava
const lavaTerrain = {
    base: "#fd7c51",
    molten: "rgba(255, 109, 41, 0.75)",
    highlight: "rgba(255, 205, 65, .7)",
    shadow: "rgba(211, 94, 65, 0.88)",
    outline: "#e65430"
};

// BlockType 5: Ice Bricks
const iceBricksTerrain = {
    shadow: "rgba(105, 125, 132, .35)",
    outline: "#A9BBC2"
};

const tileSize = 96;

function createTile(baseColor, darkColor) {
    const tile = document.createElement("canvas");
    tile.width = tileSize;
    tile.height = tileSize;

    const tileCtx = tile.getContext("2d");
    tileCtx.imageSmoothingEnabled = true;
    tileCtx.imageSmoothingQuality = "high";

    tileCtx.fillStyle = baseColor;
    tileCtx.fillRect(0, 0, tileSize, tileSize);

    tileCtx.fillStyle = darkColor;

    const poses = [];

    for (let i = 0, n = 5 + Math.random() * 8 | 0; i < n; i++) {
        let z = 0;
        while (++z < 128) {
            const size = 4 + Math.random() * 4;
            const x = size + Math.random() * (tileSize - size * 2);
            const y = size + Math.random() * (tileSize - size * 2);

            if (poses.some(p => Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2) < p.size + size + 4)) {
                continue;
            }

            tileCtx.beginPath();
            tileCtx.arc(x, y, size, 0, Math.PI * 2);
            tileCtx.fill();
            poses.push({ x, y, size });
            break;
        }
    }

    return tile;
}

function createTiles(nX, nY, baseColor, darkColor) {
    const tile = document.createElement("canvas");
    tile.width = tileSize * nX;
    tile.height = tileSize * nY;

    const tileCtx = tile.getContext("2d");
    tileCtx.imageSmoothingEnabled = true;
    tileCtx.imageSmoothingQuality = "high";

    for (let y = 0; y < nY; y++) {
        for (let x = 0; x < nX; x++) {
            tileCtx.drawImage(createTile(baseColor, darkColor), x * tileSize, y * tileSize);
        }
    }

    return tile;
}

function createIceTile() {
    const tile = document.createElement("canvas");
    tile.width = tileSize;
    tile.height = tileSize;

    const ctx = tile.getContext("2d");

    ctx.fillStyle = iceTerrain.base;
    ctx.fillRect(0, 0, tileSize, tileSize);

    // Ice cracks
    ctx.lineWidth = 1;
    ctx.strokeStyle = iceTerrain.crack;

    for (let i = 0; i < 4; i++) {
        let x = Math.random() * tileSize;
        let y = Math.random() * tileSize;

        ctx.beginPath();
        ctx.moveTo(x, y);

        for (let j = 0; j < 3; j++) {
            x += (Math.random() - .5) * 24;
            y += (Math.random() - .5) * 24;
            ctx.lineTo(x, y);
        }

        ctx.stroke();
    }

    // Small ice reflections
    ctx.fillStyle = iceTerrain.highlight;

    for (let i = 0; i < 7; i++) {
        const x = Math.random() * tileSize;
        const y = Math.random() * tileSize;

        ctx.beginPath();
        ctx.ellipse(x, y, 3 + Math.random() * 4, 1, -.3, 0, Math.PI * 2);
        ctx.fill();
    }

    return tile;
}

function createIceTiles(nX, nY) {
    const tile = document.createElement("canvas");
    tile.width = tileSize * nX;
    tile.height = tileSize * nY;

    const ctx = tile.getContext("2d");

    for (let y = 0; y < nY; y++) {
        for (let x = 0; x < nX; x++) {
            ctx.drawImage(createIceTile(), x * tileSize, y * tileSize);
        }
    }

    return tile;
}

function createWaterTile() {
    const tile = document.createElement("canvas");
    tile.width = tileSize;
    tile.height = tileSize;

    const ctx = tile.getContext("2d");

    ctx.fillStyle = waterTerrain.base;
    ctx.fillRect(0, 0, tileSize, tileSize);

    // Subtle water waves
    ctx.lineWidth = 2;
    ctx.strokeStyle = waterTerrain.wave;

    for (let i = 0; i < 5; i++) {
        const x = Math.random() * (tileSize - 35);
        const y = 10 + Math.random() * (tileSize - 20);
        const length = 12 + Math.random() * 28;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
            x + length * .5,
            y - 3 + Math.random() * 6,
            x + length,
            y
        );
        ctx.stroke();
    }

    // Small water reflections
    ctx.lineWidth = 2;
    ctx.strokeStyle = waterTerrain.highlight;

    for (let i = 0; i < 4; i++) {
        const x = Math.random() * (tileSize - 20);
        const y = Math.random() * tileSize;
        const length = 5 + Math.random() * 15;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + length, y);
        ctx.stroke();
    }

    return tile;
}

function createWaterTiles(nX, nY) {
    const tile = document.createElement("canvas");
    tile.width = tileSize * nX;
    tile.height = tileSize * nY;

    const ctx = tile.getContext("2d");

    for (let y = 0; y < nY; y++) {
        for (let x = 0; x < nX; x++) {
            ctx.drawImage(createWaterTile(), x * tileSize, y * tileSize);
        }
    }

    return tile;
}

function createLavaTile() {
    const tile = document.createElement("canvas");
    tile.width = tileSize;
    tile.height = tileSize;

    const ctx = tile.getContext("2d");

    // Dark volcanic crust
    ctx.fillStyle = lavaTerrain.base;
    ctx.fillRect(0, 0, tileSize, tileSize);

    // Irregular molten channels
    const channelCount = 5;

    for (let i = 0; i < channelCount; i++) {
        const margin = tileSize * 0.2;
        const startX = margin + Math.random() * (tileSize - margin * 2);
        const startY = margin + Math.random() * (tileSize - margin * 2);
        const angle = Math.random() * Math.PI * 2;
        const length = tileSize * (0.15 + Math.random() * 0.25);

        const points = [{ x: startX, y: startY }];
        let x = startX;
        let y = startY;
        let direction = angle;

        const segments = 5 + Math.floor(Math.random() * 5);

        for (let j = 0; j < segments; j++) {
            direction += (Math.random() - 0.5) * 1.1;

            x += Math.cos(direction) * (length / segments);
            y += Math.sin(direction) * (length / segments);

            points.push({ x, y });
        }

        // Wide molten channel
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);

        for (let j = 1; j < points.length; j++) {
            ctx.lineTo(points[j].x, points[j].y);
        }

        ctx.strokeStyle = lavaTerrain.molten;
        ctx.lineWidth = 5 + Math.random() * 5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();

        // Bright center of the lava
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);

        for (let j = 1; j < points.length; j++) {
            ctx.lineTo(points[j].x, points[j].y);
        }

        ctx.strokeStyle = lavaTerrain.highlight;
        ctx.lineWidth = 1.5 + Math.random() * 2;
        ctx.stroke();

        // Small branching cracks
        for (let j = 1; j < points.length - 1; j++) {
            if (Math.random() > 0.45) continue;

            const point = points[j];
            const branchAngle = direction + (Math.random() - 0.5) * Math.PI;
            const branchLength = 5 + Math.random() * 12;

            ctx.beginPath();
            ctx.moveTo(point.x, point.y);
            ctx.lineTo(
                point.x + Math.cos(branchAngle) * branchLength,
                point.y + Math.sin(branchAngle) * branchLength
            );

            ctx.strokeStyle = lavaTerrain.molten;
            ctx.lineWidth = 3 + Math.random() * 2;
            ctx.lineCap = "round";
            ctx.stroke();

            ctx.strokeStyle = lavaTerrain.highlight;
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }

    // Subtle glowing spots
    for (let i = 0; i < 12; i++) {
        const x = Math.random() * tileSize;
        const y = Math.random() * tileSize;

        ctx.fillStyle = lavaTerrain.highlight;
        ctx.globalAlpha = 0.3 + Math.random() * 0.4;

        ctx.beginPath();
        ctx.arc(x, y, 1 + Math.random() * 1.5, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;

    return tile;
}

function createLavaTiles(nX, nY) {
    const tile = document.createElement("canvas");
    tile.width = tileSize * nX;
    tile.height = tileSize * nY;

    const ctx = tile.getContext("2d");

    for (let y = 0; y < nY; y++) {
        for (let x = 0; x < nX; x++) {
            ctx.drawImage(createLavaTile(), x * tileSize, y * tileSize);
        }
    }

    return tile;
}

function createIceBrickTile() {
    const tile = document.createElement("canvas");
    tile.width = tileSize;
    tile.height = tileSize;

    const ctx = tile.getContext("2d");

    // Icy mortar background
    ctx.fillStyle = "#A9BBC2";
    ctx.fillRect(0, 0, tileSize, tileSize);

    const brickWidth = 48;
    const brickHeight = 24;
    const gap = 2;

    const brickColors = [
        "#DCE7E9",
        "#D3E0E3",
        "#E5ECEE",
        "#CAD9DE",
        "#D8E4E7"
    ];

    // Staggered brick pattern
    for (let row = 0; row < Math.ceil(tileSize / brickHeight); row++) {
        const offset = row % 2 === 0 ? 0 : brickWidth / 2;
        const y = row * brickHeight;

        for (let col = -1; col < Math.ceil(tileSize / brickWidth) + 1; col++) {
            const x = col * brickWidth - offset;

            const color = brickColors[
                Math.floor(Math.random() * brickColors.length)
            ];

            // Main brick surface
            ctx.fillStyle = color;
            ctx.fillRect(
                x + gap,
                y + gap,
                brickWidth - gap * 2,
                brickHeight - gap * 2
            );

            // Subtle icy highlight along the top
            ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
            ctx.fillRect(
                x + gap,
                y + gap,
                brickWidth - gap * 2,
                2
            );

            // Subtle shadow along the bottom
            ctx.fillStyle = "rgba(105, 125, 132, 0.25)";
            ctx.fillRect(
                x + gap,
                y + brickHeight - gap - 2,
                brickWidth - gap * 2,
                2
            );

            // Small surface cracks
            if (Math.random() < 0.55) {
                const crackX = x + 8 + Math.random() * (brickWidth - 16);
                const crackY = y + 6 + Math.random() * 10;

                ctx.beginPath();
                ctx.moveTo(crackX, crackY);
                ctx.lineTo(crackX - 2, crackY + 3);
                ctx.lineTo(crackX + 1, crackY + 6);

                ctx.strokeStyle = "rgba(105, 125, 132, 0.45)";
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }
    }

    return tile;
}

function createIceBrickTiles(nX, nY) {
    const tile = document.createElement("canvas");
    tile.width = tileSize * nX;
    tile.height = tileSize * nY;

    const ctx = tile.getContext("2d");

    for (let y = 0; y < nY; y++) {
        for (let x = 0; x < nX; x++) {
            ctx.drawImage(
                createIceBrickTile(),
                x * tileSize,
                y * tileSize
            );
        }
    }

    return tile;
}

export function renderTerrain(mapWidth, mapHeight, gridWidth, blocks, biomeInfo) {
    const img = document.createElement("canvas");
    const imgCtx = img.getContext("2d");

    img.width = mapWidth;
    img.height = mapHeight;

    imgCtx.imageSmoothingEnabled = true;
    imgCtx.imageSmoothingQuality = "high";
    imgCtx.lineCap = imgCtx.lineJoin = "round";

    const size = mapWidth / gridWidth / 2;

    const blockGroups = new Map();

    for (const block of blocks) {
        const blockType = block.blockType ?? 0;
        const type = blockType >= 1 && blockType <= 5 ? blockType : 0;

        if (!blockGroups.has(type)) {
            blockGroups.set(type, []);
        }

        blockGroups.get(type).push(block);
    }

    for (const [blockType, group] of blockGroups) {
        const path = new Path2D();

        for (const block of group) {
            const x = 2 * (block.x + .5) * size;
            const y = 2 * (block.y + .5) * size;
            const points = block.terrain;

            if (!points?.length) continue;

            path.moveTo(x + points[0].x * size, y + points[0].y * size);

            for (let i = 1; i < points.length; i++) {
                path.lineTo(x + points[i].x * size, y + points[i].y * size);
            }

            path.closePath();
        }

        let palette;
        let pattern;

        if (blockType === 1) {
            palette = {
                wallDark: iceTerrain.outline,
                shadow: iceTerrain.shadow
            };

            pattern = imgCtx.createPattern(createIceTiles(4, 4), "repeat");
        } else if (blockType === 5) {
            palette = {
                wallDark: iceBricksTerrain.outline,
                shadow: iceBricksTerrain.shadow
            };

            pattern = imgCtx.createPattern(createIceBrickTiles(4, 4), "repeat");
        } else if (blockType === 3) {
            palette = {
                wallDark: waterTerrain.outline,
                shadow: waterTerrain.shadow
            };

            pattern = imgCtx.createPattern(createWaterTiles(4, 4), "repeat");
        } else if (blockType === 4) {
            palette = {
                wallDark: lavaTerrain.outline,
                shadow: lavaTerrain.shadow
            };

            pattern = imgCtx.createPattern(createLavaTiles(4, 4), "repeat");
        } else {
            palette = blockType === 2
                ? defaultTerrain
                : {
                    wallBrown: wallBrown[biomeInfo],
                    wallDark: wallDark[biomeInfo],
                    shadow: terrainShadows[biomeInfo]
                };

            pattern = imgCtx.createPattern(
                createTiles(4, 4, palette.wallBrown, palette.wallDark),
                "repeat"
            );
        }

        if (blockType === 5) {
            imgCtx.save();
            imgCtx.globalAlpha = 0.8;
        }

        // Shadow
        imgCtx.strokeStyle = palette.shadow;
        imgCtx.lineWidth = size * .2;
        imgCtx.stroke(path);

        // Outline and fill
        imgCtx.fillStyle = pattern;
        imgCtx.strokeStyle = palette.wallDark;
        imgCtx.lineWidth = size * .1;

        imgCtx.stroke(path);
        imgCtx.fill(path);

        if (blockType === 5) {
            imgCtx.restore();
        }
    }

    return img;
}

export function renderTerrainForMap(
    gridWidth,
    blocks,
    tiers,
    terrainScores,
    showTerrainScores = false,
    maxRarity = null,
) {
    maxRarity ??= (tiers?.length ?? 1) - 1;
    maxRarity = Math.max(0, Math.min((tiers?.length ?? 1) - 1, maxRarity));
    
    const img = document.createElement("canvas");
    const imgCtx = img.getContext("2d");

    img.width = 512;
    img.height = 512;

    imgCtx.imageSmoothingEnabled = true;
    imgCtx.imageSmoothingQuality = "high";
    imgCtx.lineCap = imgCtx.lineJoin = "round";

    const size = 512 / gridWidth / 2;

    imgCtx.fillStyle = "#FFFFFF";
    imgCtx.fillRect(0, 0, 512, 512);

    const blockColors = {
        0: "#000000",
        1: "#55DDEB", // Ice lakes
        2: "#000000", // Default terrain
        3: "#2589D8", // Water
        4: "#F28C28", // Lava
        5: "rgba(125, 135, 140, 0.90)" // Ice bricks
    };

    for (const block of (blocks ?? [])) {
        const x = 2 * (block.x + 0.5) * size;
        const y = 2 * (block.y + 0.5) * size;

        const blockType = block.blockType ?? 0;

        imgCtx.fillStyle = blockColors[blockType] ?? "#000000";

        imgCtx.fillRect(
            x - size,
            y - size,
            size * 2,
            size * 2,
        );
    }

    if (
        !showTerrainScores ||
        !terrainScores ||
        !tiers?.length
    ) {
        return img;
    }

    const groups = new Map();

    for (const [key, score] of terrainScores.entries()) {
        if (score <= 0) continue;

        const [xCell, yCell] = key.split(",").map(Number);

        const rarity = Math.max(
            0,
            Math.min(
                maxRarity,
                Math.round(score * maxRarity),
            ),
        );

        const group = groups.get(rarity);

        if (group) {
            group.push([xCell, yCell]);
        } else {
            groups.set(rarity, [[xCell, yCell]]);
        }
    }

    for (const [rarity, cells] of groups) {
        imgCtx.fillStyle =
            tiers[rarity]?.color ?? "#000000";

        imgCtx.beginPath();

        for (const [xCell, yCell] of cells) {
            const x = 2 * (xCell + 0.5) * size;
            const y = 2 * (yCell + 0.5) * size;

            imgCtx.rect(
                x - size,
                y - size,
                size * 2,
                size * 2,
            );
        }

        imgCtx.fill();
    }

    return img;
}

// export function spookyOverlay(camX, camY, scale, mapWidth, mapHeight, terrainWidth) {

// }

export class SpookyOverlay {
    constructor(blocks, gridWidth, gridHeight) {
        this.grid = new Array(gridWidth).fill(0).map(() => new Array(gridHeight).fill(0));

        for (let i = 0; i < blocks.length; i++) {
            const b = blocks[i];

            this.grid[b.x][b.y] = 1;
        }

        this.lifetimes = [];

        this.canvas = new OffscreenCanvas(canvas.width, canvas.height);
        this.ctx = this.canvas.getContext("2d");
        this.ctx.imageSmoothingEnabled = true;

        window.addEventListener("resize", () => {
            this.canvas.width = window.innerWidth * window.devicePixelRatio;
            this.canvas.height = window.innerHeight * window.devicePixelRatio;
        });

        this.cellsNeeded = [];
        this.lastX = 0;
        this.lastY = 0;
    }

    update() {
        for (let i = 0; i < this.cellsNeeded.length; i++) {
            if (this.cellsNeeded[i].active) {
                this.cellsNeeded[i].life = Math.min(120, this.cellsNeeded[i].life + 1);
            } else {
                this.cellsNeeded[i].life--;

                if (this.cellsNeeded[i].life <= 0) {
                    this.cellsNeeded.splice(i, 1);
                    i--;
                }
            }
        }
    }

    figureOutnextOnes(maxDepth) {
        const newCells = new Set();

        const neighbors = (x, y, d = 0) => {
            if (d > maxDepth) {
                return;
            }

            newCells.add(`${x},${y}`);

            if (this.grid[x][y] === 0) {
                if (x > 0) {
                    neighbors(x - 1, y, d + 1);
                }

                if (y > 0) {
                    neighbors(x, y - 1, d + 1);
                }

                if (x < this.grid.length - 1) {
                    neighbors(x + 1, y, d + 1);
                }

                if (y < this.grid[0].length - 1) {
                    neighbors(x, y + 1, d + 1);
                }
            }
        }

        neighbors(this.lastX, this.lastY);

        for (const cell of newCells) {
            const [x, y] = cell.split(",").map(Number);

            let i = this.cellsNeeded.findIndex(c => c.x === x && c.y === y);

            if (i === -1) {
                this.cellsNeeded.push({ x, y, life: 0, active: true });
                continue;
            }

            this.cellsNeeded[i].active = true;
        }

        for (let i = 0; i < this.cellsNeeded.length; i++) {
            const cell = this.cellsNeeded[i];

            if (!newCells.has(`${cell.x},${cell.y}`)) {
                cell.active = false;
            }
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    render(ctx, cameraX, cameraY, lightBoost = 0, mapWidth, mapHeight, scale, hw, hh) {
        const blockX = (cameraX + mapWidth / 2) / mapWidth * this.grid.length | 0;
        const blockY = (cameraY + mapHeight / 2) / mapHeight * this.grid.length | 0;

        if (this.lastX !== blockX || this.lastY !== blockY) {
            this.lastX = blockX;
            this.lastY = blockY;

            this.figureOutnextOnes(2 + lightBoost);
        }

        this.update();

        // Save the context state
        this.ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.ctx.save();

        // Fill the entire canvas with black
        this.ctx.fillStyle = "#000000";
        this.ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Cut out the path area (making it transparent)
        this.ctx.globalCompositeOperation = "destination-out";
        this.ctx.beginPath();
        for (let i = 0; i < this.cellsNeeded.length; i++) {
            const x = this.cellsNeeded[i].x;
            const y = this.cellsNeeded[i].y;

            let dx = x / this.grid.length * mapWidth - cameraX + hw - mapHeight / 2,
                dy = y / this.grid.length * mapHeight - cameraY + hh - mapHeight / 2;

            this.ctx.fillRect(dx - 1, dy - 1, 1 + mapWidth / this.grid.length, 1 + mapHeight / this.grid.length);
        }

        this.ctx.fill();
        this.ctx.restore();

        // Freaky
        this.ctx.save();
        this.ctx.fillStyle = "#000000";

        for (let i = 0; i < this.cellsNeeded.length; i++) {
            if (this.cellsNeeded[i].life <= 120) {
                this.ctx.globalAlpha = 1 - this.cellsNeeded[i].life / 120;

                const x = this.cellsNeeded[i].x;
                const y = this.cellsNeeded[i].y;

                let dx = x / this.grid.length * mapWidth - cameraX + hw - mapHeight / 2,
                    dy = y / this.grid.length * mapHeight - cameraY + hh - mapHeight / 2;

                this.ctx.fillRect(dx - 1, dy - 1, 1 + mapWidth / this.grid.length, 1 + mapHeight / this.grid.length);
            }
        }

        // Restore the context state
        this.ctx.restore();

        // Draw the overlay on the main canvas
        ctx.drawImage(this.canvas, 0, 0);
    }
}

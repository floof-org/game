import { ctx, drawBar, drawFace, setStyle, text } from "./canvas.js";
import { colors } from "./util.js";
import { tiers } from "./protocol.js";

let squad = { inSquad: false };

const smoothHealth = new Map();

const MATE_DOT = "hsl(120, 50%, 80%)";

export function updateSquad(data) {
    squad = data && data.inSquad ? data : { inSquad: false };

    if (!squad.inSquad) {
        smoothHealth.clear();
    }
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function getMe() {
    return squad.members?.find(member => member.id === squad.you) ?? null;
}

export function copySquadCode() {
    if (squad.inSquad && squad.code) {
        navigator.clipboard?.writeText(squad.code).catch(() => { });
    }
}

export function drawSquadProfiles() {
    if (!squad.inSquad) {
        return;
    }

    const me = getMe();
    const mates = squad.members.filter(member => member.id !== squad.you);

    if (mates.length === 0) {
        return;
    }

    const S = 0.7;
    const startY = 265;
    const rowHeight = 62;

    const oldAlign = ctx.textAlign;
    const oldBaseline = ctx.textBaseline;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    mates.forEach((mate, i) => {
        const y = startY + i * rowHeight;

        const hp = lerp(smoothHealth.get(mate.id) ?? mate.hp, mate.hp, 0.25);
        smoothHealth.set(mate.id, hp);

        drawBar(50, 50 + 225 * S, y, 37.5 * S, colors["???"]);

        ctx.save();
        ctx.translate(50, y);

        ctx.beginPath();
        ctx.arc(0, 0, 35 * S, 0, Math.PI * 2);
        setStyle(colors.playerYellow, 4 * S, 0.2, ctx);
        ctx.fill();
        ctx.stroke();

        if (mate.alive) {
            drawFace(13 * S, 0, 1, 0.6, 1);
            drawBar(70 * S, 70 * S + 155 * S * hp, 0, 25 * S, colors.common);

            if (mate.shield > 0) {
                drawBar(70 * S, 70 * S + 155 * S * mate.shield, 0, 22.5 * S, colors.white);
            }
        } else {
            drawFace(13 * S, 0, 1, 0.6, 1, true);
        }

        if (mate.alive && me?.alive && me.x !== null && mate.x !== null) {
            ctx.save();
            ctx.rotate(Math.atan2(mate.y - me.y, mate.x - me.x));
            ctx.translate(35 * S + 8, 0);
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.lineTo(0, 6);
            ctx.lineTo(6, 0);
            ctx.closePath();
            ctx.lineWidth = 2;
            ctx.lineCap = ctx.lineJoin = "round";
            ctx.strokeStyle = "#000000";
            ctx.stroke();
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.restore();
        }

        ctx.restore();

        const nameX = 50 + 70 * S + (155 * S) / 2;
        text((mate.id === squad.leader ? "\u2605 " : "") + mate.name, nameX, y, 20 * S);

        drawBar(50 + 70 * S, 50 + 225 * S, y + 35 * S, 22.5 * S, colors["???"]);
        text("Lvl " + mate.level, nameX, y + 35 * S, 12 * S, tiers[mate.rarity]?.color ?? "#FFFFFF");
    });

    ctx.textAlign = oldAlign;
    ctx.textBaseline = oldBaseline;
}

export function drawSquadMinimapDots(mapX, mapY, mapWidth, mapHeight, radius, roomWidth, roomHeight) {
    if (!squad.inSquad) {
        return;
    }

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    for (const mate of squad.members) {
        if (mate.id === squad.you || !mate.alive || mate.x === null) {
            continue;
        }

        const px = (mate.x / roomWidth) * mapWidth + mapX + mapWidth / 2;
        const py = (mate.y / roomHeight) * mapHeight + mapY + mapHeight / 2;

        setStyle(MATE_DOT, 1.5, 0.8, ctx);
        ctx.beginPath();
        ctx.arc(px, py, radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        text(mate.name, px, py - radius - 2, 10);
    }

    ctx.restore();
}

const COMMANDS = [
    { name: "squad_code", usage: "", description: "Displays and copies your current squad code.", example: "/squad_code" },
    { name: "squad", usage: "[msg]", description: "Sends a chat message to squad only.", example: "/squad hello team" },
    { name: "new_squad", usage: "", description: "Creates a new squad.", example: "/new_squad" },
    { name: "leave_squad", usage: "", description: "Leave your current squad.", example: "/leave_squad" },
    { name: "join_squad", usage: "[code]", description: "Join a squad using a code.", example: "/join_squad ABCD" },
    { name: "find_public_squad", usage: "", description: "Finds a public squad", example: "/find_public_squad" },
    { name: "set_squad_public", usage: "", description: "Makes your squad public.", example: "/set_squad_public" },
    { name: "set_squad_private", usage: "", description: "Makes your squad private.", example: "/set_squad_private" },
    { name: "kick_squad", usage: "[username]", description: "Kicks a squad member.", example: "/kick_squad Bob" },
    { name: "trade", usage: "[username]", description: "Trade petals with another player.", example: "/trade Bob" }
];

const COMMAND_COLORS = ["#ff7a7a", "#ffb35c", "#ffe066", "#8ce99a", "#66d9e8", "#74a7ff", "#d0a2ff", "#ff9ed2", "#c0eb75", "#ffa94d"];

export function setupChatCommands(chat, chatInput, commandList) {
    const commandRows = new Map();

    const title = document.createElement("div");
    title.textContent = "Commands:";

    const subtitle = document.createElement("div");
    subtitle.className = "chat-commands-sub";
    subtitle.textContent = "Hover over commands to see examples & click on them to load an example.";

    commandList.append(title, subtitle);

    const typedCommand = () => chatInput.value.split(" ")[0].slice(1).toLowerCase().replaceAll("-", "_");

    const refreshCommands = () => {
        const open = document.activeElement === chatInput && chatInput.value.startsWith("/");

        chat.classList.toggle("show-commands", open);

        if (open) {
            const typed = typedCommand();
            commandRows.forEach((row, name) => row.style.display = name.startsWith(typed) ? "" : "none");
        }
    };

    COMMANDS.forEach((command, index) => {
        const row = document.createElement("div");
        row.className = "chat-command";
        row.title = "Example:\n" + command.example;

        const name = document.createElement("span");
        name.style.color = COMMAND_COLORS[index % COMMAND_COLORS.length];
        name.textContent = "/" + command.name + (command.usage ? " " + command.usage : "") + ":";

        const description = document.createElement("span");
        description.textContent = " " + command.description;

        row.append(name, description);

        row.addEventListener("click", () => {
            chatInput.value = "/" + command.name;
            chatInput.focus();
            refreshCommands();
        });

        commandList.appendChild(row);
        commandRows.set(command.name, row);
    });

    chatInput.addEventListener("input", refreshCommands);
    chatInput.addEventListener("keyup", refreshCommands);
    chatInput.addEventListener("focus", refreshCommands);
    chatInput.addEventListener("blur", () => setTimeout(refreshCommands, 100));

    chatInput.addEventListener("keydown", e => {
        if (e.key !== "Tab" || !chatInput.value.trim().startsWith("/")) {
            return;
        }

        const typed = typedCommand();
        const match = COMMANDS.some(command => command.name === typed) ? null : COMMANDS.find(command => command.name.startsWith(typed));

        if (match) {
            chatInput.value = "/" + match.name;
            refreshCommands();
        }
    });
}
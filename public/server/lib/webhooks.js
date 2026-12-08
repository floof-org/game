// Discord world-event webhooks, same embeds as the previous game.
// Set DISCORD_WEBHOOK_URL in the lobby .env, plus the ping role IDs:
// DISCORD_RARE_MOB_SPAWN_ROLE_ID, DISCORD_RARE_DROP_ROLE_ID and
// DISCORD_RARE_CRAFT_ROLE_ID (Discord only pings by role ID, not name).
// Petal/mob thumbnails are
// attached when a matching PNG exists in public/petal-images or
// public/mob-images (override with PETAL_IMAGE_DIR / MOB_IMAGE_DIR);
// otherwise the embed is sent on its own.

// Drop rarity/amount thresholds that trigger a pickup announcement.
// Moved here from Entity.js so Client.js can gate pickups on the same
// variable instead of a second copy drifting apart.
export const DROP_ANNOUNCE_REQ = [
    { rarity: 13, minAmount: 5000000 },
    { rarity: 14, minAmount: 575000 },
    { rarity: 15, minAmount: 24 },
    { rarity: 16, minAmount: 1 }
];

export function shouldAnnounceDrop(rarity, amount) {
    return DROP_ANNOUNCE_REQ.some(req => rarity >= req.rarity && amount >= req.minAmount);
}

function env(name) {
    if (typeof Bun !== "undefined" && Bun.env?.[name]) return Bun.env[name];
    return typeof process !== "undefined" ? process.env?.[name] : undefined;
}

function slug(name) {
    return String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function escapeMarkdown(text) {
    return String(text).replace(/([\\*_~`|>])/g, "\\$1");
}

function colorInt(color) {
    const parsed = parseInt(String(color ?? "").replace("#", ""), 16);
    return Number.isFinite(parsed) ? parsed : 0xffffff;
}

function rolePing(envName) {
    const raw = env(envName);
    if (!raw) return null;
    const id = String(raw).match(/\d{17,20}/)?.[0];
    return id ? { content: `<@&${id}>`, allowed_mentions: { roles: [id] } } : null;
}

async function sendEmbed(embed, imageDir, imageName, pingEnvName) {
    const url = env("DISCORD_WEBHOOK_URL");
    if (!url) return;

    try {
        let file = null;
        let fileName = null;

        if (typeof Bun !== "undefined" && imageDir && imageName) {
            fileName = `${slug(imageName)}.png`;
            const candidate = Bun.file(`${imageDir}/${fileName}`);
            if (await candidate.exists()) {
                file = candidate;
                embed.thumbnail = { url: `attachment://${fileName}` };
            } else {
                fileName = null;
            }
        }

        const payload = { embeds: [embed], ...rolePing(pingEnvName) };
        let response;

        if (file) {
            const form = new FormData();
            form.append("payload_json", JSON.stringify(payload));
            form.append("files[0]", file, fileName);
            response = await fetch(url, { method: "POST", body: form });
        } else {
            response = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
        }

        if (!response.ok) {
            console.warn(`[webhook] Discord returned ${response.status}`);
        }
    } catch (err) {
        console.warn("[webhook] Failed to send:", err?.message ?? err);
    }
}

function petalEmbed(title, description, rarityName, rarityColor, username) {
    return {
        title,
        description,
        color: colorInt(rarityColor),
        fields: [
            { name: "Rarity", value: String(rarityName), inline: true },
            { name: "Player", value: escapeMarkdown(username), inline: true }
        ],
        footer: { text: "floof • World events" },
        timestamp: new Date().toISOString()
    };
}

/** Mob spawn at/above state.announceRarity, or any boss spawn. */
export function broadcastMobSpawn(mobName, rarityName, rarityColor, isBoss) {
    const embed = {
        title: isBoss ? "Boss spawned" : "Rare mob spawned",
        description: `A **${escapeMarkdown(rarityName)}${isBoss ? " Boss" : ""} ${escapeMarkdown(mobName)}** has spawned!`,
        color: colorInt(rarityColor),
        fields: [
            { name: "Rarity", value: String(rarityName), inline: true },
            { name: "Mob", value: escapeMarkdown(mobName), inline: true }
        ],
        footer: { text: "floof • World events" },
        timestamp: new Date().toISOString()
    };

    sendEmbed(embed, env("MOB_IMAGE_DIR") ?? "public/mob-images", mobName, "DISCORD_RARE_MOB_SPAWN_ROLE_ID");
}

/** Petal pickup, gated by DROP_ANNOUNCE_REQ. Amount is what was picked up. */
export function broadcastPetalPickup(username, petalName, rarity, rarityName, rarityColor, amount) {
    if (username === "exists2402") return;
    if (!shouldAnnounceDrop(rarity, amount)) return;

    const embed = petalEmbed(
        "Rare petal picked up",
        `**${escapeMarkdown(username)}** picked up **x${amount} ${escapeMarkdown(rarityName)} ${escapeMarkdown(petalName)}**.`,
        rarityName,
        rarityColor,
        username
    );

    sendEmbed(embed, env("PETAL_IMAGE_DIR") ?? "public/petal-images", petalName, "DISCORD_RARE_DROP_ROLE_ID");
}

/** Craft success/failure. Callers gate on CRAFT_ANNOUNCE_RARITY / CRAFT_FAIL_ANNOUNCE_RARITY. */
export function broadcastCraft(username, petalName, rarityName, rarityColor, crafted) {
    if (username === "exists2402") return;

    const embed = crafted > 0
        ? petalEmbed(
            "Rare petal crafted",
            `**${escapeMarkdown(username)}** crafted **x${crafted} ${escapeMarkdown(rarityName)} ${escapeMarkdown(petalName)}**.`,
            rarityName,
            rarityColor,
            username
        )
        : petalEmbed(
            "Rare petal craft failed",
            `**${escapeMarkdown(username)}** failed to craft **${escapeMarkdown(rarityName)} ${escapeMarkdown(petalName)}**.`,
            rarityName,
            rarityColor,
            username
        );

    sendEmbed(embed, env("PETAL_IMAGE_DIR") ?? "public/petal-images", petalName, "DISCORD_RARE_CRAFT_ROLE_ID");
}

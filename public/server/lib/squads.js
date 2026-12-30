import state from "./state.js";
import { CLIENT_BOUND } from "../../lib/protocol.js";

export const SQUADS = globalThis.SQUADS ||= new Map();

/** how far from the owner's level a member may be and stay in the squad */
export const SQUAD_LEVEL_RANGE = 20;

/** normal squad cap, owners are exempt and can exceed it */
export const SQUAD_MAX_MEMBERS = 10;

export const getUserId = client => client?.userId;

export const getPlayerLevel = client => client?.level ?? 0;

export function clientByUserId(userId) {
    if (!userId) return null;

    for (const client of state.clients.values()) {
        if (client.userId === userId) return client;
    }

    return null;
}

export function sendNoSquad(client) {
    client.talk(CLIENT_BOUND.SQUAD, { inSquad: false });
}

export function sendSquadUpdate(squad) {
    if (!squad) return;

    const members = [...squad.members]
        .map(clientByUserId)
        .filter(Boolean);

    for (const viewer of members) {
        viewer.talk(CLIENT_BOUND.SQUAD, {
            inSquad: true,
            code: squad.name,
            isPublic: squad.isPublic,
            max: SQUAD_MAX_MEMBERS,
            you: viewer.id,
            leader: clientByUserId(squad.ownerId)?.id ?? null,

            members: members.map(member => {
                const body = member.body;

                return {
                    id: member.id,
                    name: member.username,
                    level: member.level,
                    rarity: member.highestRarity,
                    alive: !!body,
                    x: body ? body.x : null,
                    y: body ? body.y : null,
                    hp: body ? body.health.ratio : 0,
                    shield: body ? body.health.shieldRatio : 0
                };
            })
        });
    }
}

export function inSquad(client) {
    const uid = getUserId(client);
    if (!uid) return null;

    for (const squad of SQUADS.values()) {
        if (squad.members.has(uid)) return squad;
    }

    return null;
}

export function getSquadKey(client) {
    const squad = inSquad(client);
    return squad ? "squad:" + squad.name : "solo:" + client.id;
}

export function squadBroadcast(squad, msg, color = "#55ccff") {
    for (const memberId of squad.members) {
        const online = clientByUserId(memberId);
        if (online) online.systemMessage(msg, color);
    }
}

export function validateSquadMembers(squad) {
    let changed = false;

    for (const memberId of squad.members) {
        const client = clientByUserId(memberId);

        if (!client) continue;

        const level = getPlayerLevel(client);

        if (!squad.isPublic && level < squad.levelRequirement) {
            squad.members.delete(memberId);

            sendNoSquad(client);

            squadBroadcast(
                squad,
                `${client.username} left squad. Not enough lvl.`,
                "#ffaa00"
            );

            changed = true;
        }
    }

    if (changed) {
        sendSquadUpdate(squad);
    }
}

export function handleSquadLeave(player, reason = "Owner disconnected.") {
    const squad = inSquad(player);
    if (!squad) return;

    const uid = getUserId(player);
    if (!uid) return;

    if (uid === squad.ownerId) {
        squadBroadcast(squad, `Squad disbanded. ${reason}`, "#ff5555");

        for (const memberId of squad.members) {
            const online = clientByUserId(memberId);
            if (online) sendNoSquad(online);
        }

        SQUADS.delete(squad.name);
    } else {
        squad.members.delete(uid);
        sendNoSquad(player);

        squadBroadcast(squad, `${player.username} left squad.`, "#ffaa00");
        sendSquadUpdate(squad);
    }
}

setInterval(() => {
    for (const squad of SQUADS.values()) {
        sendSquadUpdate(squad);
    }
}, 200);

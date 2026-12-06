/*import state from "./state.js";
import { CLIENT_BOUND } from "../../lib/protocol.js";

export const SQUAD_CONFIG = {
    MAX_MEMBERS: 4,
    MAX_LEVEL_DIFFERENCE: 20,
    LOOT_PERCENT_PER_MEMBER: 0.05,
    MAX_LOOT_ENTRIES: 3,
    REQUIRE_CONTRIBUTION: false,
    COLOR: "#5a9fdb",
    CODE_LENGTH: 4,
    COMMAND_COOLDOWN_MS: 250
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ERROR_COLOR = "#ff5555";
const INFO_COLOR = "#ffaa00";

const COMMANDS = [
    "squad_code",
    "squad",
    "new_squad",
    "leave_squad",
    "join_squad",
    "find_public_squad",
    "set_squad_public",
    "set_squad_private",
    "kick_squad"
];

export default class Squad {
    static idAccumulator = 1;

    static squads = new Map();

    static generateCode() {
        for (let attempt = 0; attempt < 100; attempt++) {
            let code = "";

            for (let i = 0; i < SQUAD_CONFIG.CODE_LENGTH; i++) {
                code += CODE_ALPHABET[Math.random() * CODE_ALPHABET.length | 0];
            }

            if (!Squad.squads.has(code)) {
                return code;
            }
        }

        return Math.random().toString(36).slice(2, 8).toUpperCase();
    }

    constructor(leader) {
        this.id = Squad.idAccumulator++;
        this.code = Squad.generateCode();
        this.isPublic = false;

        this.members = [];
        this.leader = leader;

        this.banned = new Set();

        Squad.squads.set(this.code, this);
        this.add(leader);
    }

    get isFull() {
        return this.members.length >= SQUAD_CONFIG.MAX_MEMBERS;
    }

    get averageLevel() {
        return this.members.reduce((acc, member) => acc + member.level, 0) / Math.max(1, this.members.length);
    }

    isLevelInRange(client) {
        return Math.abs(client.level - this.averageLevel) <= SQUAD_CONFIG.MAX_LEVEL_DIFFERENCE;
    }

    add(client) {
        this.members.push(client);
        client.squad = this;
        Squad.applyTeam(client);
    }

    remove(client) {
        this.members = this.members.filter(m => m !== client);
        client.squad = null;
        Squad.applyTeam(client);

        if (this.members.length === 0) {
            Squad.squads.delete(this.code);
            return;
        }

        if (this.leader === client) {
            this.leader = this.members[0];
        }
    }

    broadcast(message, color = SQUAD_CONFIG.COLOR, except = null) {
        for (const member of this.members) {
            if (member !== except) {
                member.systemMessage(message, color);
            }
        }
    }

    sendUpdate() {
        for (const member of this.members) {
            member.talk(CLIENT_BOUND.SQUAD, this.serialize(member));
        }
    }

    serialize(viewer) {
        return {
            inSquad: true,
            code: this.code,
            isPublic: this.isPublic,
            max: SQUAD_CONFIG.MAX_MEMBERS,
            you: viewer.id,
            leader: this.leader.id,
            members: this.members.map(m => {
                const body = m.body;

                return {
                    id: m.id,
                    name: m.username,
                    level: m.level,
                    rarity: m.highestRarity,
                    alive: !!body,
                    x: body ? body.x : null,
                    y: body ? body.y : null,
                    hp: body ? body.health.ratio : 0,
                    shield: body ? body.health.shieldRatio : 0
                };
            })
        };
    }

    static applyTeam(client) {
        const body = client.body;

        if (!body || state.isTDM) {
            return;
        }

        body.team = client.squad ? 1_000_000_000 + client.squad.id : body.id;
    }

    static sendNoSquad(client) {
        client.talk(CLIENT_BOUND.SQUAD, { inSquad: false });
    }

    static create(client) {
        if (client.squad) {
            return client.systemMessage("You are already in a squad.", ERROR_COLOR);
        }

        const squad = new Squad(client);
        client.systemMessage(`You've joined a squad! (Code: ${squad.code})`, SQUAD_CONFIG.COLOR);
        squad.sendUpdate();
    }

    static join(client, rawCode) {
        const code = (rawCode ?? "").trim().toUpperCase();

        if (!code) {
            return client.systemMessage("Usage: /join_squad [code]", INFO_COLOR);
        }

        if (client.squad) {
            return client.systemMessage(client.squad.code === code ? "You are already in that squad." : "You are already in a squad.", ERROR_COLOR);
        }

        const squad = Squad.squads.get(code);

        if (!squad) {
            return client.systemMessage("Squad not found.", ERROR_COLOR);
        }

        if (squad.banned.has(client.id)) {
            return client.systemMessage("Banned from that squad.", ERROR_COLOR);
        }

        if (squad.isFull) {
            return client.systemMessage("Squad is full.", ERROR_COLOR);
        }

        if (!squad.isLevelInRange(client)) {
            return client.systemMessage("Your level is out of range to join that squad.", ERROR_COLOR);
        }

        Squad.#enter(client, squad);
    }

    static findPublic(client) {
        if (client.squad) {
            return client.systemMessage("You are already in a squad.", ERROR_COLOR);
        }

        client.systemMessage("Finding public squad...", INFO_COLOR);

        const open = [...Squad.squads.values()].filter(s => s.isPublic && !s.isFull && !s.banned.has(client.id) && s.isLevelInRange(client));

        if (open.length === 0) {
            return client.systemMessage("No joinable public squad found for your level.", ERROR_COLOR);
        }

        open.sort((a, b) => b.members.length - a.members.length);
        Squad.#enter(client, open[0]);
    }

    static #enter(client, squad) {
        squad.add(client);
        squad.broadcast(`${client.username} has joined the squad. (${squad.members.length}/${SQUAD_CONFIG.MAX_MEMBERS})`, SQUAD_CONFIG.COLOR, client);
        client.systemMessage(`You've joined a squad! (Code: ${squad.code})`, SQUAD_CONFIG.COLOR);
        squad.sendUpdate();
    }

    static leave(client, silent = false) {
        const squad = client.squad;

        if (!squad) {
            if (!silent) {
                client.systemMessage("You are not in any squad.", ERROR_COLOR);
            }

            return;
        }

        squad.remove(client);

        if (!silent) {
            Squad.sendNoSquad(client);
        }

        if (squad.members.length > 0) {
            squad.broadcast(`${client.username} has left the squad. (${squad.members.length}/${SQUAD_CONFIG.MAX_MEMBERS})`);
            squad.sendUpdate();
        }
    }

    static setPublic(client, value) {
        const squad = client.squad;

        if (!squad) {
            return client.systemMessage("You are not in any squad.", ERROR_COLOR);
        }

        if (squad.leader !== client) {
            return client.systemMessage("Only squad leader can do that.", ERROR_COLOR);
        }

        squad.isPublic = value;
        squad.broadcast(`Squad is now ${value ? "public" : "private"}.`);
        squad.sendUpdate();
    }

    static showCode(client) {
        if (!client.squad) {
            return client.systemMessage("You are not in any squad.", ERROR_COLOR);
        }

        client.systemMessage(`Your squad code: ${client.squad.code}`, SQUAD_CONFIG.COLOR);
    }

    static kick(client, rawName) {
        const squad = client.squad;

        if (!squad) {
            return client.systemMessage("You are not in any squad.", ERROR_COLOR);
        }

        if (squad.leader !== client) {
            return client.systemMessage("Only squad leader can do that.", ERROR_COLOR);
        }

        const name = (rawName ?? "").trim().toLowerCase();

        if (!name) {
            return client.systemMessage("Usage: /kick_squad [username]", INFO_COLOR);
        }

        const target = squad.members.find(m => m.username.toLowerCase() === name);

        if (!target || target === client) {
            return client.systemMessage("Squad member not found.", ERROR_COLOR);
        }

        squad.banned.add(target.id);
        squad.remove(target);
        target.systemMessage("You were kicked from squad.", ERROR_COLOR);
        Squad.sendNoSquad(target);

        squad.broadcast(`${target.username} has left the squad. (${squad.members.length}/${SQUAD_CONFIG.MAX_MEMBERS})`);
        squad.sendUpdate();
    }

    static parseChat(message) {
        const match = /^\/squad(?:\s+([\s\S]*))?$/i.exec(message);

        return match ? (match[1] ?? "").trim() : null;
    }

    static handleCommand(client, message) {
        if (!message.startsWith("/")) {
            return false;
        }

        const parts = message.slice(1).trim().split(/\s+/);
        const command = parts.shift().toLowerCase().replaceAll("-", "_");

        const known = COMMANDS.includes(command);

        if (!known) {
            return false;
        }

        const now = performance.now();

        if (now - (client.lastSquadCommand ?? 0) < SQUAD_CONFIG.COMMAND_COOLDOWN_MS) {
            return true;
        }

        client.lastSquadCommand = now;

        switch (command) {
            case "new_squad":
                Squad.create(client);
                break;
            case "join_squad":
                Squad.join(client, parts[0]);
                break;
            case "leave_squad":
                Squad.leave(client);
                break;
            case "find_public_squad":
                Squad.findPublic(client);
                break;
            case "set_squad_public":
                Squad.setPublic(client, true);
                break;
            case "set_squad_private":
                Squad.setPublic(client, false);
                break;
            case "squad_code":
                Squad.showCode(client);
                break;
            case "kick_squad":
                Squad.kick(client, parts.join(" "));
                break;
        }

        return true;
    }

    static resolveLooters(damagers, mobMaxHealth) {
        const maxHealth = Math.max(1, mobMaxHealth);
        const perMember = SQUAD_CONFIG.LOOT_PERCENT_PER_MEMBER;

        const entries = new Map();

        for (const damager of damagers) {
            const client = state.clients.get(damager.clientID);

            if (!client) {
                continue;
            }

            const key = client.squad ?? client;
            let entry = entries.get(key);

            if (!entry) {
                entry = { squad: client.squad, damage: 0, contributors: [] };
                entries.set(key, entry);
            }

            entry.damage += damager.damage;
            entry.contributors.push(client);
        }

        const output = [];

        [...entries.values()]
            .map(entry => ({
                ...entry,
                size: entry.squad ? entry.squad.members.length : 1,
                damagePercent: entry.damage / maxHealth
            }))
            .filter(entry => entry.damagePercent >= entry.size * perMember - 1e-9)
            .sort((a, b) => b.damage - a.damage)
            .slice(0, SQUAD_CONFIG.MAX_LOOT_ENTRIES)
            .forEach(entry => {
                const recipients = entry.squad && !SQUAD_CONFIG.REQUIRE_CONTRIBUTION ? entry.squad.members : entry.contributors;

                for (const client of recipients) {
                    output.push({ client, squadSize: entry.size, damagePercent: entry.damagePercent });
                }
            });

        return output;
    }
}

setInterval(() => Squad.squads.forEach(squad => squad.sendUpdate()), 200);*/
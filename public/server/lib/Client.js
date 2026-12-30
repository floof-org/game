import state from "./state.js";
import { Entity, createBoss, Mob, Player } from "./Entity.js";
import { Reader, Writer, CLIENT_BOUND, ENTITY_FLAGS, ENTITY_MODIFIER_FLAGS, GAMEMODES, ROUTER_PACKET_TYPES, SERVER_BOUND, ENTITY_TYPES, DEV_CHEAT_IDS, WEARABLES, RARITY_TABLE, petalTierMultiplier } from "../../lib/protocol.js";
import { mobConfigs, mobIDOf, petalConfigs, tiers, DROP_LOOKUP, allPossiblePetals, BOSS_ABILITY_DESCRIPTIONS } from "./config.js";
import { colors, xpForLevel, pickWeighted } from "../../lib/util.js";
import accounts from "./Accounts.js";
import craftManager, { PETALS_PER_ATTEMPT, MAX_PETALS_PER_REQUEST, CRAFT_ANNOUNCE_RARITY, CRAFT_FAIL_ANNOUNCE_RARITY } from "./CraftManager.js";
import { announceBossSpawn } from "./bossAnnounce.js";
import { broadcastPetalPickup, broadcastCraft } from "./webhooks.js";
import { parseTitleCommand } from "./title.js";
import {
    SQUADS,
    SQUAD_LEVEL_RANGE,
    SQUAD_MAX_MEMBERS,
    inSquad,
    getSquadKey,
    squadBroadcast,
    validateSquadMembers,
    handleSquadLeave,
    clientByUserId,
    getUserId,
    getPlayerLevel,
    sendSquadUpdate,
    sendNoSquad
} from "./squads.js";

const blockList = [];
fetch((typeof Bun !== "undefined" ? Bun.env.GAME_SERVER : "") + "/profanity.txt").then(res => res.text()).then(txt => {
    blockList.push(...txt.replaceAll("\r", "").split("\n").map(e => e.trim()));
    console.log("Profanity list loaded", blockList.length, "words");
});

const patterns = [
    /\b([sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ][a4ÁáÀàĂăẮắẰằẴẵẲẳÂâẤấẦầẪẫẨẩǍǎÅåǺǻÄäǞǟÃãȦȧǠǡĄąĄ́ą́Ą̃ą̃ĀāĀ̀ā̀ẢảȀȁA̋a̋ȂȃẠạẶặẬậḀḁȺⱥꞺꞻᶏẚＡａ][nŃńǸǹŇňÑñṄṅŅņṆṇṊṋṈṉN̈n̈ƝɲŊŋꞐꞑꞤꞥᵰᶇɳȵꬻꬼИиПпＮｎ][dĎďḊḋḐḑD̦d̦ḌḍḒḓḎḏĐđÐðƉɖƊɗᵭᶁᶑȡ])*[nŃńǸǹŇňÑñṄṅŅņṆṇṊṋṈṉN̈n̈ƝɲŊŋꞐꞑꞤꞥᵰᶇɳȵꬻꬼИиПпＮｎ]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌoÓóÒòŎŏÔôỐốỒồỖỗỔổǑǒÖöȪȫŐőÕõṌṍṎṏȬȭȮȯO͘o͘ȰȱØøǾǿǪǫǬǭŌōṒṓṐṑỎỏȌȍȎȏƠơỚớỜờỠỡỞởỢợỌọỘộO̩o̩Ò̩ò̩Ó̩ó̩ƟɵꝊꝋꝌꝍⱺＯｏІіa4ÁáÀàĂăẮắẰằẴẵẲẳÂâẤấẦầẪẫẨẩǍǎÅåǺǻÄäǞǟÃãȦȧǠǡĄąĄ́ą́Ą̃ą̃ĀāĀ̀ā̀ẢảȀȁA̋a̋ȂȃẠạẶặẬậḀḁȺⱥꞺꞻᶏẚＡａ]*[gǴǵĞğĜĝǦǧĠġG̃g̃ĢģḠḡǤǥꞠꞡƓɠᶃꬶＧｇqꝖꝗꝘꝙɋʠ]+(l[e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅ]+t+|[e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅa4ÁáÀàĂăẮắẰằẴẵẲẳÂâẤấẦầẪẫẨẩǍǎÅåǺǻÄäǞǟÃãȦȧǠǡĄąĄ́ą́Ą̃ą̃ĀāĀ̀ā̀ẢảȀȁA̋a̋ȂȃẠạẶặẬậḀḁȺⱥꞺꞻᶏẚＡａ]*[rŔŕŘřṘṙŖŗȐȑȒȓṚṛṜṝṞṟR̃r̃ɌɍꞦꞧⱤɽᵲᶉꭉ]*|n[ÓóÒòŎŏÔôỐốỒồỖỗỔổǑǒÖöȪȫŐőÕõṌṍṎṏȬȭȮȯO͘o͘ȰȱØøǾǿǪǫǬǭŌōṒṓṐṑỎỏȌȍȎȏƠơỚớỜờỠỡỞởỢợỌọỘộO̩o̩Ò̩ò̩Ó̩ó̩ƟɵꝊꝋꝌꝍⱺＯｏ0]+[gǴǵĞğĜĝǦǧĠġG̃g̃ĢģḠḡǤǥꞠꞡƓɠᶃꬶＧｇqꝖꝗꝘꝙɋʠ]+|[a4ÁáÀàĂăẮắẰằẴẵẲẳÂâẤấẦầẪẫẨẩǍǎÅåǺǻÄäǞǟÃãȦȧǠǡĄąĄ́ą́Ą̃ą̃ĀāĀ̀ā̀ẢảȀȁA̋a̋ȂȃẠạẶặẬậḀḁȺⱥꞺꞻᶏẚＡａ]*)*[sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ]*\b/,
    /[fḞḟƑƒꞘꞙᵮᶂ]+[aÁáÀàĂăẮắẰằẴẵẲẳÂâẤấẦầẪẫẨẩǍǎÅåǺǻÄäǞǟÃãȦȧǠǡĄąĄ́ą́Ą̃ą̃ĀāĀ̀ā̀ẢảȀȁA̋a̋ȂȃẠạẶặẬậḀḁȺⱥꞺꞻᶏẚＡａ@4]+[gǴǵĞğĜĝǦǧĠġG̃g̃ĢģḠḡǤǥꞠꞡƓɠᶃꬶＧｇqꝖꝗꝘꝙɋʠ]+([ÓóÒòŎŏÔôỐốỒồỖỗỔổǑǒÖöȪȫŐőÕõṌṍṎṏȬȭȮȯO͘o͘ȰȱØøǾǿǪǫǬǭŌōṒṓṐṑỎỏȌȍȎȏƠơỚớỜờỠỡỞởỢợỌọỘộO̩o̩Ò̩ò̩Ó̩ó̩ƟɵꝊꝋꝌꝍⱺＯｏ0e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅiÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[tŤťṪṫŢţṬṭȚțṰṱṮṯŦŧȾⱦƬƭƮʈT̈ẗᵵƫȶ]+([rŔŕŘřṘṙŖŗȐȑȒȓṚṛṜṝṞṟR̃r̃ɌɍꞦꞧⱤɽᵲᶉꭉ]+[yÝýỲỳŶŷY̊ẙŸÿỸỹẎẏȲȳỶỷỴỵɎɏƳƴỾỿ]+|[rŔŕŘřṘṙŖŗȐȑȒȓṚṛṜṝṞṟR̃r̃ɌɍꞦꞧⱤɽᵲᶉꭉ]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅ]+)?)?[sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ]*\b/,
    /\b[kḰḱǨǩĶķḲḳḴḵƘƙⱩⱪᶄꝀꝁꝂꝃꝄꝅꞢꞣ]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌyÝýỲỳŶŷY̊ẙŸÿỸỹẎẏȲȳỶỷỴỵɎɏƳƴỾỿ]+[kḰḱǨǩĶķḲḳḴḵƘƙⱩⱪᶄꝀꝁꝂꝃꝄꝅꞢꞣ]+[e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅ]([rŔŕŘřṘṙŖŗȐȑȒȓṚṛṜṝṞṟR̃r̃ɌɍꞦꞧⱤɽᵲᶉꭉ]+[yÝýỲỳŶŷY̊ẙŸÿỸỹẎẏȲȳỶỷỴỵɎɏƳƴỾỿ]+|[rŔŕŘřṘṙŖŗȐȑȒȓṚṛṜṝṞṟR̃r̃ɌɍꞦꞧⱤɽᵲᶉꭉ]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅ]+)?[sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ]*\b/,
    /\b[tŤťṪṫŢţṬṭȚțṰṱṮṯŦŧȾⱦƬƭƮʈT̈ẗᵵƫȶ]+[rŔŕŘřṘṙŖŗȐȑȒȓṚṛṜṝṞṟR̃r̃ɌɍꞦꞧⱤɽᵲᶉꭉ]+([aÁáÀàĂăẮắẰằẴẵẲẳÂâẤấẦầẪẫẨẩǍǎÅåǺǻÄäǞǟÃãȦȧǠǡĄąĄ́ą́Ą̃ą̃ĀāĀ̀ā̀ẢảȀȁA̋a̋ȂȃẠạẶặẬậḀḁȺⱥꞺꞻᶏẚＡａ4]+[nŃńǸǹŇňÑñṄṅŅņṆṇṊṋṈṉN̈n̈ƝɲŊŋꞐꞑꞤꞥᵰᶇɳȵꬻꬼИиПпＮｎ]+([iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅ]+|[yÝýỲỳŶŷY̊ẙŸÿỸỹẎẏȲȳỶỷỴỵɎɏƳƴỾỿ]+|[e3ЄєЕеÉéÈèĔĕÊêẾếỀềỄễỂểÊ̄ê̄Ê̌ê̌ĚěËëẼẽĖėĖ́ė́Ė̃ė̃ȨȩḜḝĘęĘ́ę́Ę̃ę̃ĒēḖḗḔḕẺẻȄȅE̋e̋ȆȇẸẹỆệḘḙḚḛɆɇE̩e̩È̩è̩É̩é̩ᶒⱸꬴꬳＥｅ]+[rŔŕŘřṘṙŖŗȐȑȒȓṚṛṜṝṞṟR̃r̃ɌɍꞦꞧⱤɽᵲᶉꭉ]+|[oÓóÒòŎŏÔôỐốỒồỖỗỔổǑǒÖöȪȫŐőÕõṌṍṎṏȬȭȮȯO͘o͘ȰȱØøǾǿǪǫǬǭŌōṒṓṐṑỎỏȌȍȎȏƠơỚớỜờỠỡỞởỢợỌọỘộO̩o̩Ò̩ò̩Ó̩ó̩ƟɵꝊꝋꝌꝍⱺＯｏ]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[dĎďḊḋḐḑD̦d̦ḌḍḒḓḎḏĐđÐðƉɖƊɗᵭᶁᶑȡ]+)|[oÓóÒòŎŏÔôỐốỒồỖỗỔổǑǒÖöȪȫŐőÕõṌṍṎṏȬȭȮȯO͘o͘ȰȱØøǾǿǪǫǬǭŌōṒṓṐṑỎỏȌȍȎȏƠơỚớỜờỠỡỞởỢợỌọỘộO̩o̩Ò̩ò̩Ó̩ó̩ƟɵꝊꝋꝌꝍⱺＯｏ]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[dĎďḊḋḐḑD̦d̦ḌḍḒḓḎḏĐđÐðƉɖƊɗᵭᶁᶑȡ]+)[sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ]*\b/,
    /\b[cĆćĈĉČčĊċÇçḈḉȻȼꞒꞓꟄꞔƇƈɕ]+[ÓóÒòŎŏÔôỐốỒồỖỗỔổǑǒÖöȪȫŐőÕõṌṍṎṏȬȭȮȯO͘o͘ȰȱØøǾǿǪǫǬǭŌōṒṓṐṑỎỏȌȍȎȏƠơỚớỜờỠỡỞởỢợỌọỘộO̩o̩Ò̩ò̩Ó̩ó̩ƟɵꝊꝋꝌꝍⱺＯｏ0]{2,}[nŃńǸǹŇňÑñṄṅŅņṆṇṊṋṈṉN̈n̈ƝɲŊŋꞐꞑꞤꞥᵰᶇɳȵꬻꬼИиПпＮｎ]+[sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ]*\b/,
    /\b[cĆćĈĉČčĊċÇçḈḉȻȼꞒꞓꟄꞔƇƈɕ]+[hĤĥȞȟḦḧḢḣḨḩḤḥḪḫH̱ẖĦħⱧⱨꞪɦꞕΗНн]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[nŃńǸǹŇňÑñṄṅŅņṆṇṊṋṈṉN̈n̈ƝɲŊŋꞐꞑꞤꞥᵰᶇɳȵꬻꬼИиПпＮｎ]+[kḰḱǨǩĶķḲḳḴḵƘƙⱩⱪᶄꝀꝁꝂꝃꝄꝅꞢꞣ]+[sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ]*\b/,
    /\p{Script=Arabic}/u,
    /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/,
    /\p{Script=Hebrew}/u,
    /[\u0590-\u05FF\uFB1D-\uFB4F]/,
    /\p{Script=Cyrillic}/u,
    /[\u0400-\u04FF\u0500-\u052F\u2D00-\u2D2F\u1C80-\u1C8F\u1E00-\u1EFF]/,
    /[^\x00-\x7F]/,
    /[^\x00-\xFF]/,
    /[^ -~\t\n\r]/,
    /[^\x20-\x7E\x09\x0A\x0D]/,
];

const tripsFilter = message => patterns.some(p => p.test(message));

const getDropTablesJSON = () => {
    const dropTables = globalThis.DROP_TABLES;

    return dropTables ? JSON.stringify(dropTables) : null;
};

const RARITY_ORDER = tiers.map(tier => tier.name);

// Converts legacy object-form craft pity data into per-petal arrays.
// Dropped during the WhiteHole migration while two call sites remained,
// which crashed the server for affected players. Ported back verbatim.
function craftAttemptsToArray(data) {
    if (!data) return {};
    const result = {};
    for (const rarity in data) {
        const bucket = data[rarity];
        const arr = new Array(128);
        if (typeof bucket === "number") {
            if (bucket > 0) arr[10] = bucket;
        }
        else if (bucket && typeof bucket === "object") {
            for (const id in bucket) {
                const i = Number(id);
                const val = Number(bucket[id]) || 0;
                if (Number.isFinite(i) && i >= 0 && i < 128 && val > 0) {
                    arr[i] = val;
                }
            }
        }
        result[rarity] = arr;
    }
    return result;
}

const VALID_COMMANDS = new Set([
    "/help", "/cmd", "/commands", "/infocommands", "/admincommands",
    "/mobinfo", "/bossinfo", "/petalinfo", "/info", "/rarities", "/drops",
    "/die", "/killall",
    "/give", "/addall", "/remove", "/refund", "/craft", "/pity", "/online", "/saveall", "/account",
    "/mobcount", "/spawnmob", "/godmode", "/killmob", "/resetmobs",
    "/createsquad", "/joinsquad", "/leavesquad", "/kicksquad", "/bansquad",
    "/transfersquad", "/unbansquad", "/memberlist", "/sinfo",
    "/mute", "/kick", "/ban", "/unban", "/unmute", "/coords",
    "/title", "/setxp", "/xp", "/disableannouncements", "/da", "/block", "/setsquadpublic", "/setsquadprivate", "/findpublicsquad", "/publicsquads", "/deleteaccount"
]);

function normalizeName(str) {
    return str.toLowerCase().replace(/\s+/g, "");
}

/**
 * Reports the outcome of a craft. A successful craft of the announce rarity goes out
 * to the whole lobby; anything else only tells the crafter what happened.
 */
function announceCraft(client, result) {
    if (result.error) return;

    if (result.crafted > 0) {
        const nextIndex = result.nextRarityIndex;
        if (nextIndex >= CRAFT_ANNOUNCE_RARITY) {
            const text = result.crafted === 1
                ? `${client.lootName()} Has Crafted A ${result.nextRarityName} ${result.petalName}!`
                : `${client.lootName()} Has Crafted ${result.crafted}x ${result.nextRarityName} ${result.petalName}!`;

            state.clients.forEach(other => other.systemMessage(text, tiers[result.nextRarityIndex].color));
            broadcastCraft(client.lootName(), result.petalName, result.nextRarityName, tiers[result.nextRarityIndex].color, result.crafted);
        }
        return;
    }

    client.systemMessage(`Craft Failed... (-${result.spent} ${result.rarityName}) ${result.petalName}`, "#ff5555");

    // failures are announced one rarity later than successes
    const failNextIndex = result.nextRarityIndex;
    if (failNextIndex >= CRAFT_FAIL_ANNOUNCE_RARITY && tiers[failNextIndex]) {
        const text = `${client.lootName()} Failed To Craft A ${result.nextRarityName} ${result.petalName}!`;
        state.clients.forEach(other => other.systemMessage(text, tiers[failNextIndex].color));
        broadcastCraft(client.lootName(), result.petalName, result.nextRarityName, tiers[failNextIndex].color, 0);
    }
}

const MIN_SLOTS = 5;
const MAX_SLOTS = 11;

function sanitizeSlotLength(length) {
    const value = Math.floor(+length);
    if (!Number.isFinite(value)) return MIN_SLOTS;
    return Math.min(MAX_SLOTS, Math.max(MIN_SLOTS, value));
}

function sanitizeSlots(slots, length, nullable = false) {
    const count = sanitizeSlotLength(length);
    const output = new Array(count);
    const maxId = petalConfigs.length - 1;
    const maxRarity = tiers.length - 1;

    for (let i = 0; i < count; i++) {
        const slot = slots?.[i];

        if (!slot || slot.id === 0) {
            output[i] = nullable ? null : { id: 0, rarity: 0 };
            continue;
        }

        const id = Math.min(maxId, Math.max(0, Math.floor(+slot.id || 0)));
        const rarity = Math.min(maxRarity, Math.max(0, Math.floor(+slot.rarity || 0)));
        output[i] = { id, rarity };
    }

    return output;
}

function formatDuration(ms) {
    if (!Number.isFinite(ms)) return "permanently";

    let seconds = Math.ceil(ms / 1000);
    const days = Math.floor(seconds / 86400); seconds %= 86400;
    const hours = Math.floor(seconds / 3600); seconds %= 3600;
    const minutes = Math.floor(seconds / 60); seconds %= 60;

    const parts = [];
    if (days) parts.push(`${days}d`);
    if (hours) parts.push(`${hours}h`);
    if (minutes) parts.push(`${minutes}m`);
    if (seconds || !parts.length) parts.push(`${seconds}s`);

    return parts.join(" ");
}

function findTargetClient(playerName) {
    const trimmed = String(playerName ?? "").trim();
    const asNumber = Number(trimmed);

    // a numeric token is treated as a client id first, so admins can act on
    // the exact connection shown by /online instead of guessing the username
    if (Number.isFinite(asNumber) && String(trimmed) !== "") {
        const byId = state.clients.get(asNumber);

        if (byId?.verified) return byId;
    }

    const lower = trimmed.toLowerCase();

    for (const client of state.clients.values()) {
        if (!client.verified || client === undefined) continue;

        if (client.username.toLowerCase() === lower) return client;
        if (client.discordName?.toLowerCase() === lower) return client;
    }

    return null;
}

/**
 * Punishment target: prefer the online player's Discord ID (authoritative), fall back to the Discord username in the punishment record when offline
 * @param {string} playerName
 */
function resolveModerationTarget(playerName) {
    const client = findTargetClient(playerName);

    if (client) {
        return { discordId: String(client.userId ?? ""), playerName: client.discordName || client.username, client };
    }

    const trimmed = String(playerName ?? "").trim();
    const asNumber = Number(trimmed);

    // offline lookup by client id: findModerated only matches by name, so add the id path
    if (Number.isFinite(asNumber) && String(trimmed) !== "") {
        for (const save of accounts.saves.values()) {
            if (Number(save.discordId) !== asNumber) continue;

            const discordId = String(save.discordId);
            const entry = accounts.moderation.get(discordId);
            if (entry) return { discordId, playerName: save.username || discordId, client: null };
            // no punishment record yet: still allow the admin to target them by id
            return { discordId, playerName: save.username || discordId, client: null };
        }
    }

    const discordId = accounts.findModerated(playerName);

    return discordId ? { discordId, playerName, client: null } : null;
}

function formatNumber(n) {
    if (n === 1) return "";

    const format = (value, suffix) => {
        const rounded = Math.round(value * 100) / 100;
        return ` ${Number(rounded.toFixed(2))}${suffix}`;
    };

    if (n >= 1e60) return format(n / 1e60, "Nd");
    if (n >= 1e57) return format(n / 1e57, "Od");
    if (n >= 1e54) return format(n / 1e54, "Spd");
    if (n >= 1e51) return format(n / 1e51, "Sxd");
    if (n >= 1e48) return format(n / 1e48, "Qid");
    if (n >= 1e45) return format(n / 1e45, "Qad");
    if (n >= 1e42) return format(n / 1e42, "Td");
    if (n >= 1e39) return format(n / 1e39, "Dd");
    if (n >= 1e36) return format(n / 1e36, "Ud");
    if (n >= 1e33) return format(n / 1e33, "Dc");
    if (n >= 1e30) return format(n / 1e30, "Nv");
    if (n >= 1e27) return format(n / 1e27, "Oc");
    if (n >= 1e24) return format(n / 1e24, "Sp");
    if (n >= 1e21) return format(n / 1e21, "Sx");
    if (n >= 1e18) return format(n / 1e18, "Qt");
    if (n >= 1e15) return format(n / 1e15, "Qd");
    if (n >= 1e12) return format(n / 1e12, "t");
    if (n >= 1e9) return format(n / 1e9, "b");
    if (n >= 1e6) return format(n / 1e6, "m");
    if (n >= 1e3) return format(n / 1e3, "k");

    return ` ${Number(n.toFixed(2))}`;
}

function formatAmount(n) {
    if (n === 1) return "";

    const format = (value, suffix) => {
        const rounded = Math.round(value * 10) / 10;
        return ` x${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}${suffix}`;
    };

    if (n >= 1e60) return format(n / 1e60, "Nd");
    if (n >= 1e57) return format(n / 1e57, "Od");
    if (n >= 1e54) return format(n / 1e54, "Spd");
    if (n >= 1e51) return format(n / 1e51, "Sxd");
    if (n >= 1e48) return format(n / 1e48, "Qid");
    if (n >= 1e45) return format(n / 1e45, "Qad");
    if (n >= 1e42) return format(n / 1e42, "Td");
    if (n >= 1e39) return format(n / 1e39, "Dd");
    if (n >= 1e36) return format(n / 1e36, "Ud");
    if (n >= 1e33) return format(n / 1e33, "Dc");
    if (n >= 1e30) return format(n / 1e30, "Nv");
    if (n >= 1e27) return format(n / 1e27, "Oc");
    if (n >= 1e24) return format(n / 1e24, "Sp");
    if (n >= 1e21) return format(n / 1e21, "Sx");
    if (n >= 1e18) return format(n / 1e18, "Qt");
    if (n >= 1e15) return format(n / 1e15, "Qd");
    if (n >= 1e12) return format(n / 1e12, "t");
    if (n >= 1e9) return format(n / 1e9, "b");
    if (n >= 1e6) return format(n / 1e6, "m");
    if (n >= 1e3) return format(n / 1e3, "k");

    return ` x${n}`;
}

function formatPercent(p) {
    return parseFloat(p.toFixed(10)).toString();
}

function findMobByName(name) {
    const needle = normalizeName(name);

    return mobConfigs.find(m => m?.name && normalizeName(m.name) === needle) ?? null;
}

function getItemName(index) {
    return petalConfigs[index]?.name ?? `Item${index}`;
}

export class PlayerClientCache {
    id = 0;
    name = "";
    nameColor = "#FFFFFF";
    rarity = 0;
    level = 0;
    isNew = true;

    x = 0;
    y = 0;
    size = 0;
    facing = 0;
    flags = 0;
    healthRatio = 1;
    shieldRatio = 0;
    team = 0;
    wearing = 0;

    updatePosition = false;
    updateSize = false;
    updateFacing = false;
    updateFlags = false;
    updateHealth = false;
    updateDisplay = false;

    /** @param {Entity} real */
    update(real) {
        if (this.x !== real.x || this.y !== real.y) {
            this.x = real.x;
            this.y = real.y;
            this.updatePosition = true;
        }

        if (this.size !== real.size) {
            this.size = real.size;
            this.updateSize = true;
        }

        if (this.facing !== real.facing) {
            this.facing = real.facing;
            this.updateFacing = true;
        }

        let flags = 0;

        if (real.hit > 0) {
            flags |= ENTITY_MODIFIER_FLAGS.HIT;
        }

        if (real.attack) {
            flags |= ENTITY_MODIFIER_FLAGS.ATTACK;
        }

        if (real.defend) {
            flags |= ENTITY_MODIFIER_FLAGS.DEFEND;
        }

        if (real.poison.timer > 0) {
            flags |= ENTITY_MODIFIER_FLAGS.POISON;
        }

        let team = Math.min(255, Math.max(0, real.team < 0 ? -real.team : 0));
        if (team !== this.team) {
            this.team = team;
            flags |= ENTITY_MODIFIER_FLAGS.TDM;
        }

        let realWearing = 0;
        for (const key in WEARABLES) {
            if (real.wearing[WEARABLES[key]] > 0) {
                realWearing |= WEARABLES[key];
            }
        }

        if (realWearing !== this.wearing) {
            this.wearing = realWearing;
            flags |= ENTITY_MODIFIER_FLAGS.WEARABLES;
        }

        if (flags !== this.flags) {
            this.flags = flags;
            this.updateFlags = true;
        }

        if (this.healthRatio !== real.health.ratio || this.shieldRatio !== real.health.shieldRatio) {
            this.healthRatio = real.health.ratio;
            this.shieldRatio = real.health.shieldRatio;
            this.updateHealth = true;
        }

        if (this.rarity !== real.rarity || this.level !== real.level || this.name !== real.name || this.nameColor !== real.nameColor) {
            this.rarity = real.rarity;
            this.level = real.level;
            this.name = real.name;
            this.nameColor = real.nameColor;
            this.updateDisplay = true;
        }
    }

    /** @param {Writer} writer */
    pipe(writer) {
        if (!this.isNew && !this.updatePosition && !this.updateSize && !this.updateFacing && !this.updateFlags && !this.updateHealth && !this.updateDisplay) {
            return;
        }

        if (this.isNew) {
            this.isNew = false;
            this.updatePosition = false;
            this.updateSize = false;
            this.updateFacing = false;
            this.updateFlags = false;

            writer.setUint32(this.id);
            writer.setUint8(ENTITY_FLAGS.NEW);
            writer.setStringUTF8(this.name);
            writer.setStringUTF8(this.nameColor);
            writer.setUint8(this.rarity);
            writer.setUint16(this.level);
            writer.setFloat32(this.x);
            writer.setFloat32(this.y);
            writer.setFloat32(this.size);
            writer.setFloat32(this.facing);
            writer.setUint8(this.flags);

            if (this.flags & ENTITY_MODIFIER_FLAGS.TDM) {
                writer.setUint8(this.team);
            }

            if (this.flags & ENTITY_MODIFIER_FLAGS.WEARABLES) {
                writer.setUint8(this.wearing);
            }

            writer.setUint8(this.healthRatio * 255 + .5 | 0);
            writer.setUint8(this.shieldRatio * 255 + .5 | 0);
            return;
        }

        writer.setUint32(this.id);
        writer.setUint8(
            (this.updatePosition ? ENTITY_FLAGS.POSITION : 0) |
            (this.updateSize ? ENTITY_FLAGS.SIZE : 0) |
            (this.updateFacing ? ENTITY_FLAGS.FACING : 0) |
            (this.updateFlags ? ENTITY_FLAGS.FLAGS : 0) |
            (this.updateHealth ? ENTITY_FLAGS.HEALTH : 0) |
            (this.updateDisplay ? ENTITY_FLAGS.DISPLAY : 0)
        );

        if (this.updatePosition) {
            this.updatePosition = false;
            writer.setFloat32(this.x);
            writer.setFloat32(this.y);
        }

        if (this.updateSize) {
            this.updateSize = false;
            writer.setFloat32(this.size);
        }

        if (this.updateFacing) {
            this.updateFacing = false;
            writer.setFloat32(this.facing);
        }

        if (this.updateFlags) {
            this.updateFlags = false;
            writer.setUint8(this.flags);

            if (this.flags & ENTITY_MODIFIER_FLAGS.TDM) {
                writer.setUint8(this.team);
            }

            if (this.flags & ENTITY_MODIFIER_FLAGS.WEARABLES) {
                writer.setUint8(this.wearing);
            }
        }

        if (this.updateHealth) {
            this.updateHealth = false;
            writer.setUint8(this.healthRatio * 255 + .5 | 0);
            writer.setUint8(this.shieldRatio * 255 + .5 | 0);
        }

        if (this.updateDisplay) {
            this.updateDisplay = false;
            writer.setStringUTF8(this.name);
            writer.setStringUTF8(this.nameColor);
            writer.setUint8(this.rarity);
            writer.setUint16(this.level);
        }
    }
}

export class PetalClientCache {
    id = 0;
    index = 0;
    rarity = 0;
    isNew = true;

    x = 0;
    y = 0;
    size = 0;
    facing = 0;
    hit = false;

    updatePosition = false;
    updateSize = false;
    updateFacing = false;
    updateFlags = false;

    /** @param {Entity} real */
    update(real) {
        if (this.x !== real.x || this.y !== real.y) {
            this.x = real.x;
            this.y = real.y;
            this.updatePosition = true;
        }

        if (this.size !== real.size) {
            this.size = real.size;
            this.updateSize = true;
        }

        if (this.facing !== real.facing) {
            this.facing = real.facing;
            this.updateFacing = true;
        }

        if (this.hit !== real.hit) {
            this.hit = real.hit > 0;
            this.updateFlags = true;
        }
    }

    /** @param {Writer} writer */
    pipe(writer) {
        if (!this.isNew && !this.updatePosition && !this.updateSize && !this.updateFacing && !this.updateFlags) {
            return;
        }

        if (this.isNew) {
            this.isNew = false;
            this.updatePosition = false;
            this.updateSize = false;
            this.updateFacing = false;
            this.updateFlags = false;

            writer.setUint32(this.id);
            writer.setUint8(ENTITY_FLAGS.NEW);
            writer.setUint8(this.index);
            writer.setUint8(this.rarity);
            writer.setFloat32(this.x);
            writer.setFloat32(this.y);
            writer.setFloat32(this.size);
            writer.setFloat32(this.facing);
            writer.setUint8(this.hit ? ENTITY_MODIFIER_FLAGS.HIT : 0x00);
            return;
        }

        writer.setUint32(this.id);
        writer.setUint8(
            (this.updatePosition ? ENTITY_FLAGS.POSITION : 0) |
            (this.updateSize ? ENTITY_FLAGS.SIZE : 0) |
            (this.updateFacing ? ENTITY_FLAGS.FACING : 0) |
            (this.updateFlags ? ENTITY_FLAGS.FLAGS : 0)
        );

        if (this.updatePosition) {
            this.updatePosition = false;
            writer.setFloat32(this.x);
            writer.setFloat32(this.y);
        }

        if (this.updateSize) {
            this.updateSize = false;
            writer.setFloat32(this.size);
        }

        if (this.updateFacing) {
            this.updateFacing = false;
            writer.setFloat32(this.facing);
        }

        if (this.updateFlags) {
            this.updateFlags = false;
            writer.setUint8(this.hit ? ENTITY_MODIFIER_FLAGS.HIT : 0x00);
        }
    }
}

export class MobClientCache {
    id = 0;
    index = 0;
    rarity = 0;
    isBoss = false;
    isNew = true;

    x = 0;
    y = 0;
    size = 0;
    facing = 0;
    flags = 0;
    healthRatio = 1;
    ropeBodies = [];

    updatePosition = false;
    updateSize = false;
    updateFacing = false;
    updateFlags = false;
    updateHealth = false;
    updateRopeBodies = false;

    /** @param {Mob} real */
    update(real) {
        if (this.x !== real.x || this.y !== real.y) {
            this.x = real.x;
            this.y = real.y;
            this.updatePosition = true;
        }

        if (this.size !== real.size) {
            this.size = real.size;
            this.updateSize = true;
        }

        if (this.facing !== real.facing) {
            this.facing = real.facing;
            this.updateFacing = true;
        }

        let flags = 0;

        if (real.hit > 0) {
            flags |= ENTITY_MODIFIER_FLAGS.HIT;
        }

        if (real.ropeBodies?.length > 0) {
            this.updateRopeBodies = true;
            this.ropeBodies = [{
                x: 0,
                y: 0
            }];

            for (let i = 0; i < real.ropeBodies.length; i++) {
                if (real.ropeBodies[i].hit > 0) {
                    if ((flags & ENTITY_MODIFIER_FLAGS.HIT) === 0) {
                        flags |= ENTITY_MODIFIER_FLAGS.HIT;
                    }
                }

                this.ropeBodies.push({
                    x: (real.ropeBodies[i].x - this.x) / this.size,
                    y: (real.ropeBodies[i].y - this.y) / this.size
                });
            }
        }

        if (real.target !== null) {
            flags |= ENTITY_MODIFIER_FLAGS.ATTACK;
        }

        if (real.poison.timer > 0) {
            flags |= ENTITY_MODIFIER_FLAGS.POISON;
        }

        if (real.friendly) {
            flags |= ENTITY_MODIFIER_FLAGS.FRIEND;
        }

        if (real.isBoss) {
            flags |= ENTITY_MODIFIER_FLAGS.BOSS;
        }

        if (flags !== this.flags) {
            this.flags = flags;
            this.updateFlags = true;
        }

        if (this.healthRatio !== real.health.ratio) {
            this.healthRatio = real.health.ratio;
            this.updateHealth = true;
        }
    }

    /** @param {Writer} writer */
    pipe(writer) {
        if (!this.isNew && !this.updatePosition && !this.updateSize && !this.updateFacing && !this.updateFlags && !this.updateHealth && !this.updateRopeBodies) {
            return;
        }

        if (this.isNew) {
            this.isNew = false;
            this.updatePosition = false;
            this.updateSize = false;
            this.updateFacing = false;
            this.updateFlags = false;

            writer.setUint32(this.id);
            writer.setUint8(ENTITY_FLAGS.NEW);
            writer.setUint8(this.index);
            writer.setUint8(this.rarity);
            writer.setFloat32(this.x);
            writer.setFloat32(this.y);
            writer.setFloat32(this.size);
            writer.setFloat32(this.facing);
            writer.setUint8(this.flags);
            writer.setUint8(this.healthRatio * 255 + .5 | 0);
            return;
        }

        writer.setUint32(this.id);
        writer.setUint8(
            (this.updatePosition ? ENTITY_FLAGS.POSITION : 0) |
            (this.updateSize ? ENTITY_FLAGS.SIZE : 0) |
            (this.updateFacing ? ENTITY_FLAGS.FACING : 0) |
            (this.updateFlags ? ENTITY_FLAGS.FLAGS : 0) |
            (this.updateHealth ? ENTITY_FLAGS.HEALTH : 0) |
            (this.updateRopeBodies ? ENTITY_FLAGS.ROPE_BODIES : 0)
        );

        if (this.updatePosition) {
            this.updatePosition = false;
            writer.setFloat32(this.x);
            writer.setFloat32(this.y);
        }

        if (this.updateSize) {
            this.updateSize = false;
            writer.setFloat32(this.size);
        }

        if (this.updateFacing) {
            this.updateFacing = false;
            writer.setFloat32(this.facing);
        }

        if (this.updateFlags) {
            this.updateFlags = false;
            writer.setUint8(this.flags);
        }

        if (this.updateHealth) {
            this.updateHealth = false;
            writer.setUint8(this.healthRatio * 255 + .5 | 0);
        }

        if (this.updateRopeBodies) {
            this.updateRopeBodies = false;
            writer.setUint8(this.ropeBodies.length);
            for (let i = 0; i < this.ropeBodies.length; i++) {
                writer.setFloat32(this.ropeBodies[i].x);
                writer.setFloat32(this.ropeBodies[i].y);
            }
        }
    }
}

export class MarkerClientCache {
    id = 0;
    isNew = true;

    x = 0;
    y = 0;
    size = 0;
    creation = 0;
    timer = 0;

    pipe(writer) {
        if (!this.isNew) {
            return;
        }

        this.isNew = false;
        writer.setUint32(this.id);
        writer.setUint8(ENTITY_FLAGS.NEW);
        writer.setFloat32(this.x);
        writer.setFloat32(this.y);
        writer.setFloat32(this.size);
        writer.setStringUTF8(this.creation);
        writer.setUint32(this.timer + .5 | 0);
    }

    kill(writer) {
        writer.setUint32(this.id);
        writer.setUint8(ENTITY_FLAGS.DIE);
    }
}

export class Camera {
    x = 0;
    y = 0;
    fov = 500;
    lightingBoost = 0;

    /** @type {Map<number, PlayerClientCache>} */
    playerCache = new Map();

    /** @type {Map<number, PetalClientCache>} */
    petalCache = new Map();

    /** @type {Map<number, MobClientCache>} */
    mobCache = new Map();

    /** @type {Map<number, MarkerClientCache>} */
    markerCache = new Map();

    /** @type {Set<number>} */
    lightningCache = new Set();

    dropsToAdd = [];
    dropsToRemove = [];
    dropAmounts = new Map();

    /** @param {Writer} writer */
    see(writer) {
        const retrieved = state.viewsSpatialHash.retrieve({
            _AABB: {
                x1: this.x - this.fov / 1.85,
                y1: this.y - this.fov / 1.85,
                x2: this.x + this.fov / 1.85,
                y2: this.y + this.fov / 1.85
            }
        });

        retrieved.forEach(/** @param {Entity} entity */ entity => {
            switch (entity.type) {
                case ENTITY_TYPES.PLAYER: {
                    if (!this.playerCache.has(entity.id)) {
                        const cache = new PlayerClientCache();
                        cache.id = entity.id;
                        cache.name = entity.name;
                        cache.nameColor = entity.nameColor;
                        cache.isNew = true;
                        this.playerCache.set(entity.id, cache);
                    }

                    this.playerCache.get(entity.id).update(entity);
                } break;
                case ENTITY_TYPES.PETAL: {
                    if (!this.petalCache.has(entity.id)) {
                        const cache = new PetalClientCache();
                        cache.id = entity.id;
                        cache.index = entity.index;
                        cache.rarity = entity.rarity;
                        cache.isNew = true;
                        this.petalCache.set(entity.id, cache);
                    }

                    this.petalCache.get(entity.id).update(entity);
                } break;
                case ENTITY_TYPES.MOB: {
                    entity.lastSeen = performance.now();
                    if (!this.mobCache.has(entity.id)) {
                        const cache = new MobClientCache();
                        cache.id = entity.id;
                        cache.index = entity.index;
                        cache.rarity = entity.rarity;;
                        cache.isBoss = entity.isBoss;
                        cache.isNew = true;
                        this.mobCache.set(entity.id, cache);
                    }

                    this.mobCache.get(entity.id).update(entity);
                } break;
            }
        });

        this.playerCache.forEach(cache => {
            if (!retrieved.has(cache.id)) {
                writer.setUint32(cache.id);
                writer.setUint8(ENTITY_FLAGS.DIE);
                this.playerCache.delete(cache.id);
                return;
            }

            cache.pipe(writer);
        });

        writer.setUint32(0);

        this.petalCache.forEach(cache => {
            if (!retrieved.has(cache.id)) {
                writer.setUint32(cache.id);
                writer.setUint8(ENTITY_FLAGS.DIE);
                this.petalCache.delete(cache.id);
                return;
            }

            cache.pipe(writer);
        });

        writer.setUint32(0);

        this.mobCache.forEach(cache => {
            if (!retrieved.has(cache.id)) {
                writer.setUint32(cache.id);
                writer.setUint8(ENTITY_FLAGS.DIE);
                this.mobCache.delete(cache.id);
                return;
            }

            cache.pipe(writer);
        });

        writer.setUint32(0);

        this.dropsToAdd.forEach(drop => {
            writer.setUint32(drop.id);
            writer.setFloat32(drop.x);
            writer.setFloat32(drop.y);
            writer.setFloat32(drop.size);
            writer.setUint8(drop.index);
            writer.setUint8(drop.rarity);
            writer.setUint16(drop.duration);

            this.dropAmounts.set(drop.id, drop.amount ?? 1);
        });

        writer.setUint32(0);

        this.dropsToRemove.forEach(drop => {
            writer.setUint32(drop.id);
        });

        writer.setUint32(0);

        this.dropsToRemove.forEach(drop => {
            this.dropAmounts.delete(drop.id);
        });

        this.dropsToAdd.length = 0;
        this.dropsToRemove.length = 0;

        state.pentagrams.forEach(pentagram => {
            if (!this.markerCache.has(pentagram.id)) {
                const cache = new MarkerClientCache();
                cache.id = pentagram.id;
                cache.isNew = true;
                cache.x = pentagram.x;
                cache.y = pentagram.y;
                cache.size = pentagram.size;
                cache.creation = pentagram.createdAt;
                cache.timer = pentagram.timer;
                this.markerCache.set(pentagram.id, cache);
                cache.pipe(writer);
            }
        });

        this.markerCache.forEach(cache => {
            if (!state.pentagrams.has(cache.id)) {
                cache.kill(writer);
                this.markerCache.delete(cache.id);
            }
        });

        writer.setUint32(0);

        state.lightning.forEach(lightning => {
            if (!this.lightningCache.has(lightning.id)) {
                writer.setUint32(lightning.id);
                writer.setUint16(lightning.points.length);
                for (const point of lightning.points) {
                    writer.setFloat32(point.x);
                    writer.setFloat32(point.y);
                }
                this.lightningCache.add(lightning.id);
            }
        });

        writer.setUint32(0);

        this.lightningCache.forEach(id => {
            if (!state.lightning.has(id)) {
                this.lightningCache.delete(id);
            }
        });
    }
}

class Disconnect {
    /** @param {Client} client  */
    constructor(client) {
        this.userId = client.userId;
        this.username = client.username;
        this.level = client.level;
        this.xp = client.xp;
        this.slots = client.slots;
        this.secondarySlots = client.secondarySlots;
        this.body = client.body;
        this.team = client.team;
        this.inventory = client.inventory;
        this.craftAttempts = client.craftAttempts;
        this.mobsKilled = client.mobsKilled;

        Client.disconnects.set(this.userId, this);

        if (this.body) {
            this.body.client = null;
        }

        this.timeout = setTimeout(() => {
            Client.disconnects.delete(this.userId);

            if (this.body && !this.body.health.isDead) {
                this.body.destroy();
            }
        }, 1000 * 3600 * 24);
    }
}

const TRADE = {
    COLOR: "#5a9fdb",
    SUCCESS_COLOR: "#7eef6d",
    ERROR_COLOR: "#ff5555",
    INFO_COLOR: "#ffaa00",
    REQUEST_MS: 30_000,
    COMMAND_COOLDOWN_MS: 500,
    CONFIRM_MS: 5_000,
    MAX_STACKS: 30
};

class Trade {
    static requests = new Map();

    static find(name) {
        return findTargetClient(name);
    }

    static handleCommand(client, message) {
        const match = /^\/trade(?:\s+([\s\S]*))?$/i.exec(message);

        if (!match) {
            return false;
        }

        const now = performance.now();

        if (now - client.lastTradeCommand < TRADE.COMMAND_COOLDOWN_MS) {
            return true;
        }

        client.lastTradeCommand = now;
        Trade.request(client, (match[1] ?? "").trim());
        return true;
    }

    static request(client, name) {
        if (!name) {
            return client.systemMessage("Usage: /trade [username]", TRADE.INFO_COLOR);
        }

        const target = Trade.find(name);

        if (!target || target === client) {
            return client.systemMessage("Player not found.", TRADE.ERROR_COLOR);
        }

        // Prevent trading if either player has blocked the other
        if (target.blockedUsers.has(String(client.userId)) ||
            client.blockedUsers.has(String(target.userId))) {
            return client.systemMessage("You cannot trade with this player.", TRADE.ERROR_COLOR);
        }

        if (client.trade) {
            return client.systemMessage("You are already in a trade.", TRADE.ERROR_COLOR);
        }

        if (target.trade) {
            return client.systemMessage(`${target.username} is busy.`, TRADE.ERROR_COLOR);
        }

        const incoming = `${target.id}>${client.id}`;

        if (Trade.requests.delete(incoming)) {
            client.talk(CLIENT_BOUND.TRADE, { request: null });
            return new Trade(target, client);
        }

        const key = `${client.id}>${target.id}`;
        const request = {};

        Trade.requests.set(key, request);
        setTimeout(() => {
            if (Trade.requests.get(key) === request) {
                Trade.requests.delete(key);

                if (state.clients.get(target.id) === target) {
                    target.talk(CLIENT_BOUND.TRADE, { request: null });
                }
            }
        }, TRADE.REQUEST_MS);

        client.systemMessage(`Trade request sent to ${target.username}.`, TRADE.COLOR);
        target.talk(CLIENT_BOUND.TRADE, { request: client.username });
    }

    static respond(client, name, accept) {
        const from = Trade.find(name);
        const key = from && `${from.id}>${client.id}`;

        client.talk(CLIENT_BOUND.TRADE, { request: null });

        if (!from || !Trade.requests.has(key)) {
            return client.systemMessage("That trade request has expired.", TRADE.ERROR_COLOR);
        }

        if (accept) {
            return Trade.request(client, from.username);
        }

        Trade.requests.delete(key);
        from.systemMessage(`${client.username} declined your trade request.`, TRADE.ERROR_COLOR);
    }

    static handleAction(client, raw) {
        let data;

        try {
            data = JSON.parse(raw);
        } catch {
            return;
        }

        if (data?.a === "accept" || data?.a === "decline") {
            return Trade.respond(client, String(data.name ?? ""), data.a === "accept");
        }

        client.trade?.act(client, data ?? {});
    }

    static leave(client) {
        client.trade?.close(`${client.username} cancelled the trade.`, client);
    }

    static move(offer, from, to) {
        for (const [key, count] of offer) {
            const [rarity, id] = key.split(":").map(Number);
            const name = tiers[rarity].name;

            from.inventory[name][id] -= count;
            to.inventory[name][id] = (to.inventory[name][id] ?? 0) + count;
        }
    }

    constructor(a, b) {
        this.sides = [a, b].map(client => ({ client, offer: new Map(), ready: false }));
        this.timer = null;
        this.endsAt = 0;
        a.trade = b.trade = this;
        this.sync();
    }

    side(client) {
        return this.sides.find(side => side.client === client);
    }

    other(client) {
        return this.sides.find(side => side.client !== client);
    }

    serialize(viewer) {
        const pack = side => ({
            name: side.client.username,
            ready: side.ready,
            offer: [...side.offer].map(([key, count]) => {
                const [rarity, id] = key.split(":").map(Number);
                return { rarity, id, count };
            })
        });

        return {
            open: true,
            countdown: this.timer ? Math.max(0, this.endsAt - Date.now()) : 0,
            you: pack(this.side(viewer)),
            them: pack(this.other(viewer))
        };
    }

    sync() {
        for (const { client } of this.sides) {
            client.talk(CLIENT_BOUND.TRADE, this.serialize(client));
        }
    }

    close(notice = null, except = null) {
        this.stop();

        for (const { client } of this.sides) {
            client.trade = null;

            if (client === except) {
                continue;
            }

            client.talk(CLIENT_BOUND.TRADE, { open: false });

            if (notice) {
                client.systemMessage(notice, TRADE.ERROR_COLOR);
            }
        }
    }

    start() {
        this.stop();
        this.endsAt = Date.now() + TRADE.CONFIRM_MS;
        this.timer = setTimeout(() => this.complete(), TRADE.CONFIRM_MS);
    }

    stop() {
        clearTimeout(this.timer);
        this.timer = null;
    }

    covered(side) {
        for (const [key, count] of side.offer) {
            const [rarity, id] = key.split(":").map(Number);

            if ((side.client.inventory[tiers[rarity].name]?.[id] ?? 0) < count) {
                return false;
            }
        }

        return true;
    }

    act(client, { a: action, rarity, id, count, value }) {
        switch (action) {
            case "add":
            case "remove":
                this.change(client, action === "add", rarity, id, count);
                break;
            case "ready":
                this.setReady(client, !!value);
                break;
            case "cancel":
                this.close(`${client.username} cancelled the trade.`, client);
                client.talk(CLIENT_BOUND.TRADE, { open: false });
                break;
        }
    }

    change(client, add, rarity, id, count) {
        const tier = tiers[rarity];

        if (!tier || !Number.isInteger(id) || id < 0 || id >= petalConfigs.length) {
            return;
        }

        const side = this.side(client);
        const key = `${rarity}:${id}`;
        const offered = side.offer.get(key) ?? 0;
        const have = client.inventory[tier.name]?.[id] ?? 0;
        const amount = Math.min(Math.max(1, Math.floor(count) || 1), add ? have - offered : offered);

        if (amount < 1) {
            return;
        }

        if (add && !side.offer.has(key) && side.offer.size >= TRADE.MAX_STACKS) {
            return client.systemMessage("You are offering too many different petals.", TRADE.ERROR_COLOR);
        }

        const next = offered + (add ? amount : -amount);

        if (next > 0) {
            side.offer.set(key, next);
        } else {
            side.offer.delete(key);
        }

        this.sides.forEach(s => s.ready = false);
        this.stop();
        this.sync();
    }

    setReady(client, value) {
        if (value && this.sides.every(side => side.offer.size === 0)) {
            return client.systemMessage("Offer at least one petal first.", TRADE.ERROR_COLOR);
        }

        if (this.side(client).ready === value) {
            return;
        }

        this.side(client).ready = value;

        if (this.sides.every(side => side.ready)) {
            this.start();
        } else {
            this.stop();
        }

        this.sync();
    }

    complete() {
        this.stop();

        const [a, b] = this.sides;

        if (!this.sides.every(side => this.covered(side))) {
            this.sides.forEach(side => {
                side.ready = false;
                side.client.systemMessage("One of the offers is no longer available.", TRADE.ERROR_COLOR);
            });
            return this.sync();
        }

        Trade.move(a.offer, a.client, b.client);
        Trade.move(b.offer, b.client, a.client);
        this.close();

        a.client.systemMessage(`Trade with ${b.client.username} complete.`, TRADE.SUCCESS_COLOR);
        b.client.systemMessage(`Trade with ${a.client.username} complete.`, TRADE.SUCCESS_COLOR);
    }
}

export default class Client {
    /** @type {Map<number, Client>} */
    static clients = new Map();

    constructor(id, userId, masterPermissions = 0) {
        this.id = id;
        this.verified = false;
        this.username = "unknown";
        this.discordName = "";
        this.userId = userId;
        // account profile this session loads and saves: "owner" or "player"
        this.accountProfile = "owner";
        this.nameColor = ["#FFFFFF", "#D85555", "#F5D230"][+masterPermissions] || "#FFFFFF";
        this.masterPermissions = +masterPermissions;
        this.inventory = {};
        this.craftAttempts = {};
        this.mobsKilled = {};
        this.handlingCraft = false;
        this.mobsKilledDirty = true;
        this.lastMobsKilledSent = 0;
        this.camera = new Camera();
        this.blockedUsers = new Set();

        // Last time anything arrived on this socket. The browser pings every second,
        // so this is what separates a live client from a ghost one whose TCP
        // connection died without ever producing a close event.
        this.lastSeen = Date.now();

        /**
         * A record of the inventory values last sent to the client.
         */
        this.lastSentInventory = {};

        /** @type {Player|null} */
        this.body = null;

        state.clients.set(id, this);
        console.log(`Client ${id} connected`);

        this.team = false;
        if (state.isTDM) {
            this.team = 0;
            if (state.teamCount > 0) {
                this.team = ((this.id - 1) % state.teamCount) + 1;
            }
        }

        this.slots = new Array(5).fill(null).map(() => ({ id: 0, rarity: 0 }));
        this.firstSpawn = true;
        this.slotRatios = new Array(5).fill(0).map(() => 0);
        this.secondarySlots = new Array(5).fill(null).map(() => null);
        this.level = 1;
        this.xp = 1;

        // Blood Leaf kill stacks per petal rarity and live Ruby summon count.
        this.bloodLeafKills = {};
        this.rubySummonCount = 0;

        this.lastChat = 0;

        this.squad = null;
        this.lastSquadCommand = 0;
        this.frownyMessages = 0;

        this.trade = null;
        this.lastTradeCommand = 0;

        this.deleteAccountConfirmUntil = 0;
        this.deletingAccount = false;
    }

    sendMobsKilled() {
        const writer = new Writer(true);

        writer.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
        writer.setUint16(this.id);
        writer.setUint8(CLIENT_BOUND.MOBS_KILLED);
        writer.setStringUTF8(JSON.stringify(this.mobsKilled ?? {}));

        state.router.postMessage(writer.build());
    }

    /** @param {object} data save contents */
    restoreFromData(data) {
        this.level = Math.min(9999, Math.max(1, Math.floor(+data.level || 1)));
        this.xp = Math.min(1e21, Math.max(1, +data.xp || 1));
        this.mobsKilled = structuredClone(data.mobsKilled || {});

        const slotLength = sanitizeSlotLength(data.slots?.length || this.slots.length);
        this.slots = sanitizeSlots(data.slots, slotLength);
        this.secondarySlots = sanitizeSlots(data.secondarySlots, slotLength, true);

        const inv = data.inventory || {};
        tiers.forEach(tier => this.inventory[tier.name] = {});
        for (const rarity in inv) {
            if (!(rarity in this.inventory)) continue;
            for (const id in inv[rarity]) {
                const amount = Math.floor(+inv[rarity][id] || 0);
                if (amount > 0) this.inventory[rarity][id] = amount;
            }
        }

        const attempts = data.craftAttempts || {};
        tiers.forEach(tier => this.craftAttempts[tier.name] = {});
        for (const rarity in attempts) {
            if (!(rarity in this.craftAttempts)) continue;
            for (const id in attempts[rarity]) {
                const count = Math.floor(+attempts[rarity][id] || 0);
                if (count > 0) this.craftAttempts[rarity][id] = count;
            }
        }
        // Restore the lowercase per-petal pity arrays used by chat crafting.
        // They were saved but skipped above (keys differ in case), so pity
        // silently reset on every rejoin.
        for (const rarity in attempts) {
            if (rarity in this.craftAttempts) continue;
            const converted = craftAttemptsToArray({ [rarity]: attempts[rarity] })[rarity];
            if (Array.isArray(converted) && converted.some(v => v > 0)) {
                this.craftAttempts[rarity] = converted;
            }
        }

        this.addXP(0);

        if (this.body && !this.body.health.isDead) {
            this.body.initSlots(this.slots.length);

            for (let i = 0; i < this.slots.length; i++) {
                if (this.slots[i]) {
                    this.body.setSlot(i, this.slots[i].id, this.slots[i].rarity);
                }
            }
        }
    }

    /** name shown in the kill message */
    lootName() {
        return this.username;
    }

    addXP(x) {
        if (!Number.isFinite(x)) {
            return;
        }

        this.xp += x;

        while (this.xp < xpForLevel(this.level - 1)) {
            this.level--;

            if (this.body && !this.body.health.isDead) {
                this.body.health.set(this.healthAdjustement + this.body.petalSlots.reduce((acc, slot) => acc + slot.config.tiers[slot.rarity].extraHealth, 0));
                this.body.damage = this.bodyDamageAdjustment;
            }
        }

        while (this.xp >= xpForLevel(this.level)) {
            this.level++;

            if (this.body && !this.body.health.isDead) {
                this.body.health.set(this.healthAdjustement + this.body.petalSlots.reduce((acc, slot) => acc + slot.config.tiers[slot.rarity].extraHealth, 0));
                this.body.damage = this.bodyDamageAdjustment;
            }
        }

        let slots = 5 + Math.min(5, Math.floor(this.level / 10)) + (this.level >= 1000 ? 1 : 0);
        if (slots !== this.slots.length) {
            if (slots > this.slots.length) {
                for (let i = this.slots.length; i < slots; i++) {
                    this.slots.push({ id: 0, rarity: 0 });
                    this.secondarySlots.push(null);
                }
            } else if (slots < this.slots.length)
                for (let i = this.slots.length - 1; i >= slots; i--)
                    for (const { id, rarity } of [this.slots.pop(), this.secondarySlots.pop()].filter(slot => slot !== null))
                        if (this.inventory[tiers[rarity].name][id]) this.inventory[tiers[rarity].name][id]++;
                        else this.inventory[tiers[rarity].name][id] = 1;

            if (this.body && !this.body.health.isDead) this.body.initSlots(slots);
        }

        this.levelProgress = this.level < 2 ? this.xp / xpForLevel(this.level) : (this.xp - xpForLevel(this.level - 1)) / (xpForLevel(this.level) - xpForLevel(this.level - 1));
    }

    grantOwnerPermissions() {
        const owners = (String(typeof Bun !== "undefined" && Bun.env.OWNER_DISCORD_IDS ? Bun.env.OWNER_DISCORD_IDS : Bun.env.ADMIN_OWNER_KEYS) || "").split(",").map(id => id.trim()).filter(Boolean);

        if (owners.includes(String(this.userId ?? ""))) {
            this.masterPermissions = Math.max(this.masterPermissions, 2);
            this.nameColor = "#F5D230";
            if (this.body) this.body.nameColor = "#F5D230";
            console.log(`Client ${this.id} (${this.username}) granted owner permissions.`);
        }
    }

    grantAdminPermissions() {
        const admins = (String(typeof Bun !== "undefined" && Bun.env.ADMIN_DISCORD_IDS ? Bun.env.ADMIN_DISCORD_IDS : Bun.env.ADMIN_KEYS) || "").split(",").map(id => id.trim()).filter(Boolean);

        if (admins.includes(String(this.userId ?? ""))) {
            this.masterPermissions = Math.max(this.masterPermissions, 1);

            this.nameColor = "#a2d1ff";
            if (this.body) this.body.nameColor = "#a2d1ff";

            console.log(`Client ${this.id} (${this.username}) granted admin permissions.`);
        }
    }

    get healthAdjustement() {
        return 40 + 5 * Math.pow(this.level, 1.5);
    }

    get bodyDamageAdjustment() {
        const base = 5 + 1 * Math.pow(this.level, 1.5);
        // Salt petals add their per-tier body contact damage bonus.
        const saltExtra = this.slots.reduce((acc, slot) => {
            if (!slot || slot.id <= 0) return acc;

            const config = petalConfigs.find(p => p.id === slot.id);
            return acc + (config?.tiers?.[slot.rarity ?? 0]?.bodyDamageBonus ?? 0);
        }, 0);
        return base + saltExtra;
    }

    get highestRarity() {
        let highest = 0;
        for (const slot of this.slots) {
            if (slot && slot.rarity > highest) {
                highest = slot.rarity;
            }
        }

        for (const slot of this.secondarySlots) {
            if (slot && slot.rarity > highest) {
                highest = slot.rarity;
            }
        }

        return highest;
    }

    /** @param {Drop} drop */
    pickupDrop(drop) {
        let amount = drop.amount ?? 1;
        const originalAmount = amount;

        const cloverIndex = petalConfigs.findIndex(petal => petal?.name === "Clover");

        let chance = 0;

        for (const slot of this.slots ?? []) {
            if (!slot || slot.id !== cloverIndex) continue;

            chance += petalConfigs[cloverIndex]
                ?.cloverTiers?.[slot.rarity]?.chance ?? 0;
        }

        if (chance > 0 && Math.random() < chance) {
            amount *= 2;

            const rarityName = tiers[drop.rarity]?.name ?? `Tier ${drop.rarity}`;
            const petalName = petalConfigs[drop.index]?.name ?? `Item ${drop.index}`;

            this.systemMessage(
                `Duped ${originalAmount} ${rarityName} ${petalName}.`,
                "#7CFC00"
            );
        }

        broadcastPetalPickup(
            this.username,
            petalConfigs[drop.index]?.name ?? `Item ${drop.index}`,
            drop.rarity,
            tiers[drop.rarity]?.name ?? `Tier ${drop.rarity}`,
            tiers[drop.rarity]?.color,
            amount
        );

        if (amount > 1) {
            const rarity = tiers[drop.rarity].name;

            if (!this.inventory[rarity][drop.index]) {
                this.inventory[rarity][drop.index] = 0;
            }

            this.inventory[rarity][drop.index] += amount;

            return true;
        }

        for (let i = 0; i < this.secondarySlots.length; i++) {
            if (!this.secondarySlots[i]) {
                this.secondarySlots[i] = {
                    id: drop.index,
                    rarity: drop.rarity
                };

                return true;
            }
        }

        const rarity = tiers[drop.rarity].name;

        if (!this.inventory[rarity][drop.index]) {
            this.inventory[rarity][drop.index] = 0;
        }

        this.inventory[rarity][drop.index] += 1;

        return true;
    }

    /**
     * @param {Reader} reader
     */
    onMessage(reader) {
        this.lastSeen = Date.now();

        switch (reader.getUint8()) {
            case SERVER_BOUND.PING:
                this.talk(CLIENT_BOUND.PONG);
                break;
            case SERVER_BOUND.VERIFY:
                if (this.verified) return this.kick("Already verified");

                this.username = reader.getStringUTF8();
                this.discordName = this.username;
                this.verified = true;
                console.log(`Client ${this.id} verified as ${this.username}`);

                const banLeft = accounts.banRemaining(this.userId);

                if (banLeft > 0) {
                    this.kick(`You are banned${banLeft === Infinity ? " permanently" : ` for ${formatDuration(banLeft)}`}.`);
                    return;
                }

                this.talk(CLIENT_BOUND.READY);
                this.sendRoom();
                state.sendTerrain(this.id);
                tiers.forEach(tier => {
                    this.inventory[tier.name] = {};
                    this.craftAttempts[tier.name] = {};
                });

                // restores the save behind this Discord id, must run after the inventory tiers are initialized
                accounts.attach(this);
                this.grantAdminPermissions();
                this.grantOwnerPermissions();

                const onlineCount = state.clients.size;

                state.clients.forEach(client => {
                    if (client !== this) client.systemMessage(`${this.username} has joined the game! (${onlineCount} players online)`, "#00f2ff");
                });

                this.systemMessage("Your progress is saved automatically.", "#00f2ff");

                if (this.userId === state.secretKey && this.masterPermissions < 1) this.nameColor = "#F5D230";

                state.playerCount++;

                if (state.useCraftingProtocol) {
                    this.talk(CLIENT_BOUND.CRAFT_INIT);
                }

                break;
            case SERVER_BOUND.SPAWN:
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                if (this.body && !this.body.health.isDead) {
                    return;
                }

                this.body = new Player(state.getPlayerSpawn(this));
                this.firstSpawn = false;
                this.body.name = this.username;
                this.body.nameColor = this.nameColor;
                this.body.client = this;
                this.body.health.set(this.healthAdjustement);
                this.body.damage = this.bodyDamageAdjustment;
                this.addXP(0)

                this.body.initSlots(this.slots.length);
                for (let i = 0; i < this.slots.length; i++) {
                    if (this.slots[i]) {
                        this.body.setSlot(i, this.slots[i].id, this.slots[i].rarity);
                    }
                }

                this.body.spawnInvincibility = true

                setTimeout(() => {
                    if (this.body) {
                        this.body.spawnInvincibility = false;
                    }
                }, 2 * 1000);

                if (state.isTDM) {
                    this.body.team = -this.team;
                }
                state.alivePlayers.push(this);
                break;
            case SERVER_BOUND.INPUTS: {
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                if (this.body === null) {
                    return;
                }

                const flags = reader.getUint8();

                if ((flags & 0x40) === 0x40 || (flags & 0x80) === 0x80) {
                    this.body.moveAngle = reader.getFloat32();
                    this.body.moveStrength = Math.min(1, Math.max(0, reader.getFloat32())) * this.body.speed;
                } else {
                    let up = (flags & 0x01) === 0x01,
                        left = (flags & 0x02) === 0x02,
                        down = (flags & 0x04) === 0x04,
                        right = (flags & 0x08) === 0x08;

                    let x = -left + right,
                        y = -up + down;

                    if (x === 0 && y === 0) {
                        this.body.moveStrength = 0;
                    } else {
                        this.body.moveAngle = Math.atan2(y, x);
                        this.body.moveStrength = this.body.speed;
                    }
                }

                this.body.attack = (flags & 0x10) === 0x10;
                this.body.defend = (flags & 0x20) === 0x20;
            } break;

            case SERVER_BOUND.CHANGE_LOADOUT: {
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                if (!this.body || this.body.health.isDead) {
                    return;
                }

                const moveeType = reader.getUint8();
                const moveeIndex = reader.getUint8();
                const moverType = reader.getUint8();
                const moverIndex = reader.getUint8();

                switch (moveeType) {
                    case 0: // Slots
                        if (moveeIndex < 0 || moveeIndex >= this.slots.length) {
                            return;
                        }

                        switch (moverType) {
                            case 0: // Slots
                                if (moverIndex < 0 || moverIndex >= this.slots.length) {
                                    return;
                                }

                                const temp = this.slots[moveeIndex];
                                this.slots[moveeIndex] = this.slots[moverIndex];
                                this.slots[moverIndex] = temp;

                                this.syncBodySlot(moveeIndex);
                                this.syncBodySlot(moverIndex);
                                break;
                            case 1: // Secondary slots
                                if (moverIndex < 0 || moverIndex >= this.secondarySlots.length) {
                                    return;
                                }

                                const temp2 = this.slots[moveeIndex];
                                this.slots[moveeIndex] = this.secondarySlots[moverIndex];
                                this.secondarySlots[moverIndex] = temp2;

                                this.syncBodySlot(moveeIndex);
                                break;
                        }
                        break;
                    case 1: // Secondary slots
                        if (moveeIndex < 0 || moveeIndex >= this.secondarySlots.length || this.secondarySlots[moveeIndex] === null) {
                            return;
                        }

                        switch (moverType) {
                            case 0: // Slots
                                if (moverIndex < 0 || moverIndex >= this.slots.length) {
                                    return;
                                }

                                const temp = this.slots[moverIndex];
                                this.slots[moverIndex] = this.secondarySlots[moveeIndex];
                                this.secondarySlots[moveeIndex] = temp;

                                this.syncBodySlot(moverIndex);
                                break;
                            case 1: // Secondary slots
                                if (moverIndex < 0 || moverIndex >= this.secondarySlots.length) {
                                    return;
                                }

                                const temp2 = this.secondarySlots[moveeIndex];
                                this.secondarySlots[moveeIndex] = this.secondarySlots[moverIndex];
                                this.secondarySlots[moverIndex] = temp2;
                                break;
                            /* case 2: // Destroy
                                this.addXP(Math.pow(this.secondarySlots[moveeIndex].rarity + 1, 2) * 2);
                                this.secondarySlots[moveeIndex] = null;
                                break;
                            */
                        }
                        break;
                }
            }
                if (this.body) {
                    this.body.initSlots(this.slots.length)
                }
                break;
            case SERVER_BOUND.INVENTORY_CHANGE_LOADOUT: {
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                if (!this.body || this.body.health.isDead) {
                    return;
                }

                let moveeIndex = reader.getUint8();
                let moveeRarity = reader.getUint8();
                let moverType = reader.getUint8();
                let moverIndex = reader.getUint8();
                let moverRarity = reader.getUint8();
                let moverPetalIndex = reader.getUint8();

                let inventoryRarity = tiers[moverRarity]?.name;

                switch (moverType) {
                    case 0: // Slots
                        if (moverIndex >= this.slots.length ||
                            !tiers[moveeRarity] ||
                            !this.inventory[tiers[moveeRarity].name]?.[moveeIndex]) return;

                        if (!this.slots[moverIndex]) {
                            if (moverPetalIndex !== 255) return;
                            this.slots[moverIndex] = {
                                id: moveeIndex,
                                rarity: moveeRarity
                            };
                            this.inventory[tiers[moveeRarity].name][moveeIndex]--;
                            this.syncBodySlot(moverIndex);
                            break;
                        }

                        if (this.slots[moverIndex].id !== moverPetalIndex ||
                            this.slots[moverIndex].rarity !== moverRarity) return;
                        if (!this.inventory[inventoryRarity][moverPetalIndex]) {
                            this.inventory[inventoryRarity][moverPetalIndex] = 0;
                        }
                        this.inventory[inventoryRarity][moverPetalIndex] += 1;

                        this.slots[moverIndex].id = moveeIndex;
                        this.slots[moverIndex].rarity = moveeRarity;
                        this.body.setSlot(moverIndex, this.slots[moverIndex].id, this.slots[moverIndex].rarity);

                        this.inventory[tiers[moveeRarity].name][moveeIndex]--;
                        break;
                    case 1: // Secondary slots
                        if (moverIndex >= this.secondarySlots.length || !tiers[moveeRarity] || !this.inventory[tiers[moveeRarity].name][moveeIndex]) return;
                        if (moverPetalIndex === 255 ? this.secondarySlots[moverIndex] : (this.secondarySlots[moverIndex]?.id !== moverPetalIndex || this.secondarySlots[moverIndex]?.rarity !== moverRarity)) return;
                        if (moverPetalIndex === 255) {
                            this.secondarySlots[moverIndex] = {
                                id: moveeIndex,
                                rarity: moveeRarity
                            };
                            this.inventory[tiers[moveeRarity].name][moveeIndex]--;
                            break;
                        }
                        if (!this.inventory[inventoryRarity][moverPetalIndex]) {
                            this.inventory[inventoryRarity][moverPetalIndex] = 0;
                        }
                        this.inventory[inventoryRarity][moverPetalIndex] += 1;

                        this.secondarySlots[moverIndex].id = moveeIndex;
                        this.secondarySlots[moverIndex].rarity = moveeRarity;

                        this.inventory[tiers[moveeRarity].name][moveeIndex]--;
                        break;
                    case 2: // Secondary slot into inventory
                        // A drag can arrive for a slot that is empty, or for an index
                        // past the end. Without this guard inventoryRarity is undefined
                        // and the next line throws on this.inventory[undefined].
                        if (moverIndex < 0 || moverIndex >= this.secondarySlots.length || this.secondarySlots[moverIndex] === null) return;

                        moverPetalIndex = this.secondarySlots[moverIndex].id;
                        inventoryRarity = tiers[this.secondarySlots[moverIndex].rarity]?.name;

                        if (!this.inventory[inventoryRarity]) return;
                        if (!this.inventory[inventoryRarity][moverPetalIndex]) {
                            this.inventory[inventoryRarity][moverPetalIndex] = 0;
                        }
                        this.inventory[inventoryRarity][moverPetalIndex] += 1;

                        this.secondarySlots[moverIndex] = null;
                        break;
                    case 3:
                        if (moverIndex >= this.slots.length || !this.slots[moverIndex]) return;
                        moverPetalIndex = this.slots[moverIndex].id;
                        inventoryRarity = tiers[this.slots[moverIndex].rarity]?.name;
                        if (!inventoryRarity) return;

                        if (!this.inventory[inventoryRarity][moverPetalIndex]) {
                            this.inventory[inventoryRarity][moverPetalIndex] = 0;
                        }
                        this.inventory[inventoryRarity][moverPetalIndex] += 1;

                        this.slots[moverIndex] = null;
                        this.syncBodySlot(moverIndex);
                        break;
                }
            }
                break;
            case SERVER_BOUND.DEV_CHEAT: {
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                if (this.masterPermissions < 2 || !this.body || this.body.health.isDead) {
                    return;
                }

                switch (reader.getUint8()) {
                    case DEV_CHEAT_IDS.TELEPORT: {
                        this.body.x += reader.getFloat32();
                        this.body.y += reader.getFloat32();
                    } break;
                    case DEV_CHEAT_IDS.GODMODE: {
                        this.body.setGodmode(!this.body._godmode);
                        console.log(`[gm] ${this.username} godmode ${this.body._godmode ? "on" : "off"} via dev-cheat`);
                    } break;
                    case DEV_CHEAT_IDS.CHANGE_TEAM: {
                        console.log(`[change-team] ${this.username} blocked CHANGE_TEAM`);
                    } break;
                    case DEV_CHEAT_IDS.SPAWN_MOB: {
                        const promiseID = reader.getUint32();
                        const index = reader.getUint8();
                        const rarity = reader.getUint8();

                        if (index < 0 || index >= petalConfigs.length) {
                            return this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                                promiseID: promiseID,
                                ok: false,
                                message: "Index out of range"
                            });
                        }

                        if (rarity < 0 || rarity >= tiers.length) {
                            return this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                                promiseID: promiseID,
                                ok: false,
                                message: "Rarity out of range"
                            });
                        }

                        const mob = new Mob(state.random());
                        mob.define(mobConfigs[index], rarity);
                        this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                            promiseID: promiseID,
                            ok: true,
                            mob: {
                                id: mob.id,
                                index: index,
                                rarity: rarity,
                                position: {
                                    x: mob.x,
                                    y: mob.y
                                }
                            }
                        });
                    } break;
                    case DEV_CHEAT_IDS.SET_PETAL: {
                        const promiseID = reader.getUint32();
                        const clientID = reader.getUint32();
                        const slotID = reader.getUint8();
                        const index = reader.getUint8();
                        const rarity = reader.getUint8();

                        const client = state.clients.get(clientID);
                        if (!client) {
                            return this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                                promiseID: promiseID,
                                ok: false,
                                message: "Client not found"
                            });
                        }

                        if (slotID < 0 || slotID >= client.slots.length) {
                            return this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                                promiseID: promiseID,
                                ok: false,
                                message: "Slot not found"
                            });
                        }

                        if (index < 0 || index >= petalConfigs.length) {
                            return this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                                promiseID: promiseID,
                                ok: false,
                                message: "Index out of range"
                            });
                        }

                        if (rarity < 0 || rarity >= tiers.length) {
                            return this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                                promiseID: promiseID,
                                ok: false,
                                message: "Rarity out of range"
                            });
                        }

                        client.slots[slotID] = { id: index, rarity };

                        if (client.body) {
                            client.body.setSlot(slotID, index, rarity);
                        }

                        this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                            promiseID: promiseID,
                            ok: true,
                            message: "Petal set"
                        });
                    } break;
                    case DEV_CHEAT_IDS.SET_XP: {
                        const promiseID = reader.getUint32();
                        const clientID = reader.getUint32();
                        const xp = reader.getUint32();

                        const client = state.clients.get(clientID);
                        if (!client) {
                            return this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                                promiseID: promiseID,
                                ok: false,
                                message: "Client not found"
                            });
                        }

                        client.addXP(xp - client.xp);
                        this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                            promiseID: promiseID,
                            ok: true,
                            message: "XP set"
                        });
                    } break;
                    case DEV_CHEAT_IDS.INFO_DUMP: {
                        this.talk(CLIENT_BOUND.JSON_MESSAGE, {
                            promiseID: reader.getUint32(),
                            ok: true,
                            entitiesSize: state.entities.size,
                            clients: Array.from(state.clients.values()).map(client => ({
                                id: client.id,
                                username: client.username,
                                verified: client.verified,
                                masterPermissions: client.masterPermissions,
                                team: client.team,
                                level: client.level,
                                xp: client.xp
                            })),
                            key: state.secretKey
                        });
                    } break;
                    case DEV_CHEAT_IDS.TITLE: {
                        const text = reader.getStringUTF8();
                        const color = reader.getStringUTF8();
                        const duration = reader.getFloat32();

                        Client.broadcastTitle(text, color, duration);
                    } break;
                }
            } break;
            case SERVER_BOUND.CHAT_MESSAGE: {
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                let message = reader.getStringUTF8();
                let squadOnly = false;

                if (message.startsWith("/squad")) {
                    const squad = inSquad(this);

                    if (!squad) {
                        return this.systemMessage("You are not in any squad.", "#ff5555");
                    }

                    if (message.length === 6 || !message.slice(6).trim()) {
                        return this.systemMessage("Usage: /squad [msg]", "#ffaa00");
                    }

                    message = message.slice(6).trim();
                    squadOnly = true;
                } else if (Trade.handleCommand(this, message)) {
                    return;
                }

                const mutedLeft = accounts.muteRemaining(this.userId);

                if (mutedLeft > 0) {
                    this.systemMessage(`You're muted. ${mutedLeft === Infinity ? "This mute is permanent." : `Muted for ${formatDuration(mutedLeft)} more.`}`, "#ff5555");
                    return;
                }

                // Owners bypass every chat filter: the regex, spam and slur checks
                // below all return early for them, so nothing they type is blocked.
                if (this.masterPermissions < 2) {
                    if (!/^[\w\s,.!?'"@#%^&*()_\-+=:;<>\/\\|[\]{}~`\u00A0-\uFFFF]{1,128}$/.test(message)) {
                        this.systemMessage("That message is too long or contains invalid characters.", "#CACA22");
                        this.frownyMessages++;

                        if (this.frownyMessages >= 5) {
                            this.kick("Abusing chat");
                        }
                        return;
                    }
                }

                if (message.startsWith("/")) {
                    const parts = message.trim().split(/\s+/);
                    const cmd = parts[0].toLowerCase();

                    if (!VALID_COMMANDS.has(cmd)) {
                        this.systemMessage("Unknown command. Please read /help", "#ff5555");
                        return;
                    }

                    this.lastChat = performance.now();
                    this.handleCommand(message);
                    return;
                }

                const isSpam = text => {
                    if (text.length < 10) return false;

                    if (/(.)\1{5,}/.test(text)) return true;

                    const words = text.toLowerCase().split(/\s+/);
                    const counts = {};
                    for (const word of words) {
                        counts[word] = (counts[word] || 0) + 1;
                        if (counts[word] > 3) return true;
                    }

                    return false;
                };

                if (this.masterPermissions < 2) {
                    if (isSpam(message)) {
                        this.systemMessage("Please refrain from spamming.", "#22CACA");
                        this.frownyMessages++;

                        if (this.frownyMessages >= 5) {
                            this.kick("Abusing chat");
                        }
                        return;
                    }

                    if (tripsFilter(message)) {
                        this.systemMessage("Please refrain from saying slurs.", "#CA2222");
                        this.frownyMessages++;

                        if (this.frownyMessages >= 5) {
                            this.kick("Abusing chat");
                        }
                        return;
                    }
                }

                if (performance.now() - this.lastChat < 500) {
                    this.systemMessage("You're chatting too fast.", "#22CACA");
                    return;
                }

                this.lastChat = performance.now();

                const squad = inSquad(this);

                if (squadOnly) {
                    if (!squad) {
                        this.systemMessage("You are not in any squad.", "#ff5555");
                        return;
                    }

                    for (const memberId of squad.members) {
                        const client = clientByUserId(memberId);

                        if (client) {
                            client.chatMessage("[Squad] " + this.username, message, "#fda9ef");
                        }
                    }
                } else {
                    state.clients.forEach(c => {
                        c.chatMessage(
                            this.username,
                            message,
                            this.nameColor
                        );
                    });
                }
            } break;
            case SERVER_BOUND.TRADE_ACTION:
                if (!this.verified) {
                    return this.kick("Not verified");
                }

                Trade.handleAction(this, reader.getStringUTF8());
                break;
            case SERVER_BOUND.CRAFT_REQUEST:
                if (!state.useCraftingProtocol) {
                    return this.systemMessage("Error: This lobby has crafting disabled!", colors.legendary);
                }

                // Craft request data should be in the following order: Rarity, Petal ID, Amount.
                const craftResult = craftManager.handleCraftRequest(this, reader.getUint8(), reader.getUint8(), reader.getUint32());

                // The client renders its own result panel, but the lobby wide announce
                // still has to come from the server.
                if (craftResult) {
                    accounts.saveClient(this);
                    announceCraft(this, craftResult);
                    this.syncInventoryExact();
                }
                break;
        }
    }

    handleCommand(e) {
        const commandCheck = cmd => e.toLowerCase().startsWith(cmd);
        const requirePermission = (level) => {
            if (this.masterPermissions < level) {
                this.systemMessage("You are not allowed to run this command.", "#ff5555");
                return false;
            }

            return true;
        };

        const requireAdmin = () => requirePermission(1);
        const requireOwner = () => requirePermission(2);

        // help
        if (commandCheck("/help") || commandCheck("/cmd") || commandCheck("/commands")) {
            [
                "Note: [text] indicates required, <text> indicates optional.",
                "/mobinfo [rarity] [mob name] - Shows health, damage and armor of the specified mob and rarity.",
                "/petalinfo [rarity] [petal name] - Preview the stats of the specified petal and rarity.",
                "/info [rarity] [gemstone] - Shows gemstone details (ruby, emerald, diamond, uranium, amuletoffire).",
                "/drops [rarity name] [mob name] - Shows the drop chances for the specified rarity and mob.",
                "/rarities - Shows all rarities.",
                "/craft [rarity] <petal> <amount> - Spends 5 of the same petal to roll for 1 petal of the next rarity. Amount defaults to everything you own of that petal.",
                "/pity <rarity> <petal> - Shows the craft chance of every rarity and how much pity each failure adds.",
                "/online - Shows all currently online players.",
                "/die - Kills you.",
                "/deleteaccount - This deletes your account completely; please read the warning and do not let others influence you.",
                "/trade [player] - Trade petals with another player.",
                "/block [player] - Prevents the selected player from sending messages and trading to you.",
                "/xp - Shows your current xp and required xp for next level.",
                "/disableannouncements - Disables all in-game announcements for you only. (alias /da )",
                "/infocommands - Shows all related commands that give info of something.",
                "/sinfo - Shows all squad commands.",
                "/admincommands - Shows all admin commands."
            ].forEach(cmd => this.systemMessage(cmd, "#ffe65d"));
            return;
        }

        // /online
        if (commandCheck("/online")) {
            const online = [...state.clients.values()].filter(client => client.verified);

            const pageNumber = Math.max(1, Math.floor(Number(e.trim().split(/\s+/)[1]) || 1));
            const pageSize = 20;
            const start = (pageNumber - 1) * pageSize;
            const page = online.slice(start, start + pageSize);

            this.systemMessage(`Online players (${online.length}):`, "#00f2ff");
            for (const client of page) {
                this.systemMessage(`- ${client.username} (ID: ${client.id})`, "#ffffff");
            }
            if (pageNumber > 1) {
                this.systemMessage(`Page ${pageNumber} of ${Math.ceil(online.length / pageSize) || 1}.`, "#00f2ff");
            }
            return;
        }

        // /account
        if (commandCheck("/account")) {
            (async () => {
                if (!requireOwner()) return;

                if (!this.userId) {
                    this.systemMessage("Guests cannot use this command.", "#ff5555");
                    return;
                }

                const arg = e.trim().split(/\s+/)[1]?.toLowerCase();
                const current = this.accountProfile === "player" ? "player" : "owner";

                if (!arg) {
                    this.systemMessage(`Current account: ${current}. Next login: ${accounts.activeProfile(this.userId)}.`, "#00f2ff");
                    this.systemMessage("Usage: /account owner|player - switches the account loaded on the next connection. Progress is not shared.", "#00f2ff");
                    return;
                }

                if (arg !== "owner" && arg !== "player") {
                    this.systemMessage("Usage: /account owner|player", "#ff5555");
                    return;
                }

                // store the session that is ending before the selection changes
                accounts.saveClient(this);

                if (!accounts.setActiveProfile(this.userId, arg)) {
                    this.systemMessage("Failed to switch account.", "#ff5555");
                    return;
                }

                await accounts.persist();

                if (arg === current) {
                    this.systemMessage(`The ${arg} account is already loaded.`, "#00f2ff");
                    return;
                }

                this.systemMessage(`Account switched to ${arg}. Reconnect to load it.`, "#55ff55");
            })();
            return;
        }

        // info help
        if (commandCheck("/infocommands")) {
            [
                "Note: [text] indicates required, <text> indicates optional.",
                "/mobinfo [rarity] [mob name] - Shows health, damage and armor of the specified mob and rarity.",
                "/petalinfo [rarity] [petal name] - Preview the stats of the specified petal and rarity.",
                "/info [rarity] [gemstone] - Shows gemstone details (ruby, emerald, diamond, uranium, amuletoffire).",
                "/drops [rarity name] [mob name] - Shows the drop chances for the specified rarity and mob.",
                "/rarities - Shows all rarities."
            ].forEach(cmd => this.systemMessage(cmd, "#ffe65d"));
            return;
        }

        // squad help
        if (commandCheck("/sinfo")) {
            [
                "Squads will give shared loot and xp rewards to the members inside the squad.",
                "Note: [text] indicates required, <text> indicates optional.",
                "/createsquad [name] - Creates a squad. Squad loot is shared by damage.",
                "/joinsquad [name] - Joins a squad. Your level must be within 20 of the owner's if it's not a public squad.",
                "/leavesquad - Leaves your squad. The owner disbands it instead.",
                "/memberlist - Lists squad members.",
                "/publicsquads - Lists all available public squads.",
                "/findpublicsquad - Join randomly to any available squad, either matching level requirements or public ones.",
                "/kicksquad [memberID] - Kicks a member. Owner only.",
                "/bansquad [memberID] - Bans a member. Owner only.",
                "/transfersquad [memberID] - Transfers ownership. Owner only.",
                "/unbansquad [userID] - Unbans a user. Owner only.",
                "/setsquadpublic - Lets everyone join your squad regardless the level requirements. Owner only.",
                "/setsquadprivate - Hides your squad, only people who match the level requirements can join. Owner only."
            ].forEach(cmd => this.systemMessage(cmd, "#55ccff"));
            return;
        }

        // admin help
        if (commandCheck("/admincommands")) {
            const commands = [
                "Note: [text] indicates required, <text> indicates optional.",
                "/saveall - Saves all accounts.",
                "/online <page-number> - Shows all players ID of a page.",
                "/kick [username|username-index|id] <reason> - Kicks the selected player.",
                "/mute [username|username-index|id] - Mutes the selected player (infinite duration, only works with logged in users).",
                "/unmute [username|username-index|id] - Unmutes the selected player.",
                "/allmuteguest - Mutes all guests.",
                "/allunmuteguest - Unmutes all guests.",
                "/ban [username|username-index|id] <reason> - Bans the selected player. Note: Since i cant do ip bans, it blacklists the user and the banned person account if logged in, plus the UUID, i recommend to only use in severe cases like not stopping breaking the rules.",
                "/rooms - Shows all active rooms.",
                "/deleteroom [roomID] - Deletes the specified room.",
                "/roominfo [roomID] - Shows all the data of the specified room."
            ];

            if (this.masterPermissions >= 2) {
                commands.splice(1, 0, "/killall [rarity] <mobname> - Kills all the mobs of the specified rarity and mob. Admin+ only.");
            }

            commands.forEach(cmd => this.systemMessage(cmd, "#b570ff"));
            return;
        }

        // /createsquad
        if (commandCheck("/createsquad")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5555");
                return;
            }

            const name = e.substring(13).trim();

            if (!name) {
                this.systemMessage("Usage: /createsquad [name]", "#ffaa00");
                return;
            }

            if (inSquad(this)) {
                this.systemMessage("You are already in a squad.", "#ff5555");
                return;
            }

            if (SQUADS.has(name)) {
                this.systemMessage("Squad already exists.", "#ff5555");
                return;
            }

            const uid = getUserId(this);
            const lvl = getPlayerLevel(this);

            const squad = {
                name,
                ownerId: uid,
                ownerName: this.username,
                levelRequirement: lvl,
                members: new Set([uid]),
                startVotes: new Set(),
                isPublic: false
            };

            SQUADS.set(name, squad);

            this.systemMessage(`Squad "${name}" created.`, "#55ff55");
            sendSquadUpdate(squad);
            return;
        }

        // /setsquadpublic
        if (commandCheck("/setsquadpublic")) {
            const squad = inSquad(this);

            if (!squad) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            if (getUserId(this) !== squad.ownerId) {
                this.systemMessage("Only the squad owner can use this command.", "#ff5555");
                return;
            }

            if (squad.isPublic) {
                this.systemMessage("Your squad is already public.", "#ffaa00");
                return;
            }

            squad.isPublic = true;
            squadBroadcast(squad, "Squad is now public.", "#55ff55");
            sendSquadUpdate(squad);
            return;
        }

        // /setsquadprivate
        if (commandCheck("/setsquadprivate")) {
            const squad = inSquad(this);

            if (!squad) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            if (getUserId(this) !== squad.ownerId) {
                this.systemMessage("Only the squad owner can use this command.", "#ff5555");
                return;
            }

            if (!squad.isPublic) {
                this.systemMessage("Your squad is already private.", "#ffaa00");
                return;
            }

            squad.isPublic = false;
            squadBroadcast(squad, "Squad is now private.", "#ffaa00");
            sendSquadUpdate(squad);
            return;
        }

        // /findpublicsquad
        if (commandCheck("/findpublicsquad")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5555");
                return;
            }

            if (inSquad(this)) {
                this.systemMessage("You are already in a squad.", "#ff5555");
                return;
            }

            const availableSquads = [...SQUADS.values()]
                .filter(squad => {
                    if (!squad.isPublic) return false;

                    validateSquadMembers(squad);

                    if (squad.members.size >= SQUAD_MAX_MEMBERS && this.masterPermissions < 2) return false;
                    if (squad.blacklistedMembers?.has(getUserId(this))) return false;

                    return true;
                })
                .sort((a, b) => b.members.size - a.members.size);

            const squad = availableSquads[0];

            if (!squad) {
                this.systemMessage("No available public squads found.", "#ff5555");
                return;
            }

            squad.startVotes?.clear();
            squad.members.add(getUserId(this));

            squadBroadcast(squad, `${this.username} joined the squad.`, "#55ff55");
            sendSquadUpdate(squad);
            return;
        }

        // /publicsquads
        if (commandCheck("/publicsquads")) {
            const availableSquads = [...SQUADS.values()]
                .filter(squad => {
                    if (!squad.isPublic) return false;

                    validateSquadMembers(squad);

                    return squad.members.size < SQUAD_MAX_MEMBERS;
                });

            if (!availableSquads.length) {
                this.systemMessage("No available public squads.", "#ffaa00");
                return;
            }

            this.systemMessage("Available public squads:", "#55ccff");

            for (const squad of availableSquads) {
                this.systemMessage(`- ${squad.name} (${squad.members.size}/${SQUAD_MAX_MEMBERS})`, "#55ff55");
            }

            return;
        }

        // /joinsquad
        if (commandCheck("/joinsquad")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5555");
                return;
            }

            const name = e.substring(11).trim();

            if (!name) {
                this.systemMessage("Usage: /joinsquad [name]", "#ffaa00");
                return;
            }

            const squad = SQUADS.get(name);

            if (!squad) {
                this.systemMessage("Squad not found.", "#ff5555");
                return;
            }

            if (inSquad(this) === squad) {
                this.systemMessage("You are already in this squad.", "#ff5555");
                return;
            }

            if (inSquad(this)) {
                this.systemMessage("You are already in another squad.", "#ff5555");
                return;
            }

            validateSquadMembers(squad);

            if (squad.blacklistedMembers?.has(getUserId(this))) {
                this.systemMessage("You are banned from this squad.", "#ff5555");
                return;
            }

            // owners may push the squad past the cap, the memberlist shows the real count
            if (squad.members.size >= SQUAD_MAX_MEMBERS && this.masterPermissions < 2) {
                this.systemMessage(`Squad is full. (${SQUAD_MAX_MEMBERS}/${SQUAD_MAX_MEMBERS})`, "#ff5555");
                return;
            }

            if (!squad.isPublic) {
                const ownerLevel = squad.levelRequirement;
                const min = ownerLevel - SQUAD_LEVEL_RANGE;
                const max = ownerLevel + SQUAD_LEVEL_RANGE;

                const myLevel = getPlayerLevel(this);

                // Owners bypass the squad level restriction.
                if (this.masterPermissions < 2 && (myLevel < min || myLevel > max)) {
                    this.systemMessage(`Not enough Level. Required ${ownerLevel} ${min}-${max}.`, "#ff5555");
                    return;
                }
            }

            squad.startVotes?.clear();
            squad.members.add(getUserId(this));

            squadBroadcast(squad, `${this.username} joined the squad.`, "#55ff55");
            sendSquadUpdate(squad);
            return;
        }

        // /leavesquad
        if (commandCheck("/leavesquad")) {
            if (!inSquad(this)) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            inSquad(this).startVotes?.clear();
            handleSquadLeave(this, "Owner left.");
            return;
        }

        // /kicksquad
        if (commandCheck("/kicksquad")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5555");
                return;
            }

            const arg = e.substring(10).trim();

            if (!arg) {
                this.systemMessage("Usage: /kicksquad [memberID]", "#ffaa00");
                return;
            }

            const squad = inSquad(this);

            if (!squad) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            if (getUserId(this) !== squad.ownerId) {
                this.systemMessage("Only the squad owner can use this command.", "#ff5555");
                return;
            }

            const target = state.clients.get(parseInt(arg));

            if (!target) {
                this.systemMessage("Player not found.", "#ff5555");
                return;
            }

            const targetUserId = getUserId(target);

            if (!targetUserId || !squad.members.has(targetUserId)) {
                this.systemMessage("That player is not in your squad.", "#ff5555");
                return;
            }

            if (targetUserId === squad.ownerId) {
                this.systemMessage("You cannot kick yourself. If u want to leave /leavesquad", "#ff5555");
                return;
            }

            squad.startVotes?.clear();
            squad.members.delete(targetUserId);

            target.systemMessage("You were kicked from the squad.", "#ff5555");
            squadBroadcast(squad, `${target.username} left squad.`, "#ffaa00");
            sendNoSquad(target);
            sendSquadUpdate(squad);
            return;
        }

        // /bansquad
        if (commandCheck("/bansquad")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5555");
                return;
            }

            const arg = e.substring(9).trim();

            if (!arg) {
                this.systemMessage("Usage: /bansquad [playerID]", "#ffaa00");
                return;
            }

            const squad = inSquad(this);

            if (!squad) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            if (getUserId(this) !== squad.ownerId) {
                this.systemMessage("Only the squad owner can use this command.", "#ff5555");
                return;
            }

            const target = state.clients.get(parseInt(arg));

            if (!target) {
                this.systemMessage("Player not found.", "#ff5555");
                return;
            }

            const targetUserId = getUserId(target);

            if (!targetUserId) {
                this.systemMessage("Cannot blacklist guests.", "#ff5555");
                return;
            }

            if (targetUserId === squad.ownerId) {
                this.systemMessage("You cannot ban yourself.", "#ff5555");
                return;
            }

            squad.blacklistedMembers ??= new Set();

            if (squad.blacklistedMembers.has(targetUserId)) {
                this.systemMessage("That player is already blacklisted.", "#ff5555");
                return;
            }

            squad.startVotes?.clear();

            squad.blacklistedMembers.add(targetUserId);

            const wasMember = squad.members.has(targetUserId);

            if (wasMember) {
                squad.members.delete(targetUserId);
                sendNoSquad(target);
            }

            target.systemMessage("You were blacklisted from the squad.", "#ff5555");

            squadBroadcast(
                squad,
                wasMember
                    ? `${target.username} was banned from the squad.`
                    : `${target.username} was blacklisted from joining the squad.`,
                "#ff5555"
            );

            if (wasMember) {
                sendSquadUpdate(squad);
            }

            return;
        }

        // /unbansquad
        if (commandCheck("/unbansquad")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5555");
                return;
            }

            const arg = e.substring(11).trim();

            if (!arg) {
                this.systemMessage("Usage: /unbansquad [userID]", "#ffaa00");
                return;
            }

            const squad = inSquad(this);

            if (!squad) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            if (getUserId(this) !== squad.ownerId) {
                this.systemMessage("Only the squad owner can use this command.", "#ff5555");
                return;
            }

            const target = state.clients.get(parseInt(arg));

            if (!target) {
                this.systemMessage("Player not found.", "#ff5555");
                return;
            }

            const targetUserId = getUserId(target);

            if (!squad.blacklistedMembers?.has(targetUserId)) {
                this.systemMessage("That user is not banned.", "#ff5555");
                return;
            }

            squad.blacklistedMembers.delete(targetUserId);

            this.systemMessage(`${target.username} has been unbanned from the squad.`, "#55ff55");
            return;
        }

        // /memberlist
        if (commandCheck("/memberlist")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5e5e");
                return;
            }

            const squad = inSquad(this);

            if (!squad) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            const members = [];

            for (const userId of squad.members) {
                const online = clientByUserId(userId);

                if (online) {
                    members.push({
                        userId,
                        id: online.id,
                        username: online.username,
                        level: online.level,
                        online: true
                    });
                } else {
                    members.push({
                        userId,
                        id: "-",
                        username: "Offline Member",
                        level: "-",
                        online: false
                    });
                }
            }

            this.systemMessage(`Squad Members (${members.length}/${SQUAD_MAX_MEMBERS}) - ${squad.name}:`, "#5ef7ff");

            for (const member of members) {
                const isOwner = member.userId === squad.ownerId;

                this.systemMessage(
                    `• ${member.username}${isOwner ? " [Owner]" : ""} (ID: ${member.id}) | Level: ${member.level}`,
                    isOwner ? "#ffdd45" : "#ffffff"
                );
            }

            return;
        }

        // /transfersquad
        if (commandCheck("/transfersquad")) {
            if (!this.userId) {
                this.systemMessage("Guests cannot use this command.", "#ff5555");
                return;
            }

            const arg = e.substring(14).trim();

            if (!arg) {
                this.systemMessage("Usage: /transfersquad [memberID]", "#ffaa00");
                return;
            }

            const squad = inSquad(this);

            if (!squad) {
                this.systemMessage("You are not in a squad.", "#ff5555");
                return;
            }

            validateSquadMembers(squad);

            if (getUserId(this) !== squad.ownerId) {
                this.systemMessage("Only the squad owner can use this command.", "#ff5555");
                return;
            }

            const target = state.clients.get(parseInt(arg));

            if (!target) {
                this.systemMessage("Player not found.", "#ff5555");
                return;
            }

            const targetUserId = getUserId(target);

            if (!targetUserId || !squad.members.has(targetUserId)) {
                this.systemMessage("That player is not in your squad.", "#ff5555");
                return;
            }

            if (targetUserId === squad.ownerId) {
                this.systemMessage("That player is already the owner.", "#ff5555");
                return;
            }

            squad.startVotes?.clear();
            squad.ownerId = targetUserId;
            squad.ownerName = target.username;

            target.systemMessage("You are now the squad owner.", "#55ff55");
            squadBroadcast(squad, `${target.username} is now the squad owner.`, "#55ff55");
            return;
        }

        // /kick
        if (commandCheck("/kick")) {
            if (!requireAdmin()) return;

            const args = e.slice(5).trim().split(/\s+/).filter(Boolean);

            if (args.length < 1) {
                this.systemMessage("Usage: /kick [player]", "#ffaa00");
                return;
            }

            const [playerName] = args;
            const target = findTargetClient(playerName);

            if (!target) {
                this.systemMessage(`Player "${playerName}" is not online.`, "#ff5555");
                return;
            }

            if (target.masterPermissions >= this.masterPermissions) {
                this.systemMessage(`You cannot kick ${target.username}.`, "#ff5555");
                return;
            }

            const name = target.username;
            target.kick(`Kicked by ${this.username}`);
            this.systemMessage(`Kicked ${name}.`, "#55ff55");
            return;
        }

        // /mute
        if (commandCheck("/mute")) {
            (async () => {
                if (!requireAdmin()) return;

                const args = e.slice(5).trim().split(/\s+/).filter(Boolean);

                if (args.length < 2) {
                    this.systemMessage("Usage: /mute [player] [seconds]", "#ffaa00");
                    return;
                }

                const [playerName, durationArg] = args;
                const target = resolveModerationTarget(playerName);

                if (!target) {
                    this.systemMessage(`Player "${playerName}" is not online and has no ban/mute on record.`, "#ff5555");
                    return;
                }

                if (target.client && target.client.masterPermissions >= this.masterPermissions) {
                    this.systemMessage(`You cannot mute ${target.client.username}.`, "#ff5555");
                    return;
                }

                const result = await accounts.mute(target.discordId, durationArg, target.playerName);

                if (!result.ok) {
                    this.systemMessage(result.error, "#ff5555");
                    return;
                }

                const when = result.duration === Infinity ? "permanently" : `for ${formatDuration(result.duration * 1000)}`;
                target.client?.systemMessage(`You have been muted ${when}.`, "#ff5555");
                this.systemMessage(`Muted ${target.playerName} ${when}.`, "#55ff55");
            })();

            return;
        }

        // /unmute all
        if (commandCheck("/unmuteall")) {
            (async () => {
                if (!requireOwner()) return;

                const result = await accounts.unmuteAll();

                if (!result.ok) {
                    this.systemMessage(result.error, "#ff5555");
                    return;
                }

                this.systemMessage("All players have been unmuted.", "#55ff55");
            })();

            return;
        }

        // /mute all
        if (commandCheck("/muteall")) {
            (async () => {
                if (!requireOwner()) return;

                const ownerUserId = getUserId(this);
                const result = await accounts.muteAll(ownerUserId);

                if (!result.ok) {
                    this.systemMessage(result.error, "#ff5555");
                    return;
                }

                this.systemMessage("All players have been muted.", "#ff5555");
            })();

            return;
        }

        // /unmute
        if (commandCheck("/unmute")) {
            (async () => {
                if (!requireAdmin()) return;

                const args = e.slice(7).trim().split(/\s+/).filter(Boolean);

                if (args.length < 1) {
                    this.systemMessage("Usage: /unmute [player]", "#ffaa00");
                    return;
                }

                const [playerName] = args;
                const target = resolveModerationTarget(playerName);

                if (!target) {
                    this.systemMessage(`Player "${playerName}" not found.`, "#ff5555");
                    return;
                }

                const result = await accounts.unmute(target.discordId);

                if (!result.ok) {
                    this.systemMessage(result.error, "#ff5555");
                    return;
                }

                target.client?.systemMessage("You have been unmuted.", "#55ff55");
                this.systemMessage(`Unmuted ${target.playerName}.`, "#55ff55");
            })();

            return;
        }

        // /mute
        if (commandCheck("/mute")) {
            (async () => {
                if (!requireAdmin()) return;

                const args = e.slice(5).trim().split(/\s+/).filter(Boolean);

                if (args.length < 2) {
                    this.systemMessage("Usage: /mute [player] [seconds]", "#ffaa00");
                    return;
                }

                const [playerName, durationArg] = args;
                const target = resolveModerationTarget(playerName);

                if (!target) {
                    this.systemMessage(`Player "${playerName}" is not online and has no ban/mute on record.`, "#ff5555");
                    return;
                }

                if (target.client && target.client.masterPermissions >= this.masterPermissions) {
                    this.systemMessage(`You cannot mute ${target.client.username}.`, "#ff5555");
                    return;
                }

                const result = await accounts.mute(target.discordId, durationArg, target.playerName);

                if (!result.ok) {
                    this.systemMessage(result.error, "#ff5555");
                    return;
                }

                const when = result.duration === Infinity ? "permanently" : `for ${formatDuration(result.duration * 1000)}`;
                target.client?.systemMessage(`You have been muted ${when}.`, "#ff5555");
                this.systemMessage(`Muted ${target.playerName} ${when}.`, "#55ff55");
            })();

            return;
        }

        // /ban
        if (commandCheck("/ban")) {
            (async () => {
                if (!requireAdmin()) return;

                const args = e.slice(4).trim().split(/\s+/).filter(Boolean);

                if (args.length < 2) {
                    this.systemMessage("Usage: /ban [player] [seconds]", "#ffaa00");
                    return;
                }

                const [playerName, durationArg] = args;
                const target = findTargetClient(playerName);

                if (target?.masterPermissions >= this.masterPermissions && target !== this) {
                    this.systemMessage(`You cannot ban ${target.username}.`, "#ff5555");
                    return;
                }

                // banned players can act offline: look for an existing punishment record first, otherwise only target online players
                const resolved = resolveModerationTarget(playerName);

                if (!resolved) {
                    this.systemMessage(`Player "${playerName}" is not online and has no ban on record.`, "#ff5555");
                    return;
                }

                const result = await accounts.ban(resolved.discordId, durationArg, resolved.playerName);

                if (!result.ok) {
                    this.systemMessage(result.error, "#ff5555");
                    return;
                }

                const reason = result.duration === Infinity ? "permanently" : `for ${formatDuration(result.duration * 1000)}`;

                if (target) target.kick(`Banned ${reason} by ${this.username}`);

                this.systemMessage(`Banned ${resolved.playerName} ${reason}.`, "#55ff55");
            })();

            return;
        }

        // /deleteaccount
        if (commandCheck("/deleteaccount")) {
            const now = Date.now();

            if (now > this.deleteAccountConfirmUntil) {
                this.deleteAccountConfirmUntil = now + 30000;

                this.systemMessage(
                    "WARNING: This will permanently delete your account, including ALL progress, inventory, and saved data. Type /deleteaccount again within 30 seconds to confirm.",
                    "#ff5555"
                );

                return;
            }

            const discordId = String(this.userId ?? "");

            if (!discordId) {
                this.systemMessage("Unable to identify your account.", "#ff5555");
                return;
            }

            // Find every active session belonging to this Discord account
            const sessions = [...state.clients.values()].filter(
                client => String(client.userId ?? "") === discordId
            );

            // Mark all sessions before kicking to prevent onClose() from saving
            for (const client of sessions) {
                client.deletingAccount = true;
                client.deleteAccountConfirmUntil = 0;
            }

            // Kick every session first
            for (const client of sessions) {
                client.kick("Your account has been permanently deleted.");
            }

            // Delete and persist both account profiles
            accounts.deleteAccount(discordId).catch(err => {
                console.error("[Accounts] Account deletion failed:", err);
            });

            return;
        }

        // /block
        if (commandCheck("/block")) {
            const playerName = e.slice(6).trim();

            if (!playerName) {
                this.systemMessage("Usage: /block [player]", "#ffaa00");
                return;
            }

            const target = findTargetClient(playerName);

            if (!target) {
                this.systemMessage(`Player "${playerName}" is not online.`, "#ff5555");
                return;
            }

            if (target === this) {
                this.systemMessage("You cannot block yourself.", "#ff5555");
                return;
            }

            const discordId = String(target.userId ?? "");

            if (!discordId) {
                this.systemMessage("This player doesn't have a valid Discord ID.", "#ff5555");
                return;
            }

            if (this.blockedUsers.has(discordId)) {
                this.blockedUsers.delete(discordId);
                this.systemMessage(`Unblocked ${target.username}.`, "#55ff55");
            } else {
                this.blockedUsers.add(discordId);
                this.systemMessage(`Blocked ${target.username}.`, "#55ff55");
            }

            return;
        }

        // /unban
        if (commandCheck("/unban")) {
            (async () => {
                if (!requireAdmin()) return;

                const args = e.slice(6).trim().split(/\s+/).filter(Boolean);

                if (args.length < 1) {
                    this.systemMessage("Usage: /unban [player]", "#ffaa00");
                    return;
                }

                const [playerName] = args;
                const target = resolveModerationTarget(playerName);

                if (!target) {
                    this.systemMessage(`Player "${playerName}" has no ban on record.`, "#ff5555");
                    return;
                }

                const result = await accounts.unban(target.discordId);

                if (!result.ok) {
                    this.systemMessage(result.error, "#ff5555");
                    return;
                }

                this.systemMessage(`Unbanned ${target.playerName}.`, "#55ff55");
            })();

            return;
        }

        // /saveall
        if (commandCheck("/saveall")) {
            if (!requireAdmin()) return;

            (async () => {
                let count = 0;
                for (const client of state.clients.values()) {
                    if (!client?.verified) continue;
                    if (!client.deletingAccount) {
                        Accounts.saveClient(client);
                    }
                    count++;
                }

                // wait for the writes: reporting success before the file is on disk is how a
                // broken save path looks like a working one
                try {
                    await accounts.flush();
                    this.systemMessage(`Saved ${count} account${count === 1 ? "" : "s"}.`, "#55ff55");
                } catch (err) {
                    console.warn("[saveall] failed:", err);
                    this.systemMessage(`Save failed: ${err?.message || err}`, "#ff5555");
                }
            })();

            return;
        }

        // set xp
        if (commandCheck("/setxp")) {

            if (!requireOwner()) return;

            const args = e.substring(6)
                .trim()
                .split(/\s+/)
                .filter(Boolean);

            if (args.length < 2) {
                this.systemMessage(
                    "Usage: /setxp [clientID] [xp]",
                    "#ffaa00"
                );
                return;
            }

            const targetPart = args.shift();

            const targets = [];

            if (
                targetPart.startsWith("[") &&
                targetPart.endsWith("]")
            ) {

                const entries = targetPart
                    .slice(1, -1)
                    .split(",")
                    .map(v => v.trim())
                    .filter(Boolean);

                for (const entry of entries) {

                    let target = null;

                    if (!isNaN(entry)) {
                        target = state.clients.get(parseInt(entry, 10));
                    }

                    if (!target) {
                        for (const client of state.clients.values()) {
                            if (
                                client.username?.toLowerCase() ===
                                entry.toLowerCase()
                            ) {
                                target = client;
                                break;
                            }
                        }
                    }

                    if (target && !targets.includes(target)) {
                        targets.push(target);
                    }
                }

            } else {

                let target = null;

                if (!isNaN(targetPart)) {
                    target = state.clients.get(parseInt(targetPart, 10));
                }

                if (!target) {
                    for (const client of state.clients.values()) {
                        if (
                            client.username?.toLowerCase() ===
                            targetPart.toLowerCase()
                        ) {
                            target = client;
                            break;
                        }
                    }
                }

                if (target) {
                    targets.push(target);
                }
            }

            if (targets.length === 0) {
                this.systemMessage(
                    "No valid players found.",
                    "#ff5555"
                );
                return;
            }

            const xp = Number(args[0]);

            if (!Number.isFinite(xp) || xp < 0) {
                this.systemMessage(
                    "Invalid XP amount.",
                    "#ff5555"
                );
                return;
            }

            for (const target of targets) {

                target.xp = xp;

                target.systemMessage(
                    `Your XP has been set to ${xp}.`,
                    "#55ff55"
                );
            }

            this.systemMessage(
                `Set XP to ${xp} for [${targets.map(t =>
                    t.username || t.id
                ).join(", ")}].`,
                "#55ff55"
            );

            return;
        }

        // /give
        if (commandCheck("/give")) {
            (async () => {
                if (!requireOwner()) return;

                const args = e.slice(5).trim().split(/\s+/).filter(Boolean);

                if (args.length < 3) {
                    this.systemMessage(
                        "Usage: /give [clientID] [rarity] [petal] <amount>",
                        "#ffaa00"
                    );
                    return;
                }

                // Resolve one target or a comma-separated list of targets
                const targetPart = args.shift();
                const targets = [];

                const resolveTarget = entry => {
                    let target = null;

                    if (!isNaN(entry)) {
                        target = state.clients.get(parseInt(entry, 10));
                    }

                    if (!target) {
                        for (const client of state.clients.values()) {
                            if (
                                client.username?.toLowerCase() ===
                                entry.toLowerCase()
                            ) {
                                target = client;
                                break;
                            }
                        }
                    }

                    return target;
                };

                const targetEntries =
                    targetPart.startsWith("[") && targetPart.endsWith("]")
                        ? targetPart.slice(1, -1).split(",").map(v => v.trim()).filter(Boolean)
                        : [targetPart];

                for (const entry of targetEntries) {
                    const target = resolveTarget(entry);

                    if (target && !targets.includes(target)) {
                        targets.push(target);
                    }
                }

                if (targets.length === 0) {
                    this.systemMessage("No valid players found.", "#ff5555");
                    return;
                }

                const normalize = value =>
                    value.toLowerCase().replace(/\s+/g, "");

                const rawRarityArg = args.shift();
                const rarityOrder = tiers.map(tier => normalize(tier.name));

                let rarityIndex = -1;

                if (!isNaN(rawRarityArg)) {
                    const index = parseInt(rawRarityArg, 10);

                    if (
                        index >= 0 &&
                        index < rarityOrder.length
                    ) {
                        rarityIndex = index;
                    }
                } else {
                    rarityIndex = rarityOrder.indexOf(normalize(rawRarityArg));
                }

                if (rarityIndex === -1) {
                    this.systemMessage("Invalid rarity.", "#ff5555");
                    return;
                }

                const rarity = tiers[rarityIndex];

                let amount = 1;

                if (args.length > 0 && !isNaN(args.at(-1))) {
                    amount = Math.max(1, parseInt(args.pop(), 10));
                }

                const petalArg = args.join(" ").toLowerCase();

                if (!petalArg) {
                    this.systemMessage("Invalid petal.", "#ff5555");
                    return;
                }

                const petalIndex = petalConfigs.findIndex(
                    petal => petal?.name?.toLowerCase() === petalArg
                );

                if (petalIndex === -1) {
                    this.systemMessage("Invalid petal.", "#ff5555");
                    return;
                }

                const petalName = petalConfigs[petalIndex].name;

                for (const target of targets) {
                    target.inventory ??= {};
                    target.inventory[rarity.name] ??= {};

                    target.inventory[rarity.name][petalIndex] =
                        (target.inventory[rarity.name][petalIndex] || 0) + amount;

                    accounts.saveClient(target);
                    target.syncInventoryExact();

                    target.systemMessage(
                        `You received ${amount} ${rarity.name} ${petalName}.`,
                        rarity.color || "#55ff55"
                    );
                }

                this.systemMessage(
                    `Gave [${targets.map(target => target.username || target.id).join(", ")}] ${rarity.name} ${petalName} x${amount}.`,
                    rarity.color || "#55ff55"
                );
            })();

            return;

        }

        // /refund
        if (commandCheck("/refund")) {
            (async () => {
                if (!requireOwner()) return;

                const args = e.slice(7).trim().split(/\s+/).filter(Boolean);

                if (args.length < 3) {
                    this.systemMessage(
                        "Usage: /refund [clientID,username,...] [rarity] [mob] <refunds>",
                        "#ffaa00"
                    );
                    return;
                }

                const targetPart = args.shift();
                const targetSpecs =
                    targetPart.startsWith("[") && targetPart.endsWith("]")
                        ? targetPart.slice(1, -1).split(",").map(v => v.trim()).filter(Boolean)
                        : [targetPart];

                const targets = [];
                const seenTargets = new Set();

                for (const entry of targetSpecs) {
                    let target = null;

                    if (/^\d+$/.test(entry)) {
                        target = state.clients.get(Number(entry));
                    } else {
                        for (const client of state.clients.values()) {
                            if (
                                client?.verified &&
                                client.username?.toLowerCase() === entry.toLowerCase()
                            ) {
                                target = client;
                                break;
                            }
                        }
                    }

                    if (target) {
                        const key = `client:${target.id}`;

                        if (!seenTargets.has(key)) {
                            targets.push({
                                client: target,
                                username: target.username || String(target.id)
                            });
                            seenTargets.add(key);
                        }

                        continue;
                    }

                    // a numeric token is a client id, so admins can target an exact
                    // connection the same way they do with the other commands
                    if (!/^\d+$/.test(entry)) {
                        const match = accounts.findByName(entry);

                        if (match?.save?.data) {
                            const key = `account:${match.save.username?.toLowerCase() || entry.toLowerCase()}`;

                            if (!seenTargets.has(key)) {
                                targets.push({
                                    account: match,
                                    username: match.save.username || entry
                                });
                                seenTargets.add(key);
                            }
                        }
                    }
                }

                if (targets.length === 0) {
                    this.systemMessage("No valid players found.", "#ff5555");
                    return;
                }

                const normalize = str => str.toLowerCase().replace(/\s+/g, "");
                const rarityOrder = tiers.map(tier => tier.name);

                const shortcuts = {
                    u: "uncommon",
                    leg: "legendary",
                    ul: "ultra",
                    gala: "galaxium",
                    trans: "transcestrial",
                    null: "nullified",
                    final: "finalist",
                    epsi: "epsilation",
                    izo: "izolational",
                    chro: "chronodynamic",
                    abs: "absolutefictional"
                };

                let rarityArg = normalize(args.shift());

                if (shortcuts[rarityArg]) {
                    rarityArg = shortcuts[rarityArg];
                }

                let rarityIndex;

                if (/^\d+$/.test(rarityArg)) {
                    rarityIndex = Number(rarityArg);
                } else {
                    rarityIndex = rarityOrder.findIndex(
                        name => normalize(name) === rarityArg
                    );
                }

                if (
                    !Number.isInteger(rarityIndex) ||
                    rarityIndex < 0 ||
                    rarityIndex >= tiers.length
                ) {
                    this.systemMessage("Invalid rarity.", "#ff5555");
                    return;
                }

                const rarity = tiers[rarityIndex];

                let refunds = 1;

                if (args.length > 1 && /^\d+$/.test(args.at(-1))) {
                    refunds = Number(args.pop());

                    if (!Number.isSafeInteger(refunds) || refunds < 1) {
                        this.systemMessage("Invalid amount.", "#ff5555");
                        return;
                    }
                }

                const mobNameRaw = args.join(" ");
                const mob = findMobByName(mobNameRaw);

                if (!mob) {
                    this.systemMessage(`Mob not found: ${mobNameRaw}`, "#ff5555");
                    return;
                }

                const rows = DROP_LOOKUP?.[mob.name]?.[rarityIndex];

                if (!rows || rows.length === 0) {
                    this.systemMessage(
                        `${mob.name} has no drop table at ${rarity.name}.`,
                        "#ff5555"
                    );
                    return;
                }

                // Each refund is a separate roll of the drop table.
                const rolled = [];
                const rollCount = refunds * (globalThis.LUCKY_DROPS_EVENT ? 2 : 1);

                for (let roll = 0; roll < rollCount; roll++) {
                    for (const row of rows) {
                        if (Math.random() > row.chance) continue;

                        const entry = pickWeighted(row.entries);

                        if (
                            entry &&
                            tiers[entry.rarity] &&
                            Number.isInteger(entry.index)
                        ) {
                            rolled.push({
                                rarity: entry.rarity,
                                index: entry.index,
                                amount: entry.amount || 1
                            });
                        }
                    }
                }

                if (rolled.length === 0) {
                    this.systemMessage(
                        `Rolled ${rarity.name} ${mob.name} but got nothing.`,
                        "#ffaa00"
                    );
                    return;
                }

                const grant = (bag, entry) => {
                    const rarityName = tiers[entry.rarity]?.name;

                    if (!rarityName) return;

                    bag[rarityName] ??= {};
                    bag[rarityName][entry.index] =
                        (bag[rarityName][entry.index] || 0) + entry.amount;
                };

                for (const targetInfo of targets) {
                    if (targetInfo.client) {
                        const target = targetInfo.client;
                        target.inventory ??= {};

                        for (const entry of rolled) {
                            grant(target.inventory, entry);
                        }

                        accounts.saveClient(target);
                        target.syncInventoryExact();

                        target.systemMessage(
                            `You received ${rolled.length} ${rarity.name} ${mob.name} drop${rolled.length === 1 ? "" : "s"} from ${refunds} refund${refunds === 1 ? "" : "s"}!`,
                            "#55ff55"
                        );
                    } else {
                        const match = targetInfo.account;
                        match.save.data ??= {};
                        match.save.data.inventory ??= {};

                        for (const entry of rolled) {
                            grant(match.save.data.inventory, entry);
                        }
                    }
                }

                if (targets.some(target => target.account)) {
                    accounts.persist().catch(err =>
                        console.warn("[Accounts] Save failed:", err)
                    );
                }

                // Announce high-rarity rewards.
                const announced = new Map();

                for (const entry of rolled) {
                    const itemName = petalConfigs[entry.index]?.name;
                    const forceAnnounce = itemName === "ӇЄҲƛƓƠƝ";

                    if (rarityIndex < 18 && !forceAnnounce) continue;

                    const key = `${entry.rarity}:${entry.index}`;

                    if (!announced.has(key)) {
                        announced.set(key, {
                            rarity: entry.rarity,
                            index: entry.index,
                            amount: 0
                        });
                    }

                    announced.get(key).amount += entry.amount;
                }

                for (const group of announced.values()) {
                    const rarityData = tiers[group.rarity];

                    if (!rarityData) continue;

                    const itemName =
                        petalConfigs[group.index]?.name ?? `Item ${group.index}`;

                    const msg =
                        `x${group.amount} ${rarityData.name} ${itemName} refunded to ` +
                        targets.map(target => target.username).join(", ");

                    state.clients.forEach(client =>
                        client.systemMessage(msg, rarityData.color)
                    );
                }

                const totalItems = rolled.reduce(
                    (sum, entry) => sum + entry.amount,
                    0
                );

                const targetNames = targets.map(target => target.username).join(", ");

                this.systemMessage(
                    `Rolled ${rarity.name} ${mob.name} ${refunds} time${refunds === 1 ? "" : "s"}:`,
                    rarity.color || "#55ff55"
                );

                for (const entry of rolled) {
                    const itemName =
                        petalConfigs[entry.index]?.name ?? `Item ${entry.index}`;
                    const itemRarity = tiers[entry.rarity]?.name;

                    if (!itemRarity) continue;

                    this.systemMessage(
                        `[${targetNames}] + ${entry.amount} ${itemRarity} ${itemName}`,
                        "#ffffff"
                    );
                }

                this.systemMessage(
                    `Granted ${rolled.length} drop${rolled.length === 1 ? "" : "s"} (${totalItems} petals) from ${rarity.name} ${mob.name} to ${targetNames}.`,
                    "#55ff55"
                );
            })();

            return;
        }

        // /remove
        if (commandCheck("/remove")) {
            (async () => {
                if (!requireOwner()) return;

                const args = e.slice(7).trim().split(/\s+/).filter(Boolean);

                if (args.length < 1) {
                    this.systemMessage("Usage: /remove [rarity] <petal> [player] <amount>. Omit the amount to remove all of them.", "#ffaa00");
                    return;
                }

                if (args.length < 3) {
                    this.systemMessage(
                        "Usage: /remove [clientID] [rarity] [petal] <amount>",
                        "#ffaa00"
                    );
                    return;
                }

                // Resolve one target or a comma-separated list of targets
                const targetPart = args.shift();
                const targets = [];

                const resolveTarget = entry => {
                    let target = null;

                    if (!isNaN(entry)) {
                        target = state.clients.get(parseInt(entry, 10));
                    }

                    if (!target) {
                        for (const client of state.clients.values()) {
                            if (
                                client.username?.toLowerCase() ===
                                entry.toLowerCase()
                            ) {
                                target = client;
                                break;
                            }
                        }
                    }

                    return target;
                };

                const targetEntries =
                    targetPart.startsWith("[") && targetPart.endsWith("]")
                        ? targetPart.slice(1, -1).split(",").map(v => v.trim()).filter(Boolean)
                        : [targetPart];

                for (const entry of targetEntries) {
                    const target = resolveTarget(entry);

                    if (target && !targets.includes(target)) {
                        targets.push(target);
                    }
                }

                if (targets.length === 0) {
                    this.systemMessage("No valid players found.", "#ff5555");
                    return;
                }

                const normalize = value =>
                    value.toLowerCase().replace(/\s+/g, "");

                const rawRarityArg = args.shift();
                const rarityOrder = tiers.map(tier => normalize(tier.name));

                let rarityIndex = -1;

                if (!isNaN(rawRarityArg)) {
                    const index = parseInt(rawRarityArg, 10);

                    if (index >= 0 && index < rarityOrder.length) {
                        rarityIndex = index;
                    }
                } else {
                    rarityIndex = rarityOrder.indexOf(normalize(rawRarityArg));
                }

                if (rarityIndex === -1) {
                    this.systemMessage("Invalid rarity.", "#ff5555");
                    return;
                }

                const rarity = tiers[rarityIndex];

                let amount = Infinity;

                if (args.length > 1 && !isNaN(args.at(-1))) {
                    amount = Math.max(1, parseInt(args.pop(), 10));
                }

                const petalArg = args.join(" ").toLowerCase();
                const deleteAll = petalArg === "all";

                let petalIndex = -1;

                if (!deleteAll) {
                    if (!petalArg) {
                        this.systemMessage("Invalid petal.", "#ff5555");
                        return;
                    }

                    petalIndex = petalConfigs.findIndex(
                        petal => petal?.name?.toLowerCase() === petalArg
                    );

                    if (petalIndex < 0) {
                        petalIndex = petalConfigs.findIndex(
                            petal => petal?.name && normalize(petal.name) === normalize(petalArg)
                        );
                    }

                    if (petalIndex < 0) {
                        this.systemMessage("Invalid petal.", "#ff5555");
                        return;
                    }
                }

                const petalName = deleteAll
                    ? null
                    : petalConfigs[petalIndex].name;

                let removedAnyone = false;
                const emptyMainSlot = { id: 0, rarity: 0 };

                for (const target of targets) {
                    target.inventory ??= {};

                    const bag = target.inventory;
                    const rarityBag = bag[rarity.name] ?? {};
                    let removed = 0;

                    if (deleteAll) {
                        for (const key of Object.keys(rarityBag)) {
                            const count = Number(rarityBag[key]) || 0;
                            removed += count;
                            rarityBag[key] = 0;
                        }
                    } else {
                        const current = Number(rarityBag[petalIndex]) || 0;
                        const fromBag = Math.min(current, amount);

                        if (fromBag > 0) {
                            rarityBag[petalIndex] = current - fromBag;
                            removed += fromBag;
                        }
                    }

                    const slotLists = [
                        { list: target.slots, main: true },
                        { list: target.secondarySlots, main: false }
                    ];

                    for (const { list, main } of slotLists) {
                        if (!Array.isArray(list)) continue;

                        for (let i = 0; i < list.length; i++) {
                            if (removed >= amount) break;

                            const slot = list[i];
                            if (!slot || +slot.rarity !== rarityIndex) continue;

                            if (!deleteAll && +slot.id !== petalIndex) continue;

                            list[i] = main ? emptyMainSlot : null;

                            if (main && target.body?.petalSlots[i]) {
                                target.body.setSlot(i, emptyMainSlot.id, emptyMainSlot.rarity);
                            }

                            removed++;
                        }

                        if (removed >= amount) break;
                    }

                    if (removed <= 0) continue;

                    removedAnyone = true;

                    accounts.saveClient(target);
                    target.syncInventoryExact();

                    target.systemMessage(
                        deleteAll
                            ? `You lost ${removed} ${rarity.name} petals.`
                            : `You lost ${removed} ${rarity.name} ${petalName}.`,
                        rarity.color || "#ff5555"
                    );
                }

                if (!removedAnyone) {
                    this.systemMessage(
                        deleteAll
                            ? `None of the selected players had any ${rarity.name} petals.`
                            : `None of the selected players had any ${rarity.name} ${petalName}.`,
                        "#ff5555"
                    );
                    return;
                }

                this.systemMessage(
                    deleteAll
                        ? `Removed all ${rarity.name} petals from [${targets.map(t => t.username || t.id).join(", ")}].`
                        : `Removed [${targets.map(t => t.username || t.id).join(", ")}] ${rarity.name} ${petalName} x${amount === Infinity ? "all" : amount}.`,
                    rarity.color || "#ff5555"
                );
            })();

            return;
        }

        // /pity
        if (commandCheck("/pity")) {

            const args = e.substring(5).trim().split(/\s+/).filter(Boolean);

            const craftChances = {
                common: 100,
                uncommon: 64,
                rare: 32,
                epic: 16,
                legendary: 8,
                mythic: 4,
                ultra: 2,
                super: 1,
                ancient: 0.5,
                omega: 0.4,
                eternal: 0.3,
                unique: 0.2,
                hyper: 0.1,
                galaxium: 0.09,
                millom: 0.08,
                fictional: 0.07,
                transcestrial: 0.05,
                chaos: 0.0425,
                absiorcadinary: 0.035,
                absolutefictional: 0.0275,
                nullified: 0.02,
                hyperfixation: 0.01,
                atlantical: 0.001,
                alpha: 0.0009,
                finalist: 0.0008,
                epsilation: 0.0007,
                improbable: 0.0006,
                izolational: 0.0005,
                chronodynamic: 0.0001,
                multiversal: 0.00001
            };

            const pityIncrements = {
                uncommon: 0.5,
                rare: 0.4,
                epic: 0.3,
                legendary: 0.2,
                mythic: 0.1,
                ultra: 0.05,
                super: 0.04,
                ancient: 0.016,
                omega: 0.013,
                eternal: 0.01,
                unique: 0.008,
                hyper: 0.0072,
                galaxium: 0.0065,
                millom: 0.0057,
                fictional: 0.005,
                transcestrial: 0.004,
                chaos: 0.0026,
                absiorcadinary: 0.002,
                absolutefictional: 0.0004,
                nullified: 0.00029,
                hyperfixation: 0.00027,
                atlantical: 0.00025,
                alpha: 0.000238,
                finalist: 0.00022,
                epsilation: 0.00021,
                improbable: 0.0002,
                izolational: 0.00013,
                chronodynamic: 0.0001,
                multiversal: 0.00004
            };

            const AttemptsForBigPityIncrements = {
                uncommon: 10,
                rare: 20,
                epic: 30,
                legendary: 40,
                mythic: 50,
                ultra: 80,
                super: 100,
                ancient: 120,
                omega: 150,
                eternal: 200,
                unique: 250,
                hyper: 275,
                galaxium: 300,
                millom: 350,
                fictional: 400,
                transcestrial: 450,
                chaos: 500,
                absiorcadinary: 600,
                absolutefictional: 700,
                nullified: 900,
                hyperfixation: 1100,
                atlantical: 2000,
                alpha: 4500,
                finalist: 9000,
                epsilation: 9500,
                improbable: 10000,
                izolational: 15000,
                chronodynamic: 20000,
                multiversal: 50000
            };

            const rarityOrder = Object.keys(craftChances);

            const formatChance = n => {
                if (n >= 1) return n.toFixed(2).replace(/\.?0+$/, "");
                if (n >= 0.01) return n.toFixed(3).replace(/\.?0+$/, "");
                if (n >= 0.001) return n.toFixed(4).replace(/\.?0+$/, "");
                return n.toFixed(6).replace(/\.?0+$/, "");
            };

            this.craftAttempts ??= {};

            for (const r of rarityOrder) {
                const val = this.craftAttempts[r];

                if (typeof val === "number") {
                    const arr = new Array(128);
                    if (val > 0) arr[10] = val;
                    this.craftAttempts[r] = arr;
                }
                else if (Array.isArray(val)) {
                    continue;
                }
                else if (!val || typeof val !== "object") {
                    this.craftAttempts[r] = new Array(128);
                }
                else {
                    this.craftAttempts[r] = craftAttemptsToArray({ [r]: val })[r];
                }
            }

            if (args.length < 1) {
                this.systemMessage("Usage: /pity [rarity] <petal>", "#ffe65d");
                return;
            }

            // Rarity names can be multiple words (e.g. Absolute Fictional),
            // so match the longest leading token run.
            let rarityIndex = -1;

            for (let i = args.length; i > 0; i--) {
                const candidate = args.slice(0, i).join(" ").toLowerCase().replace(/\s+/g, "");
                const found = rarityOrder.indexOf(candidate);

                if (found !== -1) {
                    rarityIndex = found;
                    args.splice(0, i);
                    break;
                }
            }

            if (rarityIndex === -1 && /^\d+$/.test(args[0] ?? "")) {
                const num = Number(args[0]);

                if (num >= 0 && num < rarityOrder.length) {
                    rarityIndex = num;
                    args.splice(0, 1);
                }
            }

            if (rarityIndex === -1 || rarityIndex === rarityOrder.length - 1) {
                this.systemMessage("Invalid or max rarity.", "#ff5555");
                return;
            }

            const nextRarityIndex = rarityIndex + 1;
            const nextRarity = tiers[nextRarityIndex].name
                .toLowerCase()
                .replace(/\s+/g, "");

            const up = tiers[nextRarityIndex];
            const pityBucket = this.craftAttempts[nextRarity] || [];

            const baseChance = craftChances[nextRarity] || 0;
            const pityInc = pityIncrements[nextRarity] || 0;
            const bigReq = AttemptsForBigPityIncrements[nextRarity];

            function getBonusPity(fails) {
                if (bigReq && fails >= bigReq) {
                    const extraFails = fails - bigReq + 1;
                    return extraFails * 2.5;
                }

                return 0;
            }

            function getRealPity(fails) {
                return (fails * pityInc) + getBonusPity(fails);
            }

            function getTotalChance(fails) {
                let chance = baseChance + getRealPity(fails);
                if (chance > 100) chance = 100;
                return chance;
            }

            if (args.length > 0) {

                const petalArg = args.join(" ").toLowerCase();

                const petalIndex = Object.values(petalConfigs)
                    .findIndex(p => p.name.toLowerCase() === petalArg);

                if (petalIndex === -1) {
                    this.systemMessage("Invalid petal.", "#ff5555");
                    return;
                }

                const petal = Object.values(petalConfigs)[petalIndex];
                const fails = Number(pityBucket[petalIndex] || 0);

                const pityBonus = getRealPity(fails);
                const totalChance = getTotalChance(fails);

                this.systemMessage(
                    `${tiers[nextRarityIndex].name} ${petal.name} pity:`,
                    tiers[nextRarityIndex].color
                );

                this.systemMessage(
                    `${formatChance(totalChance)}% (+${formatChance(pityBonus)} pity)`,
                    tiers[nextRarityIndex].color
                );

                this.systemMessage(
                    `Current Attempt: ${fails + 1}`,
                    tiers[nextRarityIndex].color
                );

                if (bigReq) {
                    this.systemMessage(
                        `Attempts for PRNG: ${fails}/${bigReq}`,
                        tiers[nextRarityIndex].color
                    );
                }

                return;
            }

            this.systemMessage(
                `All pity for ${tiers[nextRarityIndex].name}:`,
                tiers[nextRarityIndex].color
            );

            let found = 0;
            let delay = 250;
            let totalAttempts = 0;

            for (let i = 0; i < pityBucket.length; i++) {

                const fails = Number(pityBucket[i] || 0);
                if (fails <= 0) continue;
                totalAttempts += fails;

                const petal = Object.values(petalConfigs)[i];
                if (!petal) continue;

                found++;

                const pityBonus = getRealPity(fails);
                const totalChance = getTotalChance(fails);

                setTimeout(() => {
                    this.systemMessage(
                        `${petal.name}: ${formatChance(totalChance)}% (+${formatChance(pityBonus)} pity)`,
                        tiers[nextRarityIndex].color
                    );
                }, delay);

                delay += 250;
            }

            if (found > 0) {
                this.systemMessage(
                    `Total attempts: ${totalAttempts}`,
                    tiers[nextRarityIndex].color
                );
            }

            if (found === 0) {
                this.systemMessage(
                    `No active pity for ${tiers[nextRarityIndex].name}.`,
                    tiers[nextRarityIndex].color
                );
            }

            return;
        }

        // mobinfo
        if (commandCheck("/mobinfo")) {
            const args = e.substring(8).trim().split(/\s+/).filter(Boolean);

            if (args.length < 2) {
                this.systemMessage("Usage: /mobinfo [rarity] [mob]", "#ffe65d");
                return;
            }

            const raw = e.substring(8).trim();

            if (!raw) {
                this.systemMessage("Usage: /mobinfo [rarity] [mob]", "#ffe65d");
                return;
            }

            const rarityOrder = globalThis.RARITY_ORDER;

            const normalize = str => str.toLowerCase().replace(/\s+/g, "");

            const formatNumber = num => {
                const abs = Math.abs(num);
                const suffixes = [
                    ["Nd", 1e60], ["Od", 1e57], ["Spd", 1e54], ["Sxd", 1e51],
                    ["Qid", 1e48], ["Qad", 1e45], ["Td", 1e42], ["Dd", 1e39],
                    ["Ud", 1e36], ["Dc", 1e33],
                    ["Nv", 1e30],
                    ["Oc", 1e27],
                    ["Sp", 1e24],
                    ["Sx", 1e21],
                    ["Qt", 1e18],
                    ["Qd", 1e15],
                    ["t", 1e12],
                    ["b", 1e9],
                    ["m", 1e6],
                    ["k", 1e3]
                ];

                for (const [suffix, value] of suffixes) {
                    if (abs >= value) {
                        let formatted = (num / value).toFixed(2);
                        formatted = formatted.replace(/\.?0+$/, "");
                        return formatted + suffix;
                    }
                }

                return Math.round(num).toString();
            };

            let rarityIndex = -1;
            let matchedRarity = null;
            let rarityTokenCount = 0;

            for (let i = args.length; i > 0; i--) {
                const candidate = args.slice(0, i).join(" ");
                const normCandidate = normalize(candidate);

                const index = rarityOrder.findIndex(r => normalize(r) === normCandidate);

                if (index !== -1) {
                    rarityIndex = index;
                    matchedRarity = rarityOrder[index];
                    rarityTokenCount = i;
                    break;
                }
            }

            if (rarityIndex === -1 && !isNaN(args[0])) {
                const num = parseInt(args[0]);
                if (rarityOrder[num]) {
                    rarityIndex = num;
                    matchedRarity = rarityOrder[num];
                    rarityTokenCount = 1;
                }
            }

            if (rarityIndex === -1) {
                this.systemMessage("Invalid rarity.", "#ff5e5e");
                return;
            }

            const mobPart = args.slice(rarityTokenCount).join(" ");
            const mobNormalized = normalize(mobPart);

            const mob = globalThis._mobList.find(
                m => normalize(m.name) === mobNormalized
            );

            if (!mob) {
                this.systemMessage("Mob not found.", "#ff5e5e");
                return;
            }

            const table = this.room?.isWaves
                ? globalThis.WAVES_RARITY_TABLE
                : globalThis.RARITY_TABLE;

            if (!table || rarityIndex < 0 || !table[rarityIndex]) {
                this.systemMessage("Invalid rarity.", "#ff5e5e");
                return;
            }

            const rarityData = table[rarityIndex];
            const rarityName = rarityOrder[rarityIndex];

            const finalHealth = mob.health * rarityData.health;
            const finalDamage = mob.damage * rarityData.damage;
            const armor = rarityData.armor ?? 0;
            const finalXP = (mob.XP ?? 1) * (rarityData.XP ?? 1);

            const extraStats = [
                ["Freeze Tolerance", rarityData.minFreezeAccReq ?? 0],
                ["Freeze Threshold", (mob.freezeThreshold ?? 0) * (rarityData.freezeThreshold ?? 1)],
                ["Frozen Damage", (mob.frozenDamage ?? 0) * (rarityData.frozenDamage ?? 1)],
            ]
                .filter(([name, value]) =>
                    value > 0 && (name !== "Freeze Tolerance" || mob.freezeThreshold > 0)
                )
                .map(([name, value]) => `${name}: ${formatNumber(value)}`);

            this.systemMessage(
                `${rarityName} ${mob.name}: Health: ${formatNumber(finalHealth)}, Damage: ${formatNumber(finalDamage)}, Armor: ${formatNumber(armor)}, XP: ${formatNumber(finalXP)}${extraStats.length ? ", " + extraStats.join(", ") : ""}`,
                tiers[rarityIndex]?.color || "#ffffff"
            );
        }

        // bossinfo
        if (commandCheck("/bossinfo")) {
            const args = e.substring(9).trim().split(/\s+/).filter(Boolean);

            if (args.length < 2) {
                this.systemMessage("Usage: /bossinfo [rarity] [mob]", "#ffe65d");
                return;
            }

            const raw = e.substring(9).trim();

            if (!raw) {
                this.systemMessage("Usage: /bossinfo [rarity] [mob]", "#ffe65d");
                return;
            }

            const rarityOrder = globalThis.RARITY_ORDER;

            const normalize = str => str.toLowerCase().replace(/\s+/g, "");

            const formatNumber = num => {
                const abs = Math.abs(num);
                const suffixes = [
                    ["Nd", 1e60], ["Od", 1e57], ["Spd", 1e54], ["Sxd", 1e51],
                    ["Qid", 1e48], ["Qad", 1e45], ["Td", 1e42], ["Dd", 1e39],
                    ["Ud", 1e36], ["Dc", 1e33],
                    ["Nv", 1e30],
                    ["Oc", 1e27],
                    ["Sp", 1e24],
                    ["Sx", 1e21],
                    ["Qt", 1e18],
                    ["Qd", 1e15],
                    ["t", 1e12],
                    ["b", 1e9],
                    ["m", 1e6],
                    ["k", 1e3]
                ];

                for (const [suffix, value] of suffixes) {
                    if (abs >= value) {
                        let formatted = (num / value).toFixed(2);
                        formatted = formatted.replace(/\.?0+$/, "");
                        return formatted + suffix;
                    }
                }

                return Math.round(num).toString();
            };

            let rarityIndex = -1;
            let matchedRarity = null;
            let rarityTokenCount = 0;

            for (let i = args.length; i > 0; i--) {
                const candidate = args.slice(0, i).join(" ");
                const normCandidate = normalize(candidate);

                const index = rarityOrder.findIndex(r => normalize(r) === normCandidate);

                if (index !== -1) {
                    rarityIndex = index;
                    matchedRarity = rarityOrder[index];
                    rarityTokenCount = i;
                    break;
                }
            }

            if (rarityIndex === -1 && !isNaN(args[0])) {
                const num = parseInt(args[0]);
                if (rarityOrder[num]) {
                    rarityIndex = num;
                    matchedRarity = rarityOrder[num];
                    rarityTokenCount = 1;
                }
            }

            if (rarityIndex === -1) {
                this.systemMessage("Invalid rarity.", "#ff5e5e");
                return;
            }

            const mobPart = args.slice(rarityTokenCount).join(" ");
            const mobNormalized = normalize(mobPart);

            const mob = globalThis._mobList.find(
                m => normalize(m.name) === mobNormalized
            );

            if (!mob) {
                this.systemMessage("Mob not found.", "#ff5e5e");
                return;
            }

            const table = this.room?.isWaves
                ? globalThis.WAVES_RARITY_TABLE
                : globalThis.RARITY_BOSSES;

            if (!table || rarityIndex < 0 || !table[rarityIndex]) {
                this.systemMessage("Invalid rarity.", "#ff5e5e");
                return;
            }

            const rarityData = table[rarityIndex];
            const rarityName = rarityOrder[rarityIndex];

            const finalHealth = mob.health * rarityData.health;
            const finalDamage = mob.damage * rarityData.damage;
            const armor = rarityData.armor ?? 0;
            const xpMultiplier = globalThis.RARITY_TABLE?.[rarityIndex]?.XP ?? 1;
            const finalXP = (mob.XP ?? 1) * xpMultiplier * 3;

            const extraStats = [
                ["Freeze Tolerance", rarityData.minFreezeAccReq ?? 0],
                ["Freeze Threshold", (mob.freezeThreshold ?? 0) * (rarityData.freezeThreshold ?? 0)],
                ["Frozen Damage", (mob.frozenDamage ?? 0) * (rarityData.frozenDamage ?? 0)],
            ]
                .filter(([name, value]) =>
                    value > 0 && (name !== "Freeze Tolerance" || mob.freezeThreshold > 0)
                )
                .map(([name, value]) => `${name}: ${formatNumber(value)}`);

            this.systemMessage(
                `${rarityName} ${mob.name}: Health: ${formatNumber(finalHealth)}, Damage: ${formatNumber(finalDamage)}, Armor: ${formatNumber(armor)}, XP: ${formatNumber(finalXP)}${extraStats.length ? ", " + extraStats.join(", ") : ""}`,
                tiers[rarityIndex]?.color || "#ffffff"
            );

            const abilityLines = BOSS_ABILITY_DESCRIPTIONS[mob.name];

            if (abilityLines) {
                this.systemMessage("Special abilities:", "#55ffff");
                abilityLines.forEach(line => this.systemMessage(line, "#ffe65d"));
            } else {
                this.systemMessage("This mob has no special boss abilities.", "#ffe65d");
            }
        }

        // /petalinfo
        if (commandCheck("/petalinfo")) {
            const args = e.substring(10).trim().split(/\s+/).filter(Boolean);

            if (args.length < 1) {
                this.systemMessage("Usage: /petalinfo [rarity] [bloodleaf/bloodlight/pomegranate/shinywing]", "#ffe65d");
                return;
            }

            const normalize = str => str.toLowerCase().replace(/\s+/g, "");

            const formatNumber = num => {
                const abs = Math.abs(num);
                const suffixes = [
                    ["Nd", 1e60], ["Od", 1e57], ["Spd", 1e54], ["Sxd", 1e51],
                    ["Qid", 1e48], ["Qad", 1e45], ["Td", 1e42], ["Dd", 1e39],
                    ["Ud", 1e36], ["Dc", 1e33],
                    ["Nv", 1e30],
                    ["Oc", 1e27],
                    ["Sp", 1e24],
                    ["Sx", 1e21],
                    ["Qt", 1e18],
                    ["Qd", 1e15],
                    ["t", 1e12],
                    ["b", 1e9],
                    ["m", 1e6],
                    ["k", 1e3]
                ];

                for (const [suffix, value] of suffixes) {
                    if (abs >= value) {
                        let formatted = (num / value).toFixed(2);
                        formatted = formatted.replace(/\.?0+$/, "");
                        return formatted + suffix;
                    }
                }

                let formatted = Number(num).toFixed(2);
                formatted = formatted.replace(/\.?0+$/, "");
                return formatted;
            };

            const rarityOrder = globalThis.RARITY_ORDER;

            let rarityIndex = -1;
            let rarityTokenCount = 0;

            for (let i = args.length; i > 0; i--) {
                const candidate = args.slice(0, i).join(" ");
                const normCandidate = normalize(candidate);

                const index = rarityOrder.findIndex(r => normalize(r) === normCandidate);

                if (index !== -1) {
                    rarityIndex = index;
                    rarityTokenCount = i;
                    break;
                }
            }

            if (rarityIndex === -1 && !isNaN(args[0])) {
                const num = parseInt(args[0]);
                if (rarityOrder[num] !== undefined) {
                    rarityIndex = num;
                    rarityTokenCount = 1;
                }
            }

            if (rarityIndex === -1) {
                this.systemMessage("Invalid rarity.", "#ff5e5e");
                return;
            }

            const petal = args.slice(rarityTokenCount).join(" ").toLowerCase().replace(/\s+/g, "");

            if (!petal) {
                this.systemMessage("Invalid petal.", "#ff5e5e");
                return;
            }

            const tier = rarityIndex;

            if (petal === "bloodleaf" || petal === "blood") {

                const table = globalThis.BLOOD_LEAF_TABLE;
                const list = globalThis._itemList;

                if (!table || !list) {
                    this.systemMessage("Missing data tables.", "#ff5e5e");
                    return;
                }

                const data = table[tier];

                if (!data) {
                    this.systemMessage(`No data for Blood Leaf tier ${tier}`, "#ff5e5e");
                    return;
                }

                const baseItem = list.find(i => i?.name === "Blood Leaf");
                if (!baseItem) {
                    this.systemMessage("Blood Leaf item not found.", "#ff5e5e");
                    return;
                }

                const killsData =
                    (this.bloodLeafKills && typeof this.bloodLeafKills === "object")
                        ? this.bloodLeafKills
                        : {};

                const currentKills = killsData[tier] ?? 0;

                const baseDamage = baseItem.damage ?? 1;
                const scaledBaseDamage = baseDamage * petalTierMultiplier(tier);

                const maxMultiplier = 1 + data.cap;
                const perKillMultiplier = 1 + data.perKill;

                const currentMultiplier = Math.min(
                    1 + (currentKills * data.perKill),
                    maxMultiplier
                );

                const currentDamage = scaledBaseDamage * currentMultiplier;

                const damagePerKill = scaledBaseDamage * perKillMultiplier;
                const maxDamage = scaledBaseDamage * maxMultiplier;

                const killsToMax = Math.ceil(data.cap / data.perKill);

                this.systemMessage(`Blood Leaf Tier ${tier}:`, "#ff2f4f");
                this.systemMessage(`- Current Kills: ${formatNumber(currentKills)}`, "#ff8080");
                this.systemMessage(`- Current Petal Damage: ${formatNumber(currentDamage)}`, "#ffb347");
                this.systemMessage(`- Base Damage: ${formatNumber(scaledBaseDamage)}`, "#FFFFFF");

                const bonusPerKill = damagePerKill - scaledBaseDamage;

                this.systemMessage(`- Bonus per kill: +${formatNumber(bonusPerKill)} damage`, "#FFFFFF");
                this.systemMessage(`- Max Damage: ${formatNumber(maxDamage)}`, "#3bedb5");
                this.systemMessage(`- Max reached at ~${formatNumber(killsToMax)} kills`, "#AAAAAA");

                const bloodLeafData = list.find(i => i?.name === "Blood Leaf");

                const minMobReq =
                    bloodLeafData?.minimumMobRarityForBloodLeafDamage?.[tier];

                const rarityName = globalThis.RARITY_ORDER?.[minMobReq] ?? `Tier ${minMobReq}`;
                const rarityColor = tiers?.[minMobReq]?.color ?? "#ffd36b";

                if (minMobReq !== undefined) {
                    this.systemMessage(`- Minimum mob rarity required: ${rarityName}`, rarityColor);
                } else {
                    this.systemMessage(`- Minimum mob rarity required: None`, "#888888");
                }

                return;
            }

            if (petal === "bloodlight" || petal === "blight") {

                const bloodLightTable = globalThis.BLOOD_LIGHT_TABLE;
                const list = globalThis._itemList;

                if (!bloodLightTable || !list) {
                    this.systemMessage("Missing data tables.", "#ff5e5e");
                    return;
                }

                const ratioMultiplier = bloodLightTable[tier] ?? bloodLightTable[bloodLightTable.length - 1];

                const baseItem = list.find(i => i?.name === "Blood Light");
                if (!baseItem) {
                    this.systemMessage("Blood Light item not found.", "#ff5e5e");
                    return;
                }

                const baseDamage = Array.isArray(baseItem.damage)
                    ? (baseItem.damage[tier] ?? baseItem.damage[baseItem.damage.length - 1])
                    : (baseItem.damage ?? 1);

                const scaledDamage = baseDamage * petalTierMultiplier(tier);

                const baseRatio = Array.isArray(baseItem.bloodLightRatio)
                    ? (baseItem.bloodLightRatio[tier] ?? baseItem.bloodLightRatio[baseItem.bloodLightRatio.length - 1])
                    : (baseItem.bloodLightRatio ?? 0.1);

                const finalRatio = baseRatio * ratioMultiplier;
                const selfDamage = scaledDamage * finalRatio;

                this.systemMessage(`Blood Light Tier ${tier}:`, "#ff2f4f");
                this.systemMessage(`- Base Damage: ${formatNumber(scaledDamage)}`, "#FFFFFF");
                this.systemMessage(`- Self Damage Ratio: ${formatNumber(finalRatio * 100)}%`, "#ff9aa2");
                this.systemMessage(`- Self Damage per hit: ${formatNumber(selfDamage)}`, "#ff5555");

                return;
            }

            if (petal === "pomegranate" || petal === "pome") {

                const pomegranateTable = globalThis.POMEGRANATE_TABLE;
                const list = globalThis._itemList;

                if (!pomegranateTable || !list) {
                    this.systemMessage("Missing data tables.", "#ff5e5e");
                    return;
                }

                const ratioMultiplier = pomegranateTable[tier] ?? pomegranateTable[pomegranateTable.length - 1];

                const baseItem = list.find(i => i?.name === "Pomegranate");
                if (!baseItem) {
                    this.systemMessage("Pomegranate item not found.", "#ff5e5e");
                    return;
                }

                const baseDamage = Array.isArray(baseItem.damage)
                    ? (baseItem.damage[tier] ?? baseItem.damage[baseItem.damage.length - 1])
                    : (baseItem.damage ?? 1);

                const scaledDamage = baseDamage * petalTierMultiplier(tier);

                const baseRatio = Array.isArray(baseItem.PomegranateRatio)
                    ? (baseItem.PomegranateRatio[tier] ?? baseItem.PomegranateRatio[baseItem.PomegranateRatio.length - 1])
                    : (baseItem.PomegranateRatio ?? 0.1);

                const finalRatio = baseRatio * ratioMultiplier;
                const selfDamage = scaledDamage * finalRatio;

                this.systemMessage(`Pomegranate Tier ${tier}:`, "#ff2f4f");
                this.systemMessage(`- Base Damage: ${formatNumber(scaledDamage)}`, "#FFFFFF");
                this.systemMessage(`- Self Damage Ratio: ${formatNumber(finalRatio * 100)}%`, "#ff9aa2");
                this.systemMessage(`- Self Damage per hit: ${formatNumber(selfDamage)}`, "#ff5555");

                return;
            }

            if (petal === "shinywing" || petal === "shiny") {

                const table = globalThis.SHINY_WING_TABLE;
                const list = globalThis._itemList;

                if (!table || !list) {
                    this.systemMessage("Missing data tables.", "#ff5e5e");
                    return;
                }

                const data = table[tier];

                if (!data) {
                    this.systemMessage(`No data for Shiny Wing tier ${tier}`, "#ff5e5e");
                    return;
                }

                const baseItem = list.find(i => i?.name === "Shiny Wing");
                if (!baseItem) {
                    this.systemMessage("Shiny Wing item not found.", "#ff5e5e");
                    return;
                }

                const baseDamage = baseItem.damage ?? 1;
                const scaledBaseDamage = baseDamage * petalTierMultiplier(tier);

                const BASE_SPEED = 0.125;
                const currentSpeed = this.body?.rotationSpeed ?? 0.125;

                const normalizedCurrent =
                    Math.max(0, (currentSpeed - BASE_SPEED) / BASE_SPEED);

                const currentBonus =
                    Math.min(normalizedCurrent * data.perSpeed, data.cap);

                const currentDamage =
                    scaledBaseDamage * (1 + currentBonus);

                const testSpeeds = [0.125, 0.15, 0.175, 0.20, 0.25, 0.30, 0.40, 0.50];

                this.systemMessage(`Shiny Wing Tier ${tier}:`, "#ffd84d");
                this.systemMessage(`- Current Petal Speed: ${formatNumber(currentSpeed)}`, "#87CEFA");
                this.systemMessage(`- Current Petal Damage: ${formatNumber(currentDamage)}`, "#ffb347");
                this.systemMessage(`- Base Damage: ${formatNumber(scaledBaseDamage)}`, "#FFFFFF");

                testSpeeds.forEach(speed => {
                    const normalized = Math.max(0, (speed - BASE_SPEED) / BASE_SPEED);
                    const rawBonus = normalized * data.perSpeed;
                    const finalBonus = Math.min(rawBonus, data.cap);

                    const finalDamage = scaledBaseDamage * (1 + finalBonus);
                    const bonusDamage = finalDamage - scaledBaseDamage;

                    this.systemMessage(
                        `- At speed ${formatNumber(speed)} → +${formatNumber(bonusDamage)} damage`,
                        "#AAAAFF"
                    );
                });

                const maxDamage = scaledBaseDamage * (1 + data.cap);

                this.systemMessage(`- Max Damage: ${formatNumber(maxDamage)}`, "#3bedb5");

                return;
            }

            if (petal === "clover" || petal === "clov") {

                const list = globalThis._itemList;

                if (!list) {
                    this.systemMessage("Missing data tables.", "#ff5e5e");
                    return;
                }

                const item = list.find(i => i?.name === "Clover");

                if (!item) {
                    this.systemMessage("Clover item not found.", "#ff5e5e");
                    return;
                }

                const chance = item.cloverTiers?.[tier]?.chance ?? 0;

                this.systemMessage(`Clover Tier ${tier}:`, "#7CFC00");
                this.systemMessage(`- Double Drop Chance: ${formatNumber(chance * 100)}%`, "#FFFFFF");

                return;
            }

            const list = globalThis._itemList;

            if (!list) {
                this.systemMessage("Missing data tables.", "#ff5e5e");
                return;
            }

            const petalNorm = normalize(petal);
            const item = list.find(i => normalize(i?.name) === petalNorm);

            if (!item) {
                this.systemMessage("Petal not found.", "#ff5e5e");
                return;
            }

            const tierStats = item.tiers?.[tier];
            if (!tierStats) {
                this.systemMessage(`No custom stats for tier ${tier}`, "#ff5e5e");
                return;
            }

            const color = tiers[tier]?.color || "#ffffff";
            const rarityName = globalThis.RARITY_ORDER?.[tier] ?? `Tier ${tier}`;

            this.systemMessage(`${rarityName} ${item.name}:`, color);

            function formatLabel(str) {
                return str
                    .replace(/([A-Z])/g, " $1")
                    .replace(/^./, c => c.toUpperCase());
            }

            if (tierStats.spawnable) {
                const mobIndex = tierStats.spawnable.index;
                const mobRarity = tierStats.spawnable.rarity;

                const mobConfig = globalThis._mobList?.[mobIndex];
                const mobTier = mobConfig?.tiers?.[mobRarity];
                const summonScale = globalThis.SUMMON_STATS?.[mobRarity];

                if (!mobConfig) this.systemMessage("- Missing mobConfig", "#ff5555");
                if (!mobTier) this.systemMessage("- Missing mobTier", "#ff5555");
                if (!summonScale) this.systemMessage("- Missing summonScale", "#ff5555");

                if (mobConfig && mobTier && summonScale) {
                    const summonHealth = (mobTier.baseHealth ?? mobTier.health ?? 0) * summonScale.health;
                    const summonDamage = (mobTier.baseDamage ?? mobTier.damage ?? 0) * summonScale.damage;

                    this.systemMessage(`- Summons: ${mobConfig.name || `Mob ${mobIndex}`}`, "#55ffff");
                    this.systemMessage(`- Summon Health: ${formatNumber(summonHealth)}`, "#55ffff");
                    this.systemMessage(`- Summon Damage: ${formatNumber(summonDamage)}`, "#55ffff");
                }
            }

            function printStats(obj, prefix = "") {
                for (const [key, value] of Object.entries(obj)) {

                    if (key === "spawnable") continue;

                    const fullLabel = prefix
                        ? `${prefix} ${formatLabel(key)}`
                        : formatLabel(key);

                    // Poison is stored per tick; display it the same way the
                    // petal tooltip does, as damage per second and seconds.
                    if (key === "poison" && value && typeof value === "object") {
                        const label = prefix ? `${prefix} ` : "";

                        this.systemMessage(`- ${label}Poison Damage: ${formatNumber(value.damage * 22.5)}/s`, "#FFFFFF");
                        this.systemMessage(`- ${label}Poison Duration: ${formatNumber(value.duration / 22.5)}s`, "#FFFFFF");
                        continue;
                    }

                    if (typeof value === "number") {
                        if (value === 0 || value === 1) continue;
                        this.systemMessage(`- ${fullLabel}: ${formatNumber(value)}`, "#FFFFFF");
                    }

                    else if (typeof value === "string") {
                        if (!value) continue;
                        this.systemMessage(`- ${fullLabel}: ${value}`, "#FFFFFF");
                    }

                    else if (value && typeof value === "object") {
                        printStats.call(this, value, fullLabel);
                    }
                }
            }

            printStats.call(this, tierStats);

            return;

        }

        // /info
        if (commandCheck("/info")) {
            const args = e.substring(5).trim().split(/\s+/).filter(Boolean);

            if (args.length < 1) {
                this.systemMessage("Usage: /info [rarity] [gemstone (ruby,emerald,diamond,uranium,amuletoffire)]", "#ffe65d");
                return;
            }

            const normalize = str => str.toLowerCase().replace(/\s+/g, "");

            const formatAmountNoX = n => {
                if (n === 1) return "1";
                const format = (value, suffix) => {
                    const rounded = Math.round(value * 10) / 10;
                    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}${suffix}`;
                };
                if (n >= 1e18) return format(n / 1e18, "Qt");
                if (n >= 1e15) return format(n / 1e15, "Qd");
                if (n >= 1e12) return format(n / 1e12, "t");
                if (n >= 1e9) return format(n / 1e9, "b");
                if (n >= 1e6) return format(n / 1e6, "m");
                if (n >= 1e3) return format(n / 1e3, "k");
                return `${n}`;
            };

            const rarityOrder = globalThis.RARITY_ORDER ?? RARITY_ORDER;
            const list = globalThis._itemList ?? petalConfigs;

            let rarityIndex = -1;
            let rarityTokenCount = 0;

            for (let i = args.length; i > 0; i--) {
                const candidate = args.slice(0, i).join(" ");
                const normCandidate = normalize(candidate);

                const index = rarityOrder.findIndex(r => normalize(r) === normCandidate);

                if (index !== -1) {
                    rarityIndex = index;
                    rarityTokenCount = i;
                    break;
                }
            }

            if (rarityIndex === -1 && !isNaN(args[0])) {
                const num = parseInt(args[0]);
                if (rarityOrder[num] !== undefined) {
                    rarityIndex = num;
                    rarityTokenCount = 1;
                }
            }

            if (rarityIndex === -1) {
                this.systemMessage("Invalid rarity.", "#ff5e5e");
                return;
            }

            const gemstone = args.slice(rarityTokenCount).join(" ").toLowerCase().replace(/\s+/g, "");

            if (!gemstone) {
                this.systemMessage("Invalid gemstone.", "#ff5e5e");
                return;
            }

            const tier = rarityIndex;

            // diamond
            if (gemstone === "diamond") {
                if (tier < 4) {
                    this.systemMessage("Gemstones must be Legendary+ (4)", "#ff5e5e");
                    return;
                }

                const table = globalThis.DIAMOND_TABLE;

                if (!table) {
                    this.systemMessage("Diamond table not found.", "#ff5e5e");
                    return;
                }

                const reduction = table[tier];

                if (reduction === undefined) {
                    this.systemMessage(`No data for Diamond tier ${tier}`, "#ff5e5e");
                    return;
                }

                const percent = (reduction * 100).toFixed(0);

                this.systemMessage(
                    `Diamond Tier ${tier}: ${percent}% damage reduction`,
                    "#00e1ff"
                );

                return;
            }

            // emerald
            if (gemstone === "emerald") {
                if (tier < 4) {
                    this.systemMessage("Gemstones must be Legendary+ (4)", "#ff5e5e");
                    return;
                }

                const EMERALD_INDEX = list?.findIndex(i => i?.name === "Emerald") ?? -1;

                if (!list || EMERALD_INDEX < 0) {
                    this.systemMessage("Emerald item not found.", "#ff5e5e");
                    return;
                }

                const emerald = list[EMERALD_INDEX];

                const base = emerald?.emerald;
                const tierData = emerald?.emeraldTiers?.[tier];

                if (!base || !tierData) {
                    this.systemMessage(`No data for Emerald tier ${tier}`, "#ff5e5e");
                    return;
                }

                this.systemMessage(`Emerald Tier ${tier}:`, "#3bedb5");
                this.systemMessage(`- Cooldown: ${base.cooldown}ms`, "#FFFFFF");
                this.systemMessage(`- Max clones: ${base.maxClones}`, "#FFFFFF");
                this.systemMessage(`- Minimum mob rarity required: ${tierData.min}`, "#FFFFFF");
                this.systemMessage(`- Maximum mob rarity (capped): ${tierData.max}`, "#FFFFFF");

                return;
            }

            // ruby
            if (gemstone === "ruby") {
                if (tier < 4) {
                    this.systemMessage("Gemstones must be Legendary+ (4)", "#ff5e5e");
                    return;
                }

                const RUBY_INDEX = list?.findIndex(i => i?.name === "Ruby") ?? -1;

                if (!list || RUBY_INDEX < 0) {
                    this.systemMessage("Ruby item not found.", "#ff5e5e");
                    return;
                }

                const ruby = list[RUBY_INDEX];
                const tierData = ruby?.rubySummonTiers?.[tier];

                if (!tierData) {
                    this.systemMessage(`No data for Ruby tier ${tier}`, "#ff5e5e");
                    return;
                }

                const lifetime = tierData.lifetime ?? 0;
                const map = tierData.map ?? {};

                this.systemMessage(`Ruby Tier ${tier}:`, "#ff4b5c");
                this.systemMessage(
                    `- Summon Lifetime: ${+(lifetime / 1000).toFixed(3)}s`,
                    "#FFFFFF"
                );

                const entries = Object.entries(map)
                    .map(([k, v]) => [parseInt(k), v]);

                if (tierData.max !== null && tierData.maxSummon !== null) {
                    const alreadyExists = entries.some(([k]) => k === tierData.max);

                    if (!alreadyExists) {
                        entries.push([tierData.max, tierData.maxSummon]);
                    }
                }

                entries.forEach(([mobRarity, summonRarity]) => {
                    const fromName = rarityOrder[mobRarity] ?? mobRarity;
                    const toName = rarityOrder[summonRarity] ?? summonRarity;

                    const fromColor = tiers[mobRarity]?.color || "#FFFFFF";
                    const toColor = tiers[summonRarity]?.color || "#FFFFFF";

                    this.systemMessage(`${fromName} Mob`, fromColor);
                    this.systemMessage(`   ↓ becomes ↓`, "#AAAAAA");
                    this.systemMessage(`${toName} Summon`, toColor);
                });

                return;
            }

            // uranium
            if (gemstone === "uranium") {
                if (tier < 4) {
                    this.systemMessage("Gemstones must be Legendary+ (4)", "#ff5e5e");
                    return;
                }

                const URANIUM_INDEX = list?.findIndex(i => i?.name === "Uranium") ?? -1;

                if (!list || URANIUM_INDEX < 0) {
                    this.systemMessage("Uranium item not found.", "#ff5e5e");
                    return;
                }

                const uranium = list[URANIUM_INDEX];
                const tierData = uranium?.uraniumTiers?.[tier];

                if (!tierData) {
                    this.systemMessage(`No data for Uranium tier ${tier}`, "#ff5e5e");
                    return;
                }

                const duration = tierData.duration ?? 0;
                const min = tierData.min ?? 0;
                const max = tierData.max ?? 0;

                const minName = rarityOrder[min] ?? min;
                const maxName = rarityOrder[max] ?? max;

                this.systemMessage(`Uranium Tier ${tier}:`, "#7dff7d");
                this.systemMessage(`- Freeze Duration: ${duration}ms`, "#FFFFFF");
                this.systemMessage(`- Minimum mob rarity required: ${minName}`, tiers[min]?.color || "#FFFFFF");
                this.systemMessage(`- Maximum mob rarity (capped): ${maxName}`, tiers[max]?.color || "#FFFFFF");

                return;
            }

            // amulet of fire
            if (gemstone === "amuletoffire" || gemstone === "fire.aura" || gemstone === "fireaura") {
                if (tier < 6) {
                    this.systemMessage("Amulets must be Ultra+ (6)", "#ff5e5e");
                    return;
                }

                if (!list) {
                    this.systemMessage("Item list not found.", "#ff5e5e");
                    return;
                }

                const fireAura = list.find(i => i?.name === "fire.aura");

                if (!fireAura) {
                    this.systemMessage("fire.aura not found.", "#ff5e5e");
                    return;
                }

                const rawDamage =
                    fireAura?.damage ??
                    fireAura?.dmg ??
                    fireAura?.auraDamage;

                if (rawDamage == null) {
                    this.systemMessage("Base aura damage not found.", "#ff5e5e");
                    return;
                }

                const baseDamage = Array.isArray(rawDamage)
                    ? rawDamage[Math.min(tier, rawDamage.length - 1)]
                    : rawDamage;

                if (baseDamage == null) {
                    this.systemMessage("Base aura damage not found.", "#ff5e5e");
                    return;
                }

                const scaledDamage = baseDamage * petalTierMultiplier(tier);

                const sizes = globalThis.PETAL_RARITY_SIZES;
                const sizeScale = sizes[tier] ?? sizes[sizes.length - 1];

                const formattedDamage = formatAmountNoX(scaledDamage);
                const formattedSize = formatAmountNoX(sizeScale);

                this.systemMessage(`Amulet of Fire Tier ${tier}:`, "#ffaa00");
                this.systemMessage(
                    `- Aura Damage: ${formattedDamage}`,
                    "#ff6a00"
                );
                this.systemMessage(
                    `- Aura Size: ${formattedSize}`,
                    "#7ad7ff"
                );
                return;
            }

            this.systemMessage(`Unknown gemstone: ${gemstone}`, "#ff5e5e");
            return;
        }

        // xp
        if (commandCheck("/xp")) {
            const requiredXP = xpForLevel(this.level);
            const remainingXP = Math.max(0, requiredXP - this.xp);
            const progress = requiredXP > 0
                ? (this.xp / requiredXP) * 100
                : 100;

            const formatXP = n => {
                const formatted = formatNumber(n);
                return formatted.replace(/(\.\d*?[1-9])0+([a-zA-Z]*)$|\.0+([a-zA-Z]*)$/, "$1$2$3");
            };

            this.systemMessage(
                `Level: ${this.level} | XP: ${formatXP(this.xp)} / ${formatXP(requiredXP)} (${progress.toFixed(2)}%) | Remaining: ${formatXP(remainingXP)} XP`,
                "#b3ff5d"
            );

            return;
        }

        // disable announcements
        if (commandCheck("/da") || commandCheck("/disableannouncements")) {
            this.disableAnnouncements = !this.disableAnnouncements;

            this.systemMessage(
                `Announcements ${this.disableAnnouncements ? "disabled" : "enabled"}.`,
                this.disableAnnouncements ? "#ff5555" : "#b3ff5d"
            );

            return;
        }

        if (commandCheck("/coords")) {
            this.systemMessage(`Your position: ${this.body?.x}, ${this.body?.y}`)
        }
        if (commandCheck("/title")) {
            if (!requireOwner()) return;

            const title = parseTitleCommand(e.substring(6));

            if (title.error) {
                this.systemMessage(title.error, "#ffaa00");
                return;
            }

            Client.broadcastTitle(title.text, title.color, title.duration);
            return;
        }

        if (commandCheck("/craft")) {

            if (this.isCrafting) {
                this.systemMessage("Craft already in progress.", "#DE1F1F");
                return;
            }
            this.isCrafting = true;

            try {

                const args = e.substring(6).trim().split(/\s+/).filter(Boolean);
                const MAX_PETALS_PER_COMMAND = 10000000000000000;
                const PETALS_PER_ATTEMPT = 5;

                const craftChances = {
                    common: 100,
                    uncommon: 64,
                    rare: 32,
                    epic: 16,
                    legendary: 8,
                    mythic: 4,
                    ultra: 2,
                    super: 1,
                    ancient: 0.5,
                    omega: 0.4,
                    eternal: 0.3,
                    unique: 0.2,
                    hyper: 0.1,
                    galaxium: 0.09,
                    millom: 0.08,
                    fictional: 0.07,
                    transcestrial: 0.05,
                    chaos: 0.0425,
                    absiorcadinary: 0.035,
                    absolutefictional: 0.0275,
                    nullified: 0.02,
                    hyperfixation: 0.01,
                    atlantical: 0.001,
                    alpha: 0.0009,
                    finalist: 0.0008,
                    epsilation: 0.0007,
                    improbable: 0.0006,
                    izolational: 0.0005,
                    chronodynamic: 0.0001,
                    multiversal: 0.00001
                };

                const pityIncrements = {
                    uncommon: 0.5,
                    rare: 0.4,
                    epic: 0.3,
                    legendary: 0.2,
                    mythic: 0.1,
                    ultra: 0.05,
                    super: 0.04,
                    ancient: 0.016,
                    omega: 0.013,
                    eternal: 0.01,
                    unique: 0.008,
                    hyper: 0.0072,
                    galaxium: 0.0065,
                    millom: 0.0057,
                    fictional: 0.005,
                    transcestrial: 0.004,
                    chaos: 0.0026,
                    absiorcadinary: 0.002,
                    absolutefictional: 0.0004,
                    nullified: 0.00029,
                    hyperfixation: 0.00027,
                    atlantical: 0.00025,
                    alpha: 0.000238,
                    finalist: 0.00022,
                    epsilation: 0.00021,
                    improbable: 0.0002,
                    izolational: 0.00013,
                    chronodynamic: 0.0001,
                    multiversal: 0.00004
                };

                const AttemptsForBigPityIncrements = {
                    uncommon: 10,
                    rare: 20,
                    epic: 30,
                    legendary: 40,
                    mythic: 50,
                    ultra: 80,
                    super: 100,
                    ancient: 120,
                    omega: 150,
                    eternal: 200,
                    unique: 250,
                    hyper: 275,
                    galaxium: 300,
                    millom: 350,
                    fictional: 400,
                    transcestrial: 450,
                    chaos: 500,
                    absiorcadinary: 600,
                    absolutefictional: 700,
                    nullified: 900,
                    hyperfixation: 1100,
                    atlantical: 2000,
                    alpha: 4500,
                    finalist: 9000,
                    epsilation: 9500,
                    improbable: 10000,
                    izolational: 15000,
                    chronodynamic: 20000,
                    multiversal: 50000
                };

                const rarityOrder = Object.keys(craftChances);

                const formatChance = n => {
                    if (n >= 1) return n.toFixed(2).replace(/\.?0+$/, "");
                    if (n >= 0.01) return n.toFixed(3).replace(/\.?0+$/, "");
                    if (n >= 0.001) return n.toFixed(4).replace(/\.?0+$/, "");
                    return n.toFixed(6).replace(/\.?0+$/, "");
                };

                this.craftAttempts ??= {};

                for (const r of rarityOrder) {
                    const val = this.craftAttempts[r];

                    if (typeof val === "number") {
                        const arr = new Array(128);
                        if (val > 0) arr[10] = val;
                        this.craftAttempts[r] = arr;
                    }

                    else if (Array.isArray(val)) {
                        continue;
                    }

                    else if (!val || typeof val !== "object") {
                        this.craftAttempts[r] = new Array(128);
                    }

                    else {
                        this.craftAttempts[r] = craftAttemptsToArray({ [r]: val })[r];
                    }
                }

                if (args.length === 0) {

                    let delay = 0;

                    for (const rarity of rarityOrder) {

                        const rarityObj = Object.values(tiers)
                            .find(r => r.name.toLowerCase().replace(/\s+/g, "") === rarity);

                        const base = craftChances[rarity];
                        const bigReq = AttemptsForBigPityIncrements[rarity];

                        const prngText = bigReq
                            ? ` | PRNG starts at attempt: ${bigReq}`
                            : "";

                        setTimeout(() => {
                            this.systemMessage(
                                `${rarityObj?.name || rarity}: ${formatChance(base)}%${prngText}`,
                                rarityObj?.color || "#ffffff"
                            );
                        }, delay);

                        delay += 500;
                    }

                    setTimeout(() => {
                        this.systemMessage("Usage: /craft [rarity] [petal] <amount>", "#ffe65d");
                        this.systemMessage("To view pity: /pity", "#ffe65d");
                    }, delay + 500);

                    return;
                }

                // Rarity names can be multiple words (e.g. Absolute Fictional),
                // so match the longest leading token run before falling back to a numeric index.
                let rarityIndex = -1;
                let rarityTokenCount = 0;
                for (let i = args.length; i > 0; i--) {
                    const candidate = args.slice(0, i).join(" ").toLowerCase().replace(/\s+/g, "");
                    const found = rarityOrder.indexOf(candidate);
                    if (found !== -1) {
                        rarityIndex = found;
                        rarityTokenCount = i;
                        break;
                    }
                }
                if (rarityIndex === -1 && args.length > 0 && !isNaN(args[0])) {

                    const num = parseInt(args[0], 10);

                    if (num >= 0 && num < rarityOrder.length) {
                        rarityIndex = num;
                        rarityTokenCount = 1;
                    }

                }
                args.splice(0, rarityTokenCount);
                const rawAmount = !isNaN(args.at(-1)) ? parseInt(args.pop(), 10) : null;
                const petalArg = args.join(" ").toLowerCase();

                if (!petalArg) {
                    this.systemMessage("Invalid petal.", "#DE1F1F");
                    return;
                }


                if (rarityIndex === -1 || rarityIndex === rarityOrder.length - 1) {
                    this.systemMessage("Invalid or max rarity.", "#DE1F1F");
                    return;
                }

                if (petalArg === "basic") {
                    this.systemMessage("This petal cant be crafted.", "#DE1F1F");
                    return;
                }

                const nextRarityIndex = rarityIndex + 1;
                const nextRarity = tiers[nextRarityIndex]
                    ?.name.toLowerCase()
                    .replace(/\s+/g, "");
                // announce flags set below by migrated logic

                const upName = tiers[nextRarityIndex].name;

                const petalIndex = Object.values(petalConfigs)
                    .findIndex(p => p.name.toLowerCase() === petalArg);

                if (petalIndex === -1) {
                    this.systemMessage("Invalid petal.", "#DE1F1F");
                    return;
                }

                const rarityName = tiers[rarityIndex].name;
                const bucket = this.inventory?.[rarityName] || {};
                let owned = Number(bucket[petalIndex] || 0);

                if (owned < PETALS_PER_ATTEMPT) {
                    this.systemMessage("You need at least 5 of the same petal and rarity.", "#DE1F1F");
                    return;
                }

                let usable = rawAmount == null ? owned : Math.min(rawAmount, owned);
                usable = Math.min(usable, MAX_PETALS_PER_COMMAND);

                if (usable < PETALS_PER_ATTEMPT) {
                    this.systemMessage("You need at least 5 of the same petal and rarity.", "#DE1F1F");
                    return;
                }

                // CRAFT LOOP
                let spent = 0;
                let attempts = 0;
                let successes = 0;

                this.craftAttempts[nextRarity] ??= new Array(128);

                let pity = Number(
                    this.craftAttempts[nextRarity][petalIndex] || 0
                );

                const baseChance = craftChances[nextRarity];
                const normalPityInc = pityIncrements[nextRarity] || 0;
                const bigPityReq = AttemptsForBigPityIncrements[nextRarity];

                let effectiveP = baseChance / 100;

                if (baseChance < 1) {

                    let survival = 1;
                    let avgAttempts = 0;

                    for (let i = 0; i < 100000; i++) {

                        avgAttempts += survival;

                        let c = baseChance + i * normalPityInc;

                        if (bigPityReq && i >= bigPityReq) {
                            c += (i - bigPityReq + 1) * 2.5;
                        }

                        if (c > 100) c = 100;

                        survival *= 1 - c / 100;

                        if (survival < 1e-12) break;
                    }

                    effectiveP = 1 / avgAttempts;
                }

                let gained = 0;

                while (
                    owned >= PETALS_PER_ATTEMPT &&
                    usable - spent >= PETALS_PER_ATTEMPT
                ) {
                    const remaining = usable - spent;

                    if (remaining < 1) break;

                    let bonusPity = 0;

                    if (bigPityReq && pity >= bigPityReq) {
                        const extraFails = pity - bigPityReq + 1;
                        bonusPity = extraFails * 2.5;
                    }

                    let chance =
                        baseChance +
                        (pity * normalPityInc) +
                        bonusPity;

                    if (chance > 100) chance = 100;


                    // MASS BATCH 
                    if (chance < 1 && usable - spent > 1000) {

                        const p = chance / 100;

                        const remainingPool = Math.min(
                            owned,
                            usable - spent
                        );

                        if (remainingPool >= 1e5) {

                            const avgCost = (5 * p) + (2.5 * (1 - p));
                            const n = Math.floor(remainingPool / avgCost);

                            if (n > 0) {

                                const mean = n * effectiveP;
                                const std = Math.sqrt(n * effectiveP * (1 - effectiveP));

                                const u1 = Math.random() || 1e-12;
                                const u2 = Math.random() || 1e-12;

                                const z =
                                    Math.sqrt(-2 * Math.log(u1)) *
                                    Math.cos(2 * Math.PI * u2);

                                let varianceBoost = 1.35;
                                let luckBoost = 1;

                                if (p <= 0.00001) {
                                    varianceBoost = 3.5;
                                    luckBoost = 1.75;
                                }
                                else if (p <= 0.0001) {
                                    varianceBoost = 2.25;
                                    luckBoost = 1.35;
                                }

                                let batchSuccesses =
                                    Math.round((mean * luckBoost) + z * std * varianceBoost);

                                if (batchSuccesses < 0) batchSuccesses = 0;
                                if (batchSuccesses > n) batchSuccesses = n;

                                const used = Math.min(
                                    remainingPool,
                                    Math.floor(n * avgCost * 0.97)
                                );

                                spent += used;
                                owned -= used;

                                successes += batchSuccesses;
                                gained += batchSuccesses;
                                attempts += n;

                                pity = batchSuccesses > 0 ? 0 : pity + n;

                                continue;
                            }
                        }

                        const simAttempts = Math.min(
                            Math.floor(remainingPool / 2.5),
                            1000
                        );

                        if (simAttempts > 0) {

                            let batchSuccesses = 0;
                            let localSpent = 0;
                            let localPity = pity;

                            for (let i = 0; i < simAttempts; i++) {

                                if (owned - localSpent < 5) break;
                                if (usable - spent - localSpent < 5) break;

                                let rollChance =
                                    baseChance +
                                    (localPity * normalPityInc);

                                if (bigPityReq && localPity >= bigPityReq) {
                                    rollChance +=
                                        (localPity - bigPityReq + 1) * 2.5;
                                }

                                if (rollChance > 100) rollChance = 100;

                                if (Math.random() * 100 < rollChance) {
                                    localSpent += 5;
                                    batchSuccesses++;
                                    localPity = 0;
                                } else {
                                    let loss = (Math.random() * 4 | 0) + 1;
                                    localSpent += loss;
                                    localPity++;
                                }
                            }

                            spent += localSpent;
                            owned -= localSpent;

                            successes += batchSuccesses;
                            gained += batchSuccesses;
                            attempts += simAttempts;

                            pity = localPity;
                            continue;
                        }
                    }

                    const guaranteed = chance >= 100;
                    const roll = guaranteed ? 0 : Math.random() * 100;

                    // success
                    if (guaranteed || roll < chance) {

                        if (remaining < PETALS_PER_ATTEMPT) {
                            break;
                        }

                        owned -= PETALS_PER_ATTEMPT;
                        spent += PETALS_PER_ATTEMPT;

                        successes++;
                        attempts++;
                        gained++;

                        pity = 0;
                    }

                    // fail
                    else {

                        let loss = (Math.random() * 4 | 0) + 1;

                        if (loss > remaining) {
                            break;
                        }

                        if (loss > owned) loss = owned;

                        owned -= loss;
                        spent += loss;

                        pity++;
                        attempts++;
                    }
                }

                if (pity > 0) {
                    this.craftAttempts[nextRarity][petalIndex] = pity;
                } else {
                    delete this.craftAttempts[nextRarity][petalIndex];
                }

                if (owned <= 0) bucket[petalIndex] = 0;
                else bucket[petalIndex] = owned;

                if (gained > 0) {

                    this.inventory[tiers[nextRarityIndex].name] ??= {};
                    this.inventory[tiers[nextRarityIndex].name][petalIndex] =
                        (this.inventory[tiers[nextRarityIndex].name][petalIndex] || 0) + gained;
                }

                const up = tiers[nextRarityIndex];

                // announcements, same thresholds as announceCraft so chat and protocol
                // crafting cannot drift apart
                if (successes > 0) {

                    if (nextRarityIndex >= CRAFT_ANNOUNCE_RARITY) {
                        state.clients.forEach(c => c.systemMessage(
                            `${this.username} has crafted ${successes} ${tiers[nextRarityIndex].name} ${petalArg}${successes !== 1 ? "s" : ""}`,
                            tiers[nextRarityIndex].color));
                        broadcastCraft(this.username, petalConfigs[petalIndex]?.name ?? petalArg, tiers[nextRarityIndex].name, tiers[nextRarityIndex].color, successes);
                    }

                } else {

                    // failures announce from Fictional upwards
                    if (nextRarityIndex >= CRAFT_FAIL_ANNOUNCE_RARITY) {
                        state.clients.forEach(c => c.systemMessage(
                            `${this.username} failed to craft ${tiers[nextRarityIndex].name} ${petalArg} after ${attempts} failed attempt${attempts !== 1 ? "s" : ""}.`,
                            "#ff5555"));
                        broadcastCraft(this.username, petalConfigs[petalIndex]?.name ?? petalArg, tiers[nextRarityIndex].name, tiers[nextRarityIndex].color, 0);
                    }

                }

                if (successes === 0) {

                    this.systemMessage(
                        `Craft failed after ${attempts} attempts. (${owned} left)`,
                        "#DE1F1F"
                    );

                } else {

                    this.systemMessage(
                        `Crafted ${successes} ${tiers[nextRarityIndex].name} ${petalArg}${successes !== 1 ? "s" : ""}. (${owned} left)`,
                        tiers[nextRarityIndex].color
                    );
                }

            } catch (err) {

                console.error("Craft command failed:", err);
                this.systemMessage("Craft failed due to an internal error.", "#DE1F1F");

            } finally {

                this.isCrafting = false;

            }

            return;
        }


        // /addall
        if (commandCheck("/addall")) {
            (async () => {
                if (!requireOwner()) return;

                const args = e.slice(7).trim().split(/\s+/).filter(Boolean);

                if (args.length < 1) {
                    this.systemMessage("Usage: /addall [rarity]", "#ffaa00");
                    return;
                }

                const rarityArg = args[0];
                let rarityIndex = null;

                if (!isNaN(rarityArg)) {
                    rarityIndex = parseInt(rarityArg);
                } else {
                    const lower = rarityArg.toLowerCase();

                    for (let i = 0; i < tiers.length; i++) {
                        if (tiers[i].name.toLowerCase() === lower) {
                            rarityIndex = i;
                            break;
                        }
                    }
                }

                if (rarityIndex === null || rarityIndex < 0 || rarityIndex >= tiers.length) {
                    this.systemMessage(`Invalid rarity: ${rarityArg}`, "#ff5555");
                    return;
                }

                const rarity = tiers[rarityIndex];
                const available = allPossiblePetals(rarityIndex);

                if (available.length === 0) {
                    this.systemMessage(`No petals are obtainable at ${rarity.name}.`, "#ffaa00");
                    return;
                }

                if (!this.inventory[rarity.name]) this.inventory[rarity.name] = {};

                for (const petalIndex of available) {
                    this.inventory[rarity.name][petalIndex] = (this.inventory[rarity.name][petalIndex] || 0) + 1;
                }

                accounts.saveClient(this);

                this.systemMessage(`Added all ${available.length} obtainable ${rarity.name} petals to your inventory!`, "#55ff55");
            })();

            return;
        }

        // /rarities
        if (commandCheck("/rarities")) {
            for (let i = 0; i < tiers.length; i++) {
                this.systemMessage(`${i} - ${tiers[i].name}`, tiers[i].color || "#FFFFFF");
            }

            this.systemMessage("Use in commands like:", "#ffe65d");
            this.systemMessage("/drops common beetle", "#3bedb5");
            this.systemMessage("/drops 0 beetle", "#3bedb5");
            return;
        }

        // /drops
        if (commandCheck("/drops")) {
            const args = e.substring(6).trim().split(/\s+/).filter(Boolean);

            if (args.length < 2) {
                this.systemMessage("Usage: /drops <rarity> <mob>", "#ffe65d");
                this.systemMessage("Example: /drops common beetle", "#3bedb5");
                return;
            }

            let rarityArg = normalizeName(args[0]);

            const shortcuts = {
                u: "uncommon",
                leg: "legendary",
                ul: "ultra",
                gala: "galaxium",
                trans: "transcestrial",
                null: "nullified",
                final: "finalist",
                epsi: "epsilation",
                izo: "izolational",
                chro: "chronodynamic",
                abs: "absolutefictional"
            };

            if (shortcuts[rarityArg]) {
                rarityArg = shortcuts[rarityArg];
            }

            const normalizedRarityOrder = globalThis.RARITY_ORDER.map(r => normalizeName(r));

            let rarityIndex;

            if (!isNaN(rarityArg)) {
                rarityIndex = parseInt(rarityArg);
            } else {
                rarityIndex = normalizedRarityOrder.indexOf(rarityArg);
            }

            if (rarityIndex < 0 || rarityIndex >= globalThis.RARITY_ORDER.length) {
                this.systemMessage(`Invalid rarity: ${args[0]}`, "#DE1F1F");
                return;
            }

            const mob = findMobByName(args.slice(1).join(" "));

            if (!mob) {
                this.systemMessage(`Mob not found: ${args.slice(1).join(" ")}`, "#DE1F1F");
                return;
            }

            const rows = DROP_LOOKUP?.[mob.name]?.[rarityIndex];

            if (!rows || rows.length === 0) {
                this.systemMessage("No drop table found.", "#DE1F1F");
                return;
            }

            this.systemMessage(
                `${globalThis.RARITY_ORDER[rarityIndex]} ${mob.name}:`,
                tiers[rarityIndex]?.color || "#FFFFFF"
            );

            for (const row of rows) {
                const totalWeight = row.entries.reduce((sum, entry) => sum + entry.weight, 0);

                this.systemMessage("----------------------------------------------", "#FFFFFF");

                for (const entry of row.entries) {
                    const itemRarity = globalThis.RARITY_ORDER[entry.rarity] ?? `Tier ${entry.rarity}`;

                    this.systemMessage(
                        `- ${itemRarity} ${getItemName(entry.index)}${formatAmount(entry.amount)} : ${formatPercent(entry.weight)}%`,
                        "#FFFFFF"
                    );
                }

                const missing = 100 - totalWeight;

                if (missing > 0.00001) {
                    this.systemMessage(`- Nothing : ${formatPercent(missing)}%`, "#FFFFFF");
                }
            }

            return;
        }
        // /mobcount
        if (commandCheck("/mobcount")) {
            if (!requireOwner()) return;

            const actual = Array.from(state.entities.values()).filter(e =>
                e.type === ENTITY_TYPES.MOB &&
                !e.friendly &&
                e.countsTowardsMobCount &&
                !e.health?.isDead
            ).length;

            this.systemMessage(
                `livingMobCount: ${state.livingMobCount} | Actual mobs: ${actual} | maxMobs: ${state.maxMobs} | Difference: ${state.livingMobCount - actual}`,
                actual === state.livingMobCount ? "#55ff55" : "#ff5555"
            );

            return;
        }

        // /spawnmob
        if (commandCheck("/spawnmob")) {
            if (!requireOwner()) return;

            const args = e.substring(9).trim().split(/\s+/).filter(Boolean);

            if (args.length < 4) {
                this.systemMessage("Usage: /spawnmob [rarity] [mob] <boss> [x] [y] <amount> <duration>, or ~ ~ for your position", "#ffaa00");
                return;
            }

            const rawRarity = args.shift();

            let rarityIndex = null;

            if (!isNaN(rawRarity)) {
                rarityIndex = parseInt(rawRarity, 10);
            } else {
                const lower = rawRarity.toLowerCase();

                for (let i = 0; i < tiers.length; i++) {
                    if (tiers[i].name.toLowerCase() === lower) {
                        rarityIndex = i;
                        break;
                    }
                }
            }

            if (rarityIndex == null || rarityIndex < 0 || rarityIndex >= tiers.length) {
                this.systemMessage("Invalid rarity.", "#ff5555");
                return;
            }

            // Optional "boss" marker, anywhere between the mob name and the
            // coordinates. It is removed before the name/coordinate parser runs.
            let isBossSpawn = false;
            const bossArgIndex = args.findIndex(arg => arg.toLowerCase() === "boss");

            if (bossArgIndex !== -1) {
                args.splice(bossArgIndex, 1);
                isBossSpawn = true;
            }

            let despawnDuration = null;

            // Optional duration at the end of the command.
            // "permanent" prevents the mob from despawning.
            const lastArg = args.at(-1);

            if (lastArg?.toLowerCase() === "permanent") {
                despawnDuration = Infinity;
                args.pop();
            } else if (args.length >= 5 && !isNaN(lastArg) && Number(lastArg) >= 0) {
                despawnDuration = Number(args.pop());
            }

            let amount = 1;
            let x;
            let y;

            // "~ ~" spawns at the feet of whoever typed the command, so the coords
            // are pulled out before the numeric branches below look at them
            const tildes = args.filter(arg => arg === "~").length;

            if (tildes >= 2) {
                // strip every tilde, not just trailing ones, then take the amount
                // from the end. Popping from the end alone would read the amount off
                // the mob name side of "/spawnmob 5 beetle ~ ~ 10".
                for (let i = args.length - 1; i >= 0; i--) {
                    if (args[i] === "~") args.splice(i, 1);
                }

                if (args.length && !isNaN(args.at(-1))) amount = Math.max(1, parseInt(args.pop(), 10));

                if (!this.body) {
                    this.systemMessage("You need to be alive to use ~ ~.", "#ff5555");
                    return;
                }

                x = this.body.x;
                y = this.body.y;
            } else if (args.length >= 4 && !isNaN(args.at(-1)) && !isNaN(args.at(-2)) && !isNaN(args.at(-3))) {
                amount = Math.max(1, parseInt(args.pop(), 10));
                y = Number(args.pop());
                x = Number(args.pop());
            } else if (args.length >= 3 && !isNaN(args.at(-1)) && !isNaN(args.at(-2))) {
                y = Number(args.pop());
                x = Number(args.pop());
            } else {
                this.systemMessage("Coordinates required. Usage: /spawnmob [rarity] [mob] [x] [y] <amount>, or ~ ~ for your position", "#ff5555");
                return;
            }

            const mobName = args.join(" ");
            const typeIndex = mobConfigs.findIndex(m => m?.name?.toLowerCase() === mobName.toLowerCase());

            if (typeIndex === -1) {
                this.systemMessage(`Mob "${mobName}" not found.`, "#ff5555");
                return;
            }

            const config = mobConfigs[typeIndex];
            let spawned = 0;

            for (let i = 0; i < amount; i++) {
                try {
                    let mob;

                    if (isBossSpawn) {
                        mob = createBoss({ x, y }, config, rarityIndex);
                    } else {
                        mob = new Mob({ x, y });
                        mob.define(config, rarityIndex);
                        mob.x = x;
                        mob.y = y;
                    }

                    if (mob && despawnDuration !== null) {
                        mob.despawnDuration = despawnDuration;
                        mob.despawnStartTime = performance.now();
                    }

                    spawned++;
                } catch (err) {
                    console.error("[spawnmob]", mobName, rarityIndex, err);
                }
            }

            if (isBossSpawn && spawned > 0) {
                announceBossSpawn(config, rarityIndex);
            }

            this.systemMessage(
                `Spawned ${spawned} ${tiers[rarityIndex].name} ${config.name}${spawned !== 1 ? "s" : ""}${isBossSpawn ? " (boss)" : ""}.`,
                "#55ff55"
            );

            return;
        }

        // /godmode
        if (commandCheck("/godmode")) {
            if (!requireOwner()) return;

            if (!this.body) {
                this.systemMessage("You need to be alive to use this command.", "#ff5555");
                return;
            }

            this.body.setGodmode(!this.body._godmode);
            console.log(`[gm] ${this.username} godmode ${this.body._godmode ? "on" : "off"} via chat`);
            this.systemMessage(
                `Godmode ${this.body._godmode ? "enabled" : "disabled"}.`,
                "#55ff55"
            );

            return;
        }

        // /die
        if (commandCheck("/die")) {
            if (this.body) {
                this.body.destroy();
                return;
            }

            this.systemMessage("You are already dead.", "#ff5555");
            return;
        }

        // /killmob
        if (commandCheck("/killmob")) {
            if (!requireOwner()) return;

            const raw = e.substring(8).trim();

            if (!raw) {
                this.systemMessage("Usage: /killmob <mobID>", "#ffaa00");
                return;
            }

            const mobID = parseInt(raw);

            if (isNaN(mobID)) {
                this.systemMessage("Invalid mob ID.", "#ff5555");
                return;
            }

            let target = null;

            for (const ent of state.entities.values()) {
                if (ent.type === ENTITY_TYPES.MOB && ent.id === mobID) {
                    target = ent;
                    break;
                }
            }

            if (!target) {
                this.systemMessage(`Mob with ID ${mobID} not found.`, "#ff5555");
                return;
            }

            if (target.health && !target.health.isDead) {
                target.health.set(0);
                this.systemMessage(`Mob ${mobID} killed successfully.`, "#55ff55");
            } else {
                this.systemMessage(`Mob ${mobID} is already dead.`, "#ffaa00");
            }

            return;
        }

        // /killall
        if (commandCheck("/killall")) {
            if (!requireAdmin()) return;

            const args = e.substring(8).trim().split(/\s+/);

            if (args.length < 1 || !args[0]) {
                this.systemMessage("Usage: /killall [rarity] <mobname>", "#ffaa00");
                return;
            }

            const rarityArg = args[0];
            const mobArg = args.slice(1).join(" ");

            let rarityValue = null;

            if (!isNaN(rarityArg)) {
                rarityValue = parseInt(rarityArg);
            } else {
                const lower = rarityArg.toLowerCase();

                for (let i = 0; i < tiers.length; i++) {
                    if (tiers[i].name.toLowerCase() === lower) {
                        rarityValue = i;
                        break;
                    }
                }
            }

            if (rarityValue === null) {
                this.systemMessage(`Rarity "${rarityArg}" not found.`, "#ff5555");
                return;
            }

            let mobName = null;

            if (mobArg) {
                mobName = mobArg.toLowerCase();

                if (!mobConfigs.some(m => m?.name?.toLowerCase() === mobName)) {
                    this.systemMessage(`Mob "${mobArg}" not found.`, "#ff5555");
                    return;
                }
            }

            let killed = 0;

            // Use a snapshot so deathEvent replacements aren't processed in this pass.
            for (const ent of [...state.entities.values()]) {
                if (ent.type !== ENTITY_TYPES.MOB || ent.rarity !== rarityValue) continue;

                if (
                    mobName !== null &&
                    ent.config?.name?.toLowerCase() !== mobName &&
                    ent.name?.toLowerCase() !== mobName
                ) continue;

                if (
                    ent.health &&
                    ent.parent?.type !== ENTITY_TYPES.PLAYER &&
                    (ent.team === -69 || ent.config?.name === "Assembler") &&
                    !ent.health.isDead
                ) {
                    // Remove administratively without triggering combat loot rewards.
                    ent.adminKilled = true;
                    ent.destroy();
                    killed++;
                }
            }

            this.systemMessage(`${killed} mobs killed.`, "#55ff55");

            return;
        }

        // /resetmobs
        if (commandCheck("/resetmobs")) {
            if (!requireOwner()) return;

            const mobs = [];

            for (const ent of state.entities.values()) {
                if (ent.type === ENTITY_TYPES.MOB && ent.health && !ent.health.isDead) {
                    mobs.push(ent);
                }
            }

            const total = mobs.length;

            this.systemMessage(`Resetting ${total} mobs in batches...`, "#ffaa00");

            let index = 0;

            const interval = setInterval(() => {
                let killed = 0;

                while (index < mobs.length && killed < 50) {
                    mobs[index++].health?.set?.(0);
                    killed++;
                }

                if (index >= mobs.length) {
                    clearInterval(interval);
                    this.systemMessage(`Finished. Removed ${total} mobs.`, "#55ff55");
                }
            }, 50);

            return;
        }
    }

    chatMessage(username, message, color) {
        this.talk(CLIENT_BOUND.CHAT_MESSAGE, {
            type: 0,
            username: username,
            message: message,
            color: color
        });
    }

    systemMessage(message, color) {
        this.talk(CLIENT_BOUND.CHAT_MESSAGE, {
            type: 1,
            message: message,
            color: color
        });
    }

    /**
     * Minecraft-style title: big text shown in the centre of the screen.
     * The duration is in seconds; the client fades it in and out.
     */
    title(text, color = "#FFFFFF", duration = 5) {
        this.talk(CLIENT_BOUND.TITLE, {
            text: text,
            color: color,
            duration: duration
        });
    }

    /** Send a title to every connected player. */
    static broadcastTitle(text, color = "#FFFFFF", duration = 5) {
        for (const client of state.clients.values()) {
            client.title(text, color, duration);
        }
    }

    talk(type, data) {
        const writer = new Writer(true);
        writer.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
        writer.setUint16(this.id);
        writer.setUint8(type);

        switch (type) {
            case CLIENT_BOUND.KICK: // Kick packet
            case CLIENT_BOUND.DEATH: // Death packet
                writer.setStringUTF8(data);
                break;
            case CLIENT_BOUND.ROOM_UPDATE: // Room update packet
                writer.setFloat32(data.width);
                writer.setFloat32(data.height);
                writer.setUint8(data.isRadial ? 1 : 0);
                writer.setUint8(data.biome);
                break;
            case CLIENT_BOUND.JSON_MESSAGE: // JSON message packet
                writer.setStringUTF8(JSON.stringify(data));
                break;
            case CLIENT_BOUND.CHAT_MESSAGE: // Chat message packet
                writer.setUint8(data.type);

                if (data.type === 0) {
                    writer.setStringUTF8(data.username);
                }

                writer.setStringUTF8(data.message);
                writer.setStringUTF8(data.color);
                break;
            case CLIENT_BOUND.TITLE: // Title packet
                writer.setStringUTF8(data.text);
                writer.setStringUTF8(data.color);
                writer.setFloat32(data.duration);
                break;
            case CLIENT_BOUND.SQUAD:
            case CLIENT_BOUND.TRADE:
            case CLIENT_BOUND.MOBS_KILLED:
                writer.setStringUTF8(JSON.stringify(data));
                break;
            case CLIENT_BOUND.CRAFT_INIT: // Craft init packet
                if (!state.useCraftingProtocol) {
                    return;
                }

                // Also send pity data
                for (let i = 0; i < tiers.length; i++) {
                    for (let j = 0; j < petalConfigs.length; j++) {
                        this.craftAttempts[tiers[i].name] ??= {};
                        this.craftAttempts[tiers[i].name][j] ??= 0;
                        const attempts = this.craftAttempts[tiers[i].name][j];
                        writer.setFloat32(craftManager.calculateChance(i, attempts));
                    }
                }
                break;
            case CLIENT_BOUND.CRAFT_RESULT: // Craft result packet
                if (!state.useCraftingProtocol) {
                    return;
                }

                if (data.error) {
                    writer.setUint8(1);
                    writer.setStringUTF8(data.errorMsg);
                } else {
                    writer.setUint8(0);
                    writer.setUint8(data.rarity);
                    writer.setUint8(data.petalId);
                    writer.setUint32(data.crafted);
                    writer.setUint32(data.attempts);
                    writer.setFloat32(data.pity);
                }
                break;
        }

        state.router.postMessage(writer.build());
    }

    onClose() {
        Trade.leave(this);

        if (this.verified) {
            console.log(`Client ${this.id} (${this.username}) disconnected.`);

            handleSquadLeave(this);

            const onlineCount = state.clients.size - 1;

            state.clients.forEach(client => {
                if (client !== this) client.systemMessage(`${this.username} has left the game. (${onlineCount} players online)`, "#00f2ff");
            });

            this.body?.destroy();

            accounts.saveClient(this);
        } else {
            console.log(`Client ${this.id} disconnected`);
        }

        state.alivePlayers = state.alivePlayers.filter(m => m.id !== this.id);
        state.playerCount = Math.max(0, state.playerCount - 1);
        state.clients.delete(this.id);
    }

    terminate() {
        // The id has to go out as two little-endian bytes: the router reads it back
        // with u8ToU16. As a single byte every id above 255 was truncated, so the
        // router closed some other socket and the kicked client stayed in the game.
        state.router.postMessage(new Uint8Array([ROUTER_PACKET_TYPES.CLOSE_CLIENT, this.id & 0xFF, this.id >> 8 & 0xFF]));
    }

    syncBodySlot(i) {
        if (!this.body) {
            return;
        }

        const slot = this.slots[i];

        if (slot) {
            this.body.setSlot(i, slot.id, slot.rarity);
        } else {
            this.body.clearSlot(i);
        }
    }

    kick(reason = "Unknown Reason") {
        handleSquadLeave(this);
        this.talk(CLIENT_BOUND.KICK, reason);
        this.body?.destroy();
        this.terminate();
    }

    // Sends the full inventory with exact Float64 counts, so stacks above the
    // legacy Uint16 limit of 65535 arrive intact. Matches the
    // UNUSED_INVENTORY_UPDATE layout both frontends already parse.
    syncInventoryExact() {
        const entries = [];

        tiers.forEach((tier, tierIndex) => {
            const petals = this.inventory[tier.name];
            if (!petals) return;

            for (const id of Object.keys(petals)) {
                const amount = petals[id];
                // Zero counts are sent as 0 so the client deletes the entry.
                // Skipping them would leave a stale ghost behind.
                entries.push([tierIndex, parseInt(id), amount > 0 ? amount : 0]);
            }
        });

        const writer = new Writer(true);
        writer.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
        writer.setUint16(this.id);
        writer.setUint8(CLIENT_BOUND.UNUSED_INVENTORY_UPDATE);
        writer.setUint16(entries.length);

        for (const [tierIndex, petalId, amount] of entries) {
            writer.setUint8(tierIndex);
            writer.setUint16(petalId);
            writer.setFloat64(amount);
        }

        state.router.postMessage(writer.build());
    }

    worldUpdate() {
        if (!this.verified) {
            return;
        }

        // Exact inventory sync (Float64 amounts, no 65535 cap). Both production
        // and current frontends already read packet 110; the legacy Uint16
        // fields below stay untouched for compatibility.
        const now = performance.now();
        if (now - (this.__lastInvSync ?? 0) >= 1000) {
            this.__lastInvSync = now;
            this.syncInventoryExact();
        }

        if (this.body !== null) {
            this.camera.x = this.body.x;
            this.camera.y = this.body.y;
            this.camera.fov = 1256 + this.body.extraVision;

            this.slotRatios = [];

            for (let i = 0; i < this.body.petalSlots.length; i++) {
                this.slotRatios.push(this.body.petalSlots[i].displayRatio);
            }
        }

        const writer = new Writer(true);
        writer.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
        writer.setUint16(this.id);
        writer.setUint8(CLIENT_BOUND.WORLD_UPDATE);

        writer.setFloat32(this.camera.x);
        writer.setFloat32(this.camera.y);
        writer.setFloat32(this.camera.fov);
        writer.setUint8(this.camera.lightingBoost);
        writer.setUint32(this.body ? this.body.id : 0);

        this.camera.see(writer);

        // GUI
        writer.setUint8(this.slots.length);
        for (let i = 0; i < this.slots.length; i++) {
            const slot = this.slots[i];
            writer.setUint8(slot ? 1 : 0);

            if (slot) {
                writer.setUint8(slot.id);
                writer.setUint8(slot.rarity);
                writer.setFloat32(this.slotRatios[i] ?? 0);
            }
        }

        writer.setUint8(this.secondarySlots.length);
        for (let i = 0; i < this.secondarySlots.length; i++) {
            const slot = this.secondarySlots[i];
            writer.setUint8(slot ? 1 : 0);

            if (slot) {
                writer.setUint8(slot.id);
                writer.setUint8(slot.rarity);
            }
        }

        if (state.isWaves) {
            writer.setUint8(1);
            writer.setUint16(state.currentWave);
            writer.setUint16(state.livingMobCount);
            writer.setUint16(state.maxMobs);
            writer.setUint16(state.aliveMobs.length);

            for (const entity of state.aliveMobs) {
                writer.setUint8(entity.index);
                writer.setUint8(entity.rarity);
            }
        } else {
            writer.setUint8(0);
        }

        writer.setUint8(state.alivePlayers.length);
        for (const entity of state.alivePlayers) {
            writer.setUint8(entity.team);
            writer.setUint8(entity.highestRarity);
            writer.setFloat32(entity.xp / 10000);
            writer.setStringUTF8(entity.lootName());
        }

        writer.setUint8(state.playerCount);

        writer.setUint16(this.level);
        writer.setFloat32(this.levelProgress);

        tiers.forEach(tier => {
            this.lastSentInventory[tier.name] ??= {};

            const petals = this.inventory[tier.name];
            const petalIds = [];

            // Optimization: Only send updates for petal amounts that actually changed
            for (let id in petals) {
                if (petals[id] !== this.lastSentInventory[tier.name][id]) {
                    petalIds.push(id);
                    this.lastSentInventory[tier.name][id] = petals[id];
                }
            }

            writer.setUint16(petalIds.length);
            petalIds.forEach(id => {
                writer.setUint16(parseInt(id));
                // Clamped: the exact count arrives through packet 110 below.
                // Without the clamp an over-large count wraps modulo 65536.
                writer.setUint16(Math.min(65535, petals[id]));
            });
        });

        const tracked = state.alivePlayers.slice(0, 255);
        writer.setUint8(0xFE);
        writer.setUint8(tracked.length);

        for (const entity of tracked) {
            writer.setUint32(entity.body?.id ?? 0);
            writer.setFloat32(entity.body?.x ?? 0);
            writer.setFloat32(entity.body?.y ?? 0);
        }

        if (state.gamemode === GAMEMODES.MAZE) {
            const alliesWriter = new Writer(true);
            alliesWriter.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
            alliesWriter.setUint16(this.id);
            alliesWriter.setUint8(251);
            alliesWriter.setUint8(state.alivePlayers.length);

            for (const entity of state.alivePlayers) {
                alliesWriter.setUint32(entity.body?.id ?? 0);
                alliesWriter.setFloat32(entity.body?.x ?? 0);
                alliesWriter.setFloat32(entity.body?.y ?? 0);
                alliesWriter.setUint8(entity.team);
                alliesWriter.setUint8(entity.highestRarity);
                alliesWriter.setStringUTF8(entity.lootName());
            }

            state.router.postMessage(alliesWriter.build());
        }

        const worldPacket = writer.build();

        state.router.postMessage(worldPacket);

        if (this.camera.dropAmounts.size > 0) {
            const dropAmountsWriter = new Writer(true);
            dropAmountsWriter.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
            dropAmountsWriter.setUint16(this.id);
            dropAmountsWriter.setUint8(250);
            dropAmountsWriter.setUint16(this.camera.dropAmounts.size);

            this.camera.dropAmounts.forEach((amount, id) => {
                dropAmountsWriter.setUint32(id);
                dropAmountsWriter.setUint32(amount);
                dropAmountsWriter.setUint16(0);
            });

            state.router.postMessage(dropAmountsWriter.build());
        }

        if (this.mobsKilledDirty && performance.now() - this.lastMobsKilledSent > 750) {
            this.mobsKilledDirty = false;
            this.lastMobsKilledSent = performance.now();
            this.talk(CLIENT_BOUND.MOBS_KILLED, this.mobsKilled);
        }

        if (globalThis._MAP_CELLS?.length) {
            this.__sentTerrainScores ??= false;

            if (!this.__sentTerrainScores) {
                this.__sentTerrainScores = true;

                const cells = globalThis._MAP_CELLS ?? [];

                const terrainWriter = new Writer(true);

                terrainWriter.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
                terrainWriter.setUint16(this.id);
                terrainWriter.setUint8(CLIENT_BOUND.TERRAIN_SCORES);

                terrainWriter.setUint32(cells.length);

                for (const cell of cells) {
                    terrainWriter.setUint32(cell.x);
                    terrainWriter.setUint32(cell.y);
                    terrainWriter.setFloat32(cell.score ?? 0);
                }

                state.router.postMessage(terrainWriter.build());
            }
        }

        // Send gradient configuration to edited clients once.
        if (!this.__sentGradients) {
            this.__sentGradients = true;

            const gradientWriter = new Writer(true);

            gradientWriter.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
            gradientWriter.setUint16(this.id);
            gradientWriter.setUint8(CLIENT_BOUND.CUSTOM_GRADIENTS);

            gradientWriter.setUint8(tiers.length);

            tiers.forEach((tier, index) => {
                gradientWriter.setUint8(index);

                if (tier.gradient) {
                    const g = tier.gradient;

                    gradientWriter.setUint8(1);
                    gradientWriter.setUint8(1);

                    gradientWriter.setStringUTF8(g.soft ?? "");
                    gradientWriter.setStringUTF8(g.base ?? "");
                    gradientWriter.setStringUTF8(g.mid ?? "");
                    gradientWriter.setStringUTF8(g.glow ?? "");
                    gradientWriter.setStringUTF8(g.border ?? "");
                    gradientWriter.setStringUTF8(g.back ?? "");

                    gradientWriter.setUint8(g.particlecount ?? 2);
                    gradientWriter.setStringUTF8(g.particleglowcolor ?? "");
                    gradientWriter.setStringUTF8(g.particledotcolor ?? "");
                    gradientWriter.setStringUTF8(g.particleshadowcolor ?? "");

                } else if (tier.gradient_2) {
                    const g = tier.gradient_2;

                    gradientWriter.setUint8(1);
                    gradientWriter.setUint8(2);

                    gradientWriter.setUint8(g.lines ?? 1);
                    gradientWriter.setFloat32(g.size ?? 0.15);

                    gradientWriter.setUint32(g.delay ?? 1000);
                    gradientWriter.setUint32(g.cycleDelay ?? 0);

                    gradientWriter.setFloat32(g.speed ?? 1);

                    gradientWriter.setUint8(
                        (g.reversed_animation ?? false) ? 1 : 0
                    );

                    gradientWriter.setStringUTF8(g.linecolor ?? "#ffffff");
                    gradientWriter.setStringUTF8(g.lineglow ?? "#ffffff");
                    gradientWriter.setStringUTF8(g.border ?? "");
                    gradientWriter.setStringUTF8(g.back ?? "");

                    gradientWriter.setUint8(g.particlecount ?? 2);
                    gradientWriter.setStringUTF8(g.particleglowcolor ?? "");
                    gradientWriter.setStringUTF8(g.particledotcolor ?? "");
                    gradientWriter.setStringUTF8(g.particleshadowcolor ?? "");

                } else if (tier.gradient_3) {
                    const g = tier.gradient_3;

                    gradientWriter.setUint8(1);
                    gradientWriter.setUint8(3);

                    const rings = Array.isArray(g.rings) ? g.rings : [];
                    gradientWriter.setUint8(rings.length);

                    for (const ring of rings) {
                        gradientWriter.setStringUTF8(ring.color ?? "#ffffff");
                        gradientWriter.setStringUTF8(
                            ring.glow ?? ring.ringglow ?? ring.color ?? "#ffffff"
                        );
                    }

                    gradientWriter.setUint32(g.delay ?? 180);
                    gradientWriter.setUint32(g.cycleDelay ?? 0);
                    gradientWriter.setFloat32(g.speed ?? 1.9);

                    gradientWriter.setUint8(
                        (g.reversed_animation ?? g.revert_animation) ? 1 : 0
                    );

                    gradientWriter.setStringUTF8(g.border ?? "");
                    gradientWriter.setStringUTF8(g.back ?? "");

                    gradientWriter.setUint8(g.particlecount ?? 2);
                    gradientWriter.setStringUTF8(g.particleglowcolor ?? "");
                    gradientWriter.setStringUTF8(g.particledotcolor ?? "");
                    gradientWriter.setStringUTF8(g.particleshadowcolor ?? "");

                } else {
                    gradientWriter.setUint8(0);
                }
            });

            state.router.postMessage(gradientWriter.build());
        }

        if (!this.__sentDropTables) {
            this.__sentDropTables = true;

            const dropTablesJSON = getDropTablesJSON();

            if (!dropTablesJSON) return;

            const dropTablesWriter = new Writer(true);

            dropTablesWriter.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
            dropTablesWriter.setUint16(this.id);
            dropTablesWriter.setUint8(CLIENT_BOUND.DROP_TABLES);
            dropTablesWriter.setStringUTF8(dropTablesJSON);

            state.router.postMessage(dropTablesWriter.build());
        }
    }

    sendRoom() {
        this.talk(CLIENT_BOUND.ROOM_UPDATE, state);
    }

    /** @param {Drop} drop */
    addDrop(drop) {
        this.camera.dropsToAdd.push(drop);
    }

    /** @param {Drop} drop */
    removeDrop(drop) {
        this.camera.dropsToRemove.push(drop);
    }
}

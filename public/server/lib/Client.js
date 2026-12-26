import { devEggCheats, Entity, Mob, Player } from "./Entity.js";
import { Reader, Writer, CLIENT_BOUND, ENTITY_FLAGS, ENTITY_MODIFIER_FLAGS, ROUTER_PACKET_TYPES, SERVER_BOUND, ENTITY_TYPES, DEV_CHEAT_IDS, WEARABLES } from "../../lib/protocol.js";
import { mobConfigs, mobIDOf, petalConfigs, tiers } from "./config.js";
import { applyArticle, colors, totalSPForLevel, xpForLevel } from "../../lib/util.js";
import craftManager from "./CraftManager.js";
import { broadcastPetalEvent, broadcastRareSpawn, createMazeRoom, createRoom, deleteRoom, getMainRoom, joinRoom, listRooms, pickupAnnounceRarity, roomOfClient, switchRoom } from "./rooms.js";
import { loadClient, saveAll, saveClient } from "./save.js";
import initTerrain from "./initTerrain.js";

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
    /\b[cĆćĈĉČčĊċÇçḈḉȻȼꞒꞓꟄꞔƇƈɕ]+[hĤĥȞȟḦḧḢḣḨḩḤḥḪḫH̱ẖĦħⱧⱨꞪɦꞕΗНн]+[iÍíi̇́Ììi̇̀ĬĭÎîǏǐÏïḮḯĨĩi̇̃ĮįĮ́į̇́Į̃į̇̃ĪīĪ̀ī̀ỈỉȈȉI̋i̋ȊȋỊịꞼꞽḬḭƗɨᶖİiIıＩｉ1lĺľļḷḹl̃ḽḻłŀƚꝉⱡɫɬꞎꬷꬸꬹᶅɭȴＬｌ]+[nŃńǸǹŇňÑñṄṅŅņṆṇṊṋṈṉN̈n̈ƝɲŊŋꞐꞑꞤꞥᵰᶇɳȵꬻꬼИиПпＮｎ]+[kḰḱǨǩĶķḲḳḴḵƘƙⱩⱪᶄꝀꝁꝂꝃꝄꝅꞢꞣ]+[sŚśṤṥŜŝŠšṦṧṠṡŞşṢṣṨṩȘșS̩s̩ꞨꞩⱾȿꟅʂᶊᵴ]*\b/
];

const tripsFilter = message => patterns.some(p => p.test(message));

const getDropTablesJSON = () => {
    const dropTables = globalThis.DROP_TABLES;

    return dropTables ? JSON.stringify(dropTables) : null;
};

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

    constructor(state) {
        this.state = state;
    }

    /** @param {Writer} writer */
    see(writer) {
        const retrieved = this.state.viewsSpatialHash.retrieve({
            _AABB: {
                x1: this.x - this.fov / 1.85,
                y1: this.y - this.fov / 1.85,
                x2: this.x + this.fov / 1.85,
                y2: this.y + this.fov / 1.85
            }
        });

        const retrievedIDs = new Set(retrieved.map(entity => entity.id));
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
                        cache.isNew = true;
                        this.mobCache.set(entity.id, cache);
                    }

                    this.mobCache.get(entity.id).update(entity);
                } break;
            }
        });

        this.playerCache.forEach(cache => {
            if (!retrievedIDs.has(cache.id)) {
                writer.setUint32(cache.id);
                writer.setUint8(ENTITY_FLAGS.DIE);
                this.playerCache.delete(cache.id);
                return;
            }

            cache.pipe(writer);
        });

        writer.setUint32(0);

        this.petalCache.forEach(cache => {
            if (!retrievedIDs.has(cache.id)) {
                writer.setUint32(cache.id);
                writer.setUint8(ENTITY_FLAGS.DIE);
                this.petalCache.delete(cache.id);
                return;
            }

            cache.pipe(writer);
        });

        writer.setUint32(0);

        this.mobCache.forEach(cache => {
            if (!retrievedIDs.has(cache.id)) {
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
        });

        writer.setUint32(0);

        this.dropsToRemove.forEach(drop => {
            writer.setUint32(drop.id);
        });

        writer.setUint32(0);

        this.dropsToAdd.length = 0;
        this.dropsToRemove.length = 0;

        this.state.pentagrams.forEach(pentagram => {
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
            if (!this.state.pentagrams.has(cache.id)) {
                cache.kill(writer);
                this.markerCache.delete(cache.id);
            }
        });

        writer.setUint32(0);

        this.state.lightning.forEach(lightning => {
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
            if (!this.state.lightning.has(id)) {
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
        this.skills = { ...client.skills };
        this.spentSP = client.spentSP;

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

function effLevel(lv) {
    return lv + (lv === 9 ? 1 : 0);
}
const SKILL_DEFS = [
    { key: "reload", name: "Reload", costs: [2, 4, 7, 10, 13, 15, 18, 20, 23], effect: x => `reload x${Math.pow(0.8425, effLevel(x)).toFixed(2)}` },
    { key: "useTime", name: "Use Time", costs: [2, 3, 6, 9, 11, 14, 16, 18, 20], effect: x => `use time x${Math.pow(0.8425, effLevel(x)).toFixed(2)}` },
    { key: "petalHP", name: "Petal HP", costs: [2, 3, 5, 7, 9, 10, 12, 14, 15], effect: x => `petal HP x${Math.pow(1.15, effLevel(x)).toFixed(2)}` },
    { key: "eggHP", name: "Egg HP", costs: [2, 3, 6, 8, 10, 11, 13, 16, 17], effect: x => `egg summon HP x${Math.pow(1.15, effLevel(x)).toFixed(2)}` },
    { key: "regen", name: "Regeneration", costs: [2, 3, 5, 7, 9, 10, 12, 14, 15], effect: x => `regen x${Math.pow(1.15, effLevel(x)).toFixed(2)}` },
    { key: "duplicator", name: "Duplicator", costs: [4, 9, 13, 17, 21], effect: x => `+${x} copy on 2+ progeny petals` + (x >= 3 ? `, +1 count in slots 0-${Math.min(2, x - 3)}` : "") },
    { key: "maxHP", name: "Max HP", costs: [2, 4, 7, 9, 12, 14, 17, 18, 20], effect: x => `max HP x${Math.pow(1.3, effLevel(x)).toFixed(2)}` },
    { key: "slots", name: "Loadout Slots", costs: [3, 5, 8, 10, 13, 15, 18, 20, 23], effect: x => `+${effLevel(x)} slots` },
    { key: "magnetism", name: "Magnetism", costs: [9, 13], effect: x => `+${x * 750} pickup range` },
];
function skillKeyFromName(name) {
    const n = String(name || "").toLowerCase().replace(/[_-]/g, "");
    if (n === "reload") return "reload";
    if (n === "usetime") return "useTime";
    if (n === "petalhp") return "petalHP";
    if (n === "egghp" || n === "egg") return "eggHP";
    if (n === "regen" || n === "regeneration") return "regen";
    if (n === "duplicator" || n === "dup") return "duplicator";
    if (n === "maxhp") return "maxHP";
    if (n === "slots" || n === "slot") return "slots";
    if (n === "magnetism" || n === "magnet") return "magnetism";
    return null;
}

export default class Client {
    /** @type {Map<number, Client>} */
    static clients = new Map();

    /** @type {Map<number,Disconnect>} */
    static disconnects = new Map();

    constructor(id, userId, masterPermissions = 0, state) {
        this.state = state;
        this.id = id;
        this.verified = false;
        this.username = "unknown";
        this.userId = userId;
        this.nameColor = ["#FFFFFF", "#D85555"][+masterPermissions];
        this.masterPermissions = +masterPermissions;
        this.inventory = {};
        this.craftAttempts = {};
        this.handlingCraft = false;
        this.mobsKilled = {};
        this.mobsKilledDirty = true;
        this.lastMobsKilledSent = 0;
        this.camera = new Camera(this.state);

        /**
         * A record of the inventory values last sent to the client.
         */
        this.lastSentInventory = {};

        /** @type {Player|null} */
        this.body = null;

        this.state.clients.set(id, this);
        console.log(`Client ${id} connected`);

        this.team = false;
        if (this.state.isTDM) {
            this.team = 0;
            if (this.state.teamCount > 0) {
                this.team = ((this.id - 1) % this.state.teamCount) + 1;
            }
        }

        this.slots = new Array(5).fill(null).map(() => ({ id: 0, rarity: 0 }));
        this.slotRatios = new Array(5).fill(0).map(() => 0);
        this.secondarySlots = new Array(5).fill(null).map(() => null);
        this.level = 1;
        this.xp = 1;
        this.skills = { reload: 0, useTime: 0, petalHP: 0, eggHP: 0, regen: 0, duplicator: 0, maxHP: 0, slots: 0, magnetism: 0 };
        this.spentSP = 0;
        this.devCheats = { petalHP: 1, petalDamage: 1, useTime: 1, reload: 1, moveSpeed: 1, damageTaken: 1, eggHP: 1, eggDamage: 1 };

        this.lastChat = 0;
        this.frownyMessages = 0;
        this._profileLoaded = false;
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

        let slots = this.skillSlotCount;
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

    recordMobKill(mobIndex, rarity) {
        const entry = (this.mobsKilled[mobIndex] ??= { tiers: {} });
        entry.tiers[rarity] = (entry.tiers[rarity] ?? 0) + 1;
        this.mobsKilledDirty = true;
    }

    get skillSlotCount() {
        return 5 + effLevel(this.skills.slots);
    }

    get availableSP() {
        return totalSPForLevel(this.level) - this.spentSP;
    }

    get petalHPMult() {
        let mult = Math.pow(1.15, effLevel(this.skills.petalHP)) * this.devCheats.petalHP;
        for (const slot of this.slots) if (slot?.config?.name === "Dead Leaf") mult *= 1 + (-60 + 15 * slot.rarity) / 100;
        return Math.max(0.01, mult);
    }

    get eggHPMult() {
        return Math.pow(1.15, effLevel(this.skills.eggHP ?? 0)) * this.devCheats.eggHP;
    }

    get petalDamageMult() {
        return this.devCheats.petalDamage;
    }

    get reloadMult() {
        let mult = Math.pow(0.8425, effLevel(this.skills.reload)) * this.devCheats.reload;
        for (const slot of this.slots) {
            if (slot?.config?.name === "Golden Leaf") mult *= 1 - (2.5 + 2.5 * slot.rarity) / 100;
            if (slot?.config?.name === "Dead Leaf") mult *= 1.05;
        }
        return Math.max(0.01, mult);
    }

    get useTimeMult() {
        return Math.pow(0.8425, effLevel(this.skills.useTime)) * this.devCheats.useTime;
    }

    get regenMult() {
        return Math.pow(1.15, effLevel(this.skills.regen));
    }

    get maxHPMult() {
        return Math.pow(1.3, effLevel(this.skills.maxHP));
    }

    get healthAdjustement() {
        return 200 * Math.pow(11634 / 200, (Math.min(this.level, 55) - 1) / 54) * this.maxHPMult * 4;
    }

    get bodyDamageAdjustment() {
        return 10 * Math.pow(1454.2 / 10, (Math.min(this.level, 55) - 1) / 54) / 3;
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
        for (let i = 0; i < this.secondarySlots.length; i++) {
            if (!this.secondarySlots[i]) {
                this.secondarySlots[i] = {
                    id: drop.index,
                    rarity: drop.rarity
                };
                amount--;
                break;
            }
        }
        if (amount > 0) {
            const rarity = tiers[drop.rarity].name;
            if (!this.inventory[rarity][drop.index]) {
                this.inventory[rarity][drop.index] = 0;
            }
            this.inventory[rarity][drop.index] += amount;
        }
        if (drop.rarity >= pickupAnnounceRarity) {
            broadcastPetalEvent(this.username, petalConfigs[drop.index].name, drop.rarity, "picked up", drop.amount ?? 1);
        }
        return true;
    }

    /**
     * @param {Reader} reader
     */
    onMessage(reader) {
        switch (reader.getUint8()) {
            case SERVER_BOUND.PING:
                this.talk(CLIENT_BOUND.PONG);
                break;
            case SERVER_BOUND.VERIFY:
                if (this.verified) return this.kick("Already verified");

                this.username = reader.getStringUTF8();
                const lowercase = this.username.toLowerCase();
                for (const room of listRooms()) {
                    room.state.clients.forEach(other => {
                        if (other !== this && other.verified && (other.userId === this.userId || other.username?.toLowerCase() === lowercase)) {
                            saveClient(other);
                            other.kick("Logged in from another page");
                        }
                    });
                }
                this.verified = true;
                console.log(`Client ${this.id} verified as ${this.username}`);
                this.talk(CLIENT_BOUND.READY);
                this.sendRoom();
                this.state.sendTerrain(this.id);
                tiers.forEach(tier => {
                    this.inventory[tier.name] = {};
                    this.craftAttempts[tier.name] = {};
                });

                if (this.userId === this.state.secretKey && this.masterPermissions < 1) this.nameColor = "#F5D230";

                const dc = Client.disconnects.get(this.userId);

                if (dc) {
                    this.level = dc.level;
                    this.xp = dc.xp;
                    this.slots = dc.slots;
                    this.secondarySlots = dc.secondarySlots;
                    this.team = dc.team;
                    this.inventory = dc.inventory;
                    this.craftAttempts = dc.craftAttempts;
                    this.mobsKilled = dc.mobsKilled ?? {};
                    this.skills = { ...this.skills, ...(dc.skills ?? {}) };
                    this.spentSP = dc.spentSP ?? 0;
                    this.mobsKilledDirty = true;
                    this.addXP(0);

                    if (dc.body) {
                        this.body = dc.body;
                        this.body.client = this;
                    }

                    clearTimeout(dc.timeout);
                    Client.disconnects.delete(this.userId);
                    this._profileLoaded = true;

                    console.log(`Client ${this.id} reconnected as ${this.username}`);
                } else {
                    loadClient(this);
                }
                tiers.forEach(tier => {
                    this.inventory[tier.name] ??= {};
                    this.craftAttempts[tier.name] ??= {};
                });
                {
                    const fragId = petalConfigs.findIndex(petal => petal.name === "Fragment");
                    const mjolnirId = petalConfigs.findIndex(petal => petal.name === "Mjolnir");
                    if (fragId >= 0 && mjolnirId >= 0) tiers.forEach((tier, rarity) => {
                        if (rarity < 8) return;
                        const count = this.inventory[tier.name][fragId] ?? 0;
                        if (count > 0) {
                            this.inventory[tier.name][mjolnirId] = (this.inventory[tier.name][mjolnirId] ?? 0) + count;
                            delete this.inventory[tier.name][fragId];
                        }
                    });
                }
                this.state.playerCount++;
                
                if (this.state.useCraftingProtocol) {
                    this.talk(CLIENT_BOUND.CRAFT_INIT);
                }

                break;
            case SERVER_BOUND.SPAWN:
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                if (!this._profileLoaded) {
                    this._profileLoaded = true;
                    if (loadClient(this)) {
                        console.log(`Client ${this.id} loaded profile for ${this.username}`);
                    }
                }

                if (this.body && !this.body.health.isDead) {
                    return;
                }

                this.body = new Player(this.state, this.state.getPlayerSpawn(this));
                this.body.name = this.username;
                this.body.nameColor = this.nameColor;
                this.body.client = this;
                this.body.health.set(this.healthAdjustement);
                this.body.damage = this.bodyDamageAdjustment;
                this.addXP(0)
                this.enforceSingleYggdrasil();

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

                if (this.state.isTDM || this.state.isHoleRoom) {
                    this.body.team = -this.team;
                }
                this.state.alivePlayers.push(this);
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
                    this.body.moveStrength = Math.min(1, Math.max(0, reader.getFloat32())) * this.body.speed * this.devCheats.moveSpeed;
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
                        this.body.moveStrength = this.body.speed * this.devCheats.moveSpeed;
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
                        if (moverIndex >= this.slots.length || !tiers[moveeRarity] || !this.inventory[tiers[moveeRarity].name][moveeIndex]) return;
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
                        if (this.slots[moverIndex].id !== moverPetalIndex || this.slots[moverIndex].rarity !== moverRarity) return;
                        if (!this.inventory[inventoryRarity][moverPetalIndex]) {
                            this.inventory[inventoryRarity][moverPetalIndex] = 0;
                        }
                        this.inventory[inventoryRarity][moverPetalIndex] += 1;

                        this.slots[moverIndex].id = moveeIndex;
                        this.slots[moverIndex].rarity = moveeRarity;
                        this.syncBodySlot(moverIndex);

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
                        if (!this.secondarySlots[moverIndex]) return;
                        moverPetalIndex = this.secondarySlots[moverIndex]?.id;
                        inventoryRarity = tiers[this.secondarySlots[moverIndex]?.rarity]?.name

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

                if (this.masterPermissions < 1 || !this.body || this.body.health.isDead) {
                    return;
                }

                switch (reader.getUint8()) {
                    case DEV_CHEAT_IDS.TELEPORT: {
                        this.body.x += reader.getFloat32();
                        this.body.y += reader.getFloat32();
                    } break;
                    case DEV_CHEAT_IDS.GODMODE: {
                        this.body.health.invulnerable = !this.body.health.invulnerable;
                    } break;
                    case DEV_CHEAT_IDS.CHANGE_TEAM: {
                        const e = this.state.entities.get(reader.getUint32());

                        if (e) {
                            this.body.team = e.team;
                        }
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

                        const mob = new Mob(this.state, this.state.random());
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

                        const client = this.state.clients.get(clientID);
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
                            client.syncBodySlot(slotID);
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

                        const client = this.state.clients.get(clientID);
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
                            entitiesSize: this.state.entities.size,
                            clients: Array.from(this.state.clients.values()).map(client => ({
                                id: client.id,
                                username: client.username,
                                verified: client.verified,
                                masterPermissions: client.masterPermissions,
                                team: client.team,
                                level: client.level,
                                xp: client.xp
                            })),
                            key: this.state.secretKey
                        });
                    } break;
                }
            } break;
            case SERVER_BOUND.CHAT_MESSAGE: {
                if (!this.verified) {
                    this.kick("Not verified");
                    return;
                }

                const message = reader.getStringUTF8();
                if (message.includes("squad") && message.startsWith("/")) {
                    const ssplit = message.split(" ");
                    const _split = message.split("_");
                    let msg = null;
                    function findSquad(t) {
                        let found = null
                        this.state.squads.forEach((data, key) => {
                            if (data.members.includes(t)) {
                                found = {key: data, key: data}
                            }
                        })
                        return found
                    }
                    if (message.startsWith("/new_squad")) {
                        let found = false;
                        this.state.squads.forEach((data, key) => {
                            if (data.members.includes(this)) {
                                found = true;
                            }
                        })
                        if (found) {
                            return this.systemMessage("You are already in a squad.", "#de00cb");
                        }
                        function randomString() {
                            const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
                            let result = "";

                            for (let i = 0; i < 6; i++) {
                                result += chars[Math.floor(Math.random() * chars.length)];
                            }

                            return result;
                        }
                        const string = randomString();
                        this.state.squads.set(string, {leader: this.username, members: [this], public: false, kicks: []})
                        this.systemMessage(`Squad ${string} created.`, "#de00cb");
                    }
                    if (message.startsWith("/set_squad_public")) {
                        let found = false;
                        this.state.squads.forEach((data, key) => {
                                if (data.members.includes(this)) {
                                    found = true;
                                    if (data.leader === this.username) {
                                        data.public = true;
                                        this.systemMessage("Squad is now public.", "#de00cb")
                                    }
                                    else {
                                        this.systemMessage("You are not the leader of this squad.", "#de00cb")
                                    }
                                }
                            })
                        found === false && this.systemMessage("You are not in a squad.", "#de00cb")
                    }
                    if (message.startsWith("/squad_code")) {
                        let found = false;
                        this.state.squads.forEach((data, key) => {
                                if (data.members.includes(this)) {
                                    this.systemMessage(`Squad code: ${key}`, "#de00cb")
                                    found = true;
                                }
                            })
                        found === false && this.systemMessage("You are not in a squad.", "#de00cb")
                    }
                    if (message.startsWith("/find_public_squad")) {
                        let found = false;
                        this.state.squads.forEach((data, key) => {
                            if (data.members.includes(this)) {
                                found = true;
                            }
                        })
                        if (found) {
                            return this.systemMessage("You are already in a squad.", "#de00cb");
                        }
                        this.state.squads.forEach((data, key) => {
                                if (data.public === true && !data.kicks.includes(this.username) && !data.members.includes(this)) {
                                    data.members.push(this);
                                    data.members.forEach( c => {
                                        c.systemMessage(`${this.username} has joined the squad.`, "#de00cb")
                                    })
                                    found = true;
                                }
                                else if (data.kicks.includes(this.username)) {
                                    this.systemMessage(`You have been kicked from squad ${key} already.`, "#de00cb")
                                }
                                else if (data.members.includes(this)) {
                                    this.systemMessage(`You are in the squad ${key} already.`, "#de00cb")
                                }
                            })
                        found === false && this.systemMessage("No public squads found.", "#de00cb")
                    }
                    if (message.startsWith("/set_squad_private")) {
                        let found = false;
                        this.state.squads.forEach((data, key) => {
                                if (data.members.includes(this)) {
                                    found = true;
                                    if (data.leader === this.username) {
                                        data.public = false;
                                        this.systemMessage("Squad is now private.", "#de00cb")  
                                    }
                                    else {
                                        this.systemMessage("You are not the leader of this squad.", "#de00cb")
                                    }
                                }
                            })
                            found === false && this.systemMessage("You are not in a squad.", "#de00cb")
                    }
                    if (message.startsWith("/leave_squad")) {
                        this.leaveSquad();
                    }
                    if (ssplit.length > 1) {
                        msg = ssplit[1];
                        if (message.startsWith("/squad ")) {
                            this.state.squads.forEach((data, key) => {
                                if (data.members.includes(this)) {
                                    data.members.forEach( c => {
                                        c.chatMessage(`[Squad] ${this.username}`, ssplit.slice(1).join(" "), "#de00cb")
                                    })
                                }
                            });
                        }
                        if (message.startsWith("/join_squad ")) {
                            let found = false;
                            this.state.squads.forEach((data, key) => {
                                if (data.members.includes(this)) {
                                    found = true;
                                }
                            })
                            if (found) {
                                return this.systemMessage("You are already in a squad.", "#de00cb");
                            }
                            this.state.squads.forEach((data, key) => {
                                if (key === msg && !data.members.includes(this) && !data.kicks.includes(this.username)) {
                                    data.members.push(this);
                                    data.members.forEach( c => {
                                        c.systemMessage(`${this.username} has joined the squad.`, "#de00cb")
                                    })
                                    found = true;
                                }
                            })
                            if (found === false) {
                                this.systemMessage(`Squad ${msg} not found.`, "#de00cb")
                            }
                        }
                        if (message.startsWith("/kick_squad ")) {
                            this.state.squads.forEach((data, key) => {
                                if (data.members.includes(this)) {
                                    if (data.leader === this.username) {
                                        const target = data.members.find(c => c.username === msg);
                                        if (target) {
                                            data.members = data.members.filter(c => c !== target);
                                            if (data.members.length === 0) {
                                                this.state.squads.delete(key);
                                            } else if (data.leader === target.username) {
                                                data.leader = data.members[0].username;
                                                data.members.forEach(c => {
                                                    c.systemMessage(`${data.leader} is now the squad leader.`, "#de00cb");
                                                });
                                            }
                                            data.kicks.push(target.username);
                                            target.systemMessage(`You have been kicked from the squad.`, "#de00cb");
                                            this.systemMessage(`Kicked ${target.username}.`, "#de00cb");
                                            data.members.forEach(c => {
                                                c.systemMessage(`${target.username} has been kicked from the squad.`, "#de00cb");
                                            });
                                        } else {
                                            this.systemMessage(`${msg} is not in your squad.`, "#de00cb");
                                        }
                                    }
                                    else {
                                        this.systemMessage("You are not the leader of this squad.", "#de00cb");
                                    }
                                }
                            });
                        }
                    }
                }
                if (message.startsWith("/token ")) {
                    const token = message.slice(7).trim();
                    if ((process.env.ADMIN_KEYS ?? "").split(",").filter(e => e.length > 3).includes(token)) {
                        this.devToken = true;
                        this.masterPermissions = 1;
                        this.nameColor = "#D85555";
                        this.systemMessage("Dev powers granted.", "#00FF00");
                    } else {
                        this.systemMessage("Invalid token.", "#ff5555");
                    }
                    return;
                }
                if (message === "/help") {
                    this.systemMessage("Commands:", "#de00cb");
                    this.systemMessage("/biome <name> - switch to a room by name (main for the main room)", "#de00cb");
                    this.systemMessage("/skills - show your skill tree and SP", "#de00cb");
                    this.systemMessage("/skill <name> - buy the next level (reload, usetime, petalhp, regen, duplicator, maxhp, slots, magnetism)", "#de00cb");
                    this.systemMessage("/skill reset - refund all SP", "#de00cb");
                    return;
                }

                if (message === "/new_room" || message.startsWith("/new_room ")) {
                    if (!this.isDev()) return;
                    const kind = message.split(" ")[1];
                    const room = kind === "maze" ? createMazeRoom({}) : createRoom({});
                    this.systemMessage(`Room ${room.id} (${room.name}) created.`, "#de00cb");
                    if (kind === "maze") {
                        initTerrain(room.state, room.state.biome).then(() => {
                            this.systemMessage(`Maze room ${room.id} ready.`, "#de00cb");
                            joinRoom(this, room.id);
                        }).catch(() => {
                            this.systemMessage(`Maze room ${room.id} terrain failed to load.`, "#ffaa00");
                            joinRoom(this, room.id);
                        });
                        return;
                    }
                    joinRoom(this, room.id);
                    return;
                }

                if (message === "/saveall") {
                    if (!this.isDev()) return;
                    const n = saveAll();
                    this.systemMessage(`Saved ${n} player(s).`, "#00FF00");
                }
                if (message === "/list_rooms") {
                    if (!this.isDev()) return;
                    listRooms().forEach(c => this.systemMessage(`${c.name}: ${c.id}`))
                }
                if (message === "/tpall" && this.isDev()) {
                    const myRoom = listRooms().find(r => r.state === this.state);
                    if (!myRoom) { this.systemMessage("Could not find your room.", "#FF0000"); return; }
                    const all = [];
                    for (const room of listRooms()) {
                        if (room === myRoom) continue;
                        for (const c of room.state.clients.values()) all.push(c);
                    }
                    for (const c of all) joinRoom(c, myRoom.id, { force: true });
                    this.systemMessage(`Teleported ${all.length} player(s) to ${myRoom.name}.`, "#00FF00");
                }
                if (message === "/delete_room") {
                    if (!this.isDev()) return;
                    deleteRoom(message.split(" ")[1] ? Number(message.split(" ")[1]) : 10000000)
                }
                if (message === "/biome" || message.startsWith("/biome ")) {
                    const arg = message.slice("/biome".length).trim();

                    if (!arg) {
                        return this.systemMessage("Usage: /biome [name] or /biome main", "#ffaa00");
                    }

                    if (/^\d+$/.test(arg)) {
                        return this.systemMessage("Joining by room id is admin-only. Use /biome with a room name.", "#ff5555");
                    }

                    let id = arg.toLowerCase() === "main" ? 0 : NaN;

                    if (isNaN(id)) {
                        const byName = listRooms().find(r => r.name.toLowerCase() === arg.toLowerCase());
                        if (byName) id = byName.id;
                    }

                    if (isNaN(id)) {
                        return this.systemMessage("Usage: /biome [name] or /biome main", "#ffaa00");
                    }

                    const targetRoom = listRooms().find(r => r.id === id);
                    if (targetRoom && (targetRoom.name.toLowerCase() === "eventmap" || targetRoom.id > 7) && !this.isDev()) {
                        return this.systemMessage("eventMap is dev-only.", "#ff5555");
                    }

                    if (joinRoom(this, id)) {
                        this.systemMessage(`Joined room ${id}.`, "#de00cb");
                    } else {
                        this.systemMessage("You are already in that room.", "#de00cb");
                    }
                    return;
                }

                if (message === "/join_room" || message.startsWith("/join_room ")) {
                    if (!this.isDev()) {
                        return this.systemMessage("Only exists2402 can use /join_room. Use /biome <name> to switch rooms.", "#ff5555");
                    }
                    const arg = message.slice("/join_room ".length).trim();

                    if (!arg) {
                        return this.systemMessage("Usage: /join_room [id|name] or /join_room main", "#ffaa00");
                    }

                    if (/^\d+$/.test(arg) && !this.isDev()) {
                        return this.systemMessage("Only exists2402 can join by room id.", "#ff5555");
                    }

                    let id = arg === "main" ? 0 : parseInt(arg, 10);

                    if (isNaN(id)) {
                        const byName = listRooms().find(r => r.name.toLowerCase() === arg.toLowerCase());
                        if (byName) id = byName.id;
                    }

                    if (isNaN(id)) {
                        return this.systemMessage("Usage: /join_room [id|name] or /join_room main", "#ffaa00");
                    }

                    if (joinRoom(this, id)) {
                        this.systemMessage(`Joined room ${id}.`, "#de00cb");
                    } else {
                        this.systemMessage("You are already in that room.", "#de00cb");
                    }
                    return;
                }
                if (message === "/givegallery") {
    if (!this.isDev()) return;
    for (let i = 0; i < mobConfigs.length; i++) {
        for (let r = 0; r < tiers.length; r++) {
            this.recordMobKill(i, r);
        }
    }
    this.systemMessage(`Gave 1 of each mob at every rarity (${mobConfigs.length} mobs).`, "#00FF00");
}
                if (message === "/give" || message.startsWith("/give ")) {
    if (!this.isDev()) return;
    const args = message.split(" ");
    const targetName = args[1];
    const rarity = Number(args[2]);
    const petalParts = args.slice(3).filter(Boolean);
    let amount = 1;
    if (petalParts.length > 1 && !isNaN(Number(petalParts[petalParts.length - 1]))) {
        amount = Math.max(1, Math.floor(Number(petalParts.pop())));
    }
    const petalName = petalParts.join(" ").trim();
    if (!targetName || isNaN(rarity) || !petalName) {
        return this.systemMessage("Usage: /give [username] [rarity] [petal] [amount]", "#ffaa00");
    }
    if (rarity < 0 || rarity > tiers.length - 1 || !tiers[rarity]) {
        return this.systemMessage(`Rarity must be 0-${tiers.length - 1}.`, "#ff5555");
    }
    const petalId = petalConfigs.findIndex(p => p.name.toLowerCase() === petalName.toLowerCase());
    if (petalId === -1) {
        return this.systemMessage(`Unknown petal: ${petalName}`, "#ff5555");
    }
    let target = null;
    for (const room of listRooms()) {
        for (const c of room.state.clients.values()) {
            if (c.username && c.username.toLowerCase() === targetName.toLowerCase()) { target = c; break; }
        }
        if (target) break;
    }
    if (!target) {
        return this.systemMessage(`Player not found: ${targetName}`, "#ff5555");
    }
    const tierName = tiers[rarity].name;
    if (!target.inventory[tierName]) target.inventory[tierName] = {};
    if (!target.inventory[tierName][petalId]) target.inventory[tierName][petalId] = 0;
    target.inventory[tierName][petalId] += amount;
    this.systemMessage(`Gave ${target.username} ${amount}x ${tierName} ${petalConfigs[petalId].name}.`, "#00FF00");
    if (target !== this) target.systemMessage(`You received ${amount}x ${tierName} ${petalConfigs[petalId].name}.`, "#00FF00");
}
                if (message === "/spawnmob" || message.startsWith("/spawnmob ")) {
                    if (!this.isDev()) return;
                    const args = message.split(" ").filter(Boolean);
                    let rarity = 0;
                    let spawnHealth = 1;
                    let spawnSize = 1;
                    let dropMult = 1;
                    let parts = args.slice(1);
                    if (parts.length && !isNaN(Number(parts[0]))) {
                        rarity = Math.max(0, Math.min(tiers.length - 1, Math.floor(Number(parts[0]))));
                        parts = parts.slice(1);
                    }
                    const trailing = [];
                    while (parts.length > 1 && trailing.length < 4 && !isNaN(Number(parts[parts.length - 1]))) {
                        trailing.unshift(Number(parts.pop()));
                    }
                    let amount = 1;
                    if (trailing.length === 4) {
                        spawnHealth = Math.max(0, trailing[0]);
                        spawnSize = Math.max(0, trailing[1]);
                        dropMult = Math.max(0, trailing[2]);
                        amount = Math.max(1, Math.floor(trailing[3]));
                    } else if (trailing.length === 3) {
                        spawnHealth = Math.max(0, trailing[0]);
                        spawnSize = Math.max(0, trailing[1]);
                        dropMult = Math.max(0, trailing[2]);
                    } else if (trailing.length === 2) {
                        spawnHealth = Math.max(0, trailing[0]);
                        spawnSize = Math.max(0, trailing[1]);
                    } else if (trailing.length === 1) {
                        if (Number.isInteger(trailing[0]) && trailing[0] > 1) amount = trailing[0];
                        else spawnHealth = Math.max(0, trailing[0]);
                    }
                    const name = parts.join(" ");
                    if (!name) {
                        return this.systemMessage("Usage: /spawnmob [rarity] [mob name] [health mult] [size mult] [drop mult] [amount]", "#ffaa00");
                    }
                    const index = mobConfigs.findIndex(m => m.name.toLowerCase() === name.toLowerCase());
                    if (index === -1) {
                        return this.systemMessage(`Unknown mob: ${name}`, "#ff5555");
                    }
                    const pos = this.body ? { x: this.body.x + 80, y: this.body.y } : this.state.random();
                    for (let i = 0; i < amount; i++) {
                        const angle = Math.random() * Math.PI * 2;
                        const dist = i === 0 ? 0 : 40 + Math.random() * 120;
                        const mob = new Mob(this.state, { x: pos.x + Math.cos(angle) * dist, y: pos.y + Math.sin(angle) * dist });
                        mob.define(mobConfigs[index], rarity);
                        mob.health.maxHealth = Math.max(1, mob.health.maxHealth * spawnHealth);
                        mob.health.health = mob.health.maxHealth;
                        mob.size *= spawnSize;
                        if (mob.segmentBodies) mob.segmentBodies.forEach(segment => segment.size *= spawnSize);
                        mob.dropMult = dropMult;
                        mob._AABB = mob.state.spatialHash.getAABB(mob);
                    }
                    if (rarity >= this.state.announceRarity && this.state.announceRarity > -1) this.state.clients.forEach(c => c.systemMessage(applyArticle(tiers[rarity].name, true) + " " + mobConfigs[index].name + " has spawned!", tiers[rarity].color));
                    broadcastRareSpawn(roomOfClient(this.id) ?? getMainRoom(), mobConfigs[index], rarity);
                    this.systemMessage(`Spawned ${amount}x ${mobConfigs[index].name} (health x${spawnHealth}, size x${spawnSize}, drops x${dropMult}).`, "#de00cb");
                    return;
                }
                if (message === "/skills") {
                    this.systemMessage("— Skills —", "#FFD700");
                    this.systemMessage(`Skill Points: ${this.availableSP} available (Level ${this.level})`, "#FFD700");
                    for (const def of SKILL_DEFS) {
                        const lv = this.skills[def.key];
                        const tier = lv === 0 ? null : tiers[lv - 1];
                        const next = lv >= def.costs.length ? "MAXED" : `next: ${def.costs[lv]} SP`;
                        this.systemMessage(`${def.name}: ${lv === 0 ? "Not learned" : tier.name} (${lv}/${def.costs.length}) — ${def.effect(lv)} — ${next}`, lv === 0 ? "#AAAAAA" : tier.color);
                    }
                    this.systemMessage("Use /skill <name> to buy, /skill reset to refund all.", "#AAAAAA");
                    return;
                }
                if (message === "/skill" || message.startsWith("/skill ")) {
                    const arg = message.slice("/skill".length).trim();
                    if (!arg) return this.systemMessage("Usage: /skill <name> or /skill reset", "#ffaa00");
                    if (arg.toLowerCase() === "reset") {
                        this.skills = { reload: 0, useTime: 0, petalHP: 0, eggHP: 0, regen: 0, duplicator: 0, maxHP: 0, slots: 0, magnetism: 0 };
                        this.spentSP = 0;
                        this.addXP(0);
                        if (this.body && !this.body.health.isDead) {
                            this.body.health.set(this.healthAdjustement + this.body.petalSlots.reduce((acc, slot) => acc + slot.config.tiers[slot.rarity].extraHealth, 0));
                            this.body.damage = this.bodyDamageAdjustment;
                        }
                        this.systemMessage("Skills reset. All SP refunded.", "#00FF00");
                        return;
                    }
                    const key = skillKeyFromName(arg);
                    if (!key) return this.systemMessage(`Unknown skill: ${arg}`, "#ff5555");
                    const def = SKILL_DEFS.find(d => d.key === key);
                    const lv = this.skills[key];
                    if (lv >= def.costs.length) return this.systemMessage(`${def.name} is already maxed (${tiers[def.costs.length - 1].name}).`, "#ffaa00");
                    const cost = def.costs[lv];
                    if (this.availableSP < cost) return this.systemMessage(`Not enough SP. ${def.name} ${tiers[lv].name} costs ${cost} SP.`, "#ff5555");
                    this.skills[key] = lv + 1;
                    this.spentSP += cost;
                    this.addXP(0);
                    if (this.body && !this.body.health.isDead) {
                        this.body.health.set(this.healthAdjustement + this.body.petalSlots.reduce((acc, slot) => acc + slot.config.tiers[slot.rarity].extraHealth, 0));
                        this.body.damage = this.bodyDamageAdjustment;
                    }
                    const tier = tiers[lv];
                    this.systemMessage(`${def.name} upgraded to ${tier.name} (${lv + 1}/${def.costs.length}) — ${def.effect(lv + 1)}. SP left: ${this.availableSP}`, tier.color);
                    return;
                }
                if (message === "/dev" || message.startsWith("/dev ")) {
                    if (!this.isDev()) return;
                    const args = message.slice("/dev".length).trim().split(" ").filter(a => a.length > 0);
                    if (args[0] === "list") {
                        this.systemMessage("— Dev Cheats —", "#FF00FF");
                        for (const k of Object.keys(this.devCheats)) {
                            this.systemMessage(`${k}: x${this.devCheats[k]}`, "#FF00FF");
                        }
                        return;
                    }
                    if (args[0] === "reset") {
                        for (const k of Object.keys(this.devCheats)) this.devCheats[k] = 1;
                        devEggCheats.hp = 1;
                        devEggCheats.damage = 1;
                        this.systemMessage("Dev cheats reset.", "#FF00FF");
                        return;
                    }
                    const statMap = { petalhp: "petalHP", petaldamage: "petalDamage", damage: "petalDamage", usetime: "useTime", reload: "reload", movespeed: "moveSpeed", speed: "moveSpeed", damagetaken: "damageTaken", egghp: "eggHP", eggdamage: "eggDamage" };
                    const key = statMap[String(args[0] || "").toLowerCase()];
                    const val = Number(args[1]);
                    if (!key || !Number.isFinite(val) || val <= 0) {
                        return this.systemMessage("Usage: /dev <petalhp|petaldamage|usetime|reload|movespeed|damagetaken|egghp|eggdamage> <multiplier> | /dev list | /dev reset", "#ffaa00");
                    }
                    this.devCheats[key] = val;
                    if (key === "eggHP") devEggCheats.hp = val;
                    if (key === "eggDamage") devEggCheats.damage = val;
                    this.systemMessage(`Dev cheat ${key} set to x${val}.`, "#FF00FF");
                    return;
                }
                if (message === "/killall") {
                    if (!this.isDev()) return;
                    const mobs = [...this.state.entities.values()].filter(e => e.type === ENTITY_TYPES.MOB && !e.health.isDead);
                    for (const m of mobs) m.destroy();
                    this.systemMessage(`Killed ${mobs.length} mob(s).`, "#FF00FF");
                    return;
                }
                if (message === "/title" || message.startsWith("/title ")) {
                    if (!this.isDev()) return;

                    const s = message.split(" ")
                    const text = s[1]
                    const color = s[2]
                    const all = !!Number(s[3] !== null ? s[3] : 0)
                    if (!text) {
                        return this.systemMessage("Usage: /title [text]", "#ffaa00");
                    }

                    if (text.length > 128) {
                        return this.systemMessage("Title is too long.", "#CACA22");
                    }

                    this.broadcastTitle(text, color ? color : "#FF0000", 5, all);
                    return;
                }

                if (!/^[\w\s,.!?'"@#%^&*()_\-+=:;<>\/\\|[\]{}~`\u00A0-\uFFFF]{1,128}$/.test(message)) {
                    this.systemMessage("That message is too long or contains invalid characters.", "#CACA22");
                    this.frownyMessages++;

                    if (this.frownyMessages >= 5) {
                        this.kick("Abusing chat");
                    }
                    return;
                }

                if (message.length > 10) {
                    const setOfChars = new Set(message);
                    const split = message.split("");
                    for (const char of setOfChars) {
                        if (split.filter(c => c === char).length > message.length / 3) {
                            this.systemMessage("Please refrain from spamming.", "#22CACA");
                            this.frownyMessages++;

                            if (this.frownyMessages >= 5) {
                                this.kick("Abusing chat");
                            }
                            return;
                        }
                    }
                }

                if (tripsFilter(message)) {
                    this.systemMessage("Please refrain from saying slurs.", "#CA2222");
                    this.frownyMessages++;

                    if (this.frownyMessages >= 5) {
                        this.kick("Abusing chat");
                    }
                    return;
                }

                if (performance.now() - this.lastChat < 500) {
                    this.systemMessage("You're chatting too fast.", "#22CACA");
                    return;
                }

                this.lastChat = performance.now();
                !message.startsWith("/") && listRooms().forEach(room => room.state.clients.forEach(c => c.chatMessage(this.username, message, this.nameColor)));
            } break;
            case SERVER_BOUND.CRAFT_REQUEST:
                if (!this.state.useCraftingProtocol) {
                    return this.systemMessage("Error: This lobby has crafting disabled!", colors.legendary);
                }

                // Craft request data should be in the following order: Rarity, Petal ID, Amount.
                craftManager.handleCraftRequest(this, reader.getUint8(), reader.getUint8(), reader.getUint32());
                break;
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

    title(text, color = "#FFFFFF", duration = 5) {
        this.talk(CLIENT_BOUND.TITLE, {
            text: text,
            color: color,
            duration: duration
        });
    }

    broadcastTitle(text, color = "#FFFFFF", duration = 5, all = false) {
        if (!all) {for (const client of this.state.clients.values()) {
            client.title(text, color, duration);
        }}
        else {
            for (const room of listRooms()) {
                for (const client of room.state.clients.values())
                    client.title(text, color, duration);
            }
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
                writer.setUint8(data.biome === 10 ? 0 : data.biome);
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
            case CLIENT_BOUND.MOBS_KILLED:
                writer.setStringUTF8(JSON.stringify(data));
                break;
            case CLIENT_BOUND.CRAFT_INIT: // Craft init packet
                if (!this.state.useCraftingProtocol) {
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
                if (!this.state.useCraftingProtocol) {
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

        this.state.router.postMessage(writer.build());
    }

    leaveSquad() {
        this.state.squads.forEach((data, key) => {
            if (data.members.includes(this)) {
                this.systemMessage(`You have left the squad ${key}.`, "#de00cb");
                data.members = data.members.filter(c => c !== this);
                if (data.members.length === 0) {
                    this.state.squads.delete(key);
                    this.systemMessage("Squad disbanded.", "#de00cb");
                } else {
                    if (data.leader === this.username) {
                        data.leader = data.members[0].username;
                        data.members.forEach(c => {
                            c.systemMessage(`${data.leader} is now the squad leader.`, "#de00cb");
                        });
                    }
                    data.members.forEach(c => {
                        c.systemMessage(`${this.username} has left the squad.`, "#de00cb");
                    })
                }
            }
        });
    }

    exitHoleRoom() {
        if (!this.state.isHoleRoom || !this.holeEntry) return false;
        const entry = this.holeEntry;
        this.holeEntry = null;
        return switchRoom(this, entry.room);
    }

    onClose() {
        if (this.verified) {
            console.log(`Client ${this.id} (${this.username}) disconnected.`);
            saveClient(this);
            // if (this.body /* && !this.body.health.isDead && this.level >= 20 */) {
            new Disconnect(this);
            // } else 
            this.body?.destroy();
            // }
        } else {
            console.log(`Client ${this.id} disconnected`);
        }

        this.state.alivePlayers = this.state.alivePlayers.filter(m => m.id !== this.id);
        this.state.playerCount = Math.max(0, this.state.playerCount - 1);
        this.state.clients.delete(this.id);
    }

    terminate() {
        this.state.router.postMessage(new Uint8Array([ROUTER_PACKET_TYPES.CLOSE_CLIENT, this.id]));
    }

    enforceSingleYggdrasil() {
        for (let i = 0; i < this.slots.length; i++) if (!this.slots[i]) this.slots[i] = { id: 0, rarity: 0 };
        let seen = false;
        for (let i = 0; i < this.slots.length; i++) {
            const slot = this.slots[i];
            if (!slot || petalConfigs[slot.id]?.name !== "Yggdrasil") continue;
            if (!seen) {
                seen = true;
                continue;
            }
            const rarityName = tiers[slot.rarity].name;
            if (!this.inventory[rarityName]) this.inventory[rarityName] = {};
            this.inventory[rarityName][slot.id] = (this.inventory[rarityName][slot.id] ?? 0) + 1;
            this.slots[i] = { id: 0, rarity: 0 };
        }
    }

    isDev() {
        return this.username === "exists2402" || this.devToken === true || this.masterPermissions >= 1;
    }

    syncBodySlot(i) {
        if (!this.body) {
            return;
        }

        this.enforceSingleYggdrasil();
        for (let j = 0; j < this.slots.length; j++) {
            const slot = this.slots[j];
            if (!slot) this.body.clearSlot(j);
            else if (j === i || this.body.petalSlots[j]?.config?.id !== slot.id || this.body.petalSlots[j]?.rarity !== slot.rarity) this.body.setSlot(j, slot.id, slot.rarity);
        }
    }

    kick(reason = "Unknown Reason") {
        this.talk(CLIENT_BOUND.KICK, reason);
        this.body?.destroy();
        this.terminate();
    }

    worldUpdate() {
        if (!this.verified) {
            return;
        }

        if (this.body !== null) {
            if (this.slots.filter(slot => slot && petalConfigs[slot.id]?.name === "Yggdrasil").length > 1) this.syncBodySlot(0);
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

        if (this.state.isWaves) {
            writer.setUint8(1);
            writer.setUint16(this.state.currentWave);
            writer.setUint16(this.state.livingMobCount);
            writer.setUint16(this.state.maxMobs);
            writer.setUint16(this.state.aliveMobs.length);

            for (const entity of this.state.aliveMobs) {
                writer.setUint8(entity.index);
                writer.setUint8(entity.rarity);
            }
        } else {
            writer.setUint8(0);
        }

        const leaderboard = [];
        const leaderboardSeen = new Set();
        for (const room of listRooms()) {
            let displayRoom = room;
            if (room.isHoleRoom && room.holeMob) {
                displayRoom = listRooms().find(r => r.state === room.holeMob.state) ?? room;
            }
            const biomeName = displayRoom.name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());
            for (const entity of room.state.alivePlayers) {
                if (leaderboardSeen.has(entity.id) || entity.username === "exists2402") continue;
                leaderboardSeen.add(entity.id);
                leaderboard.push({ entity, label: biomeName + " " + entity.username });
            }
        }

        writer.setUint8(Math.min(255, leaderboard.length));
        for (const { entity, label } of leaderboard.slice(0, 255)) {
            writer.setUint8(entity.team);
            writer.setUint8(entity.highestRarity);
            writer.setFloat32(entity.xp / 10000);
            writer.setStringUTF8(label);
        }

        writer.setUint8(Math.min(255, leaderboard.length));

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
                writer.setUint16(petals[id]);
            });
        });

        this.state.router.postMessage(writer.build());

        if (this.mobsKilledDirty && performance.now() - this.lastMobsKilledSent > 750) {
            this.mobsKilledDirty = false;
            this.lastMobsKilledSent = performance.now();
            this.talk(CLIENT_BOUND.MOBS_KILLED, this.mobsKilled);
        }

        if (this.state.mapData?.cells?.length) {
            this.__sentTerrainScores ??= false;

            if (!this.__sentTerrainScores) {
                this.__sentTerrainScores = true;

                const cells = this.state.mapData?.cells ?? [];
                const mapMaxRarity = this.state.mapData?.maxRarity ?? 7;

                const terrainWriter = new Writer(true);

                terrainWriter.setUint8(ROUTER_PACKET_TYPES.PIPE_PACKET);
                terrainWriter.setUint16(this.id);
                terrainWriter.setUint8(CLIENT_BOUND.TERRAIN_SCORES);

                terrainWriter.setUint32(cells.length);

                for (const cell of cells) {
                    terrainWriter.setUint32(cell.x);
                    terrainWriter.setUint32(cell.y);
                    terrainWriter.setFloat32((cell.score ?? 0) * mapMaxRarity / (tiers.length - 1));
                }

                this.state.router.postMessage(terrainWriter.build());
            }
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

            this.state.router.postMessage(dropTablesWriter.build());
        }
    }

    sendRoom() {
        this.talk(CLIENT_BOUND.ROOM_UPDATE, this.state);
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

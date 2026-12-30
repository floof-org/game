import { getWaveIcon } from "../index.js";
import { state } from "./net.js";
import { mobTooltip } from "./renders.js";
import { formatAmount, createMoveHandle } from "./inventory.js";
import { menuIconAttrs, closeSiblingMenus } from "./craftMenu.js";

const ICON_GALLERY =
    '<svg ' + menuIconAttrs('6.4 -13.5 512 512') + '><path d="M314.78 19.47c-18.84 33-23.783 72.886 5.876 69.56 24.07-2.696 16.35-40.304-5.875-69.56zm-122.217 4c-17.095 33.8-19.95 73.854 9.5 69.218 23.9-3.764 14.227-40.983-9.5-69.22zm222.125 75.343c-21.958 30.365-30.705 69.304-.813 69.687 24.262.312 20.163-37.94.813-69.688zm-318.063 3.25C79.9 134.972 79 173.245 103.25 171.22c29.88-2.498 17.868-40.543-6.625-69.157zm217.594 8.374c-55.61 2.262-50.322 118.727 2.592 116.594 52.018-2.088 52.118-118.81-2.593-116.593zm-107.095 1.844c-.828.016-1.648.084-2.5.157-55.42 4.785-43.925 120.847 8.813 116.313 51.033-4.38 45.872-117.42-6.313-116.47zm-82.875 83.44a35.508 35.508 0 0 0-4.938.28c-55.146 6.99-38.225 122.506 14.25 115.875 49.975-6.31 40.645-115.58-9.312-116.156zm278.625 1.343c-55.653-1.027-58.487 115.502-5.53 116.5 52.054.986 60.284-115.482 5.53-116.5zm-145 67.218c-57.02 1.258-12.988 60.186-113.78 94.44-78.123 26.548-30.808 106.533 36.06 106.81 36.702.154 49.8-28.817 79.845-28.686 34.116.144 36.844 26.134 86.78 26.344 63.76.263 100.665-80.2 27.72-107.532-92.875-34.798-54-90.786-113.813-91.375-.957-.008-1.907-.02-2.812 0z"/></svg>';

function addMenuButtonIcon(btn, svg) {
    if (!btn || btn.querySelector('svg.menuIcon')) return;

    btn.insertAdjacentHTML('afterbegin', svg);

    const el = btn.querySelector('svg.menuIcon');
    btn.style.padding = '0';

    el.style.cssText =
        'width:28px;height:28px;display:block;margin:auto;pointer-events:none;transition:none;';
}

export function initMobGallery(buttonContainer) {

    // Mob Gallery
    var galleryBtn = document.getElementById('galleryMenuButton');
    var galleryPanel = document.getElementById('galleryMenuPanel');

    if (!galleryPanel) {
        galleryPanel = document.createElement('div');
        galleryPanel.id = 'galleryMenuPanel';
        galleryPanel.className = 'menu';

        galleryPanel.style.background = '#e8d98b';
        galleryPanel.style.borderColor = '#c4b66e';

        document.getElementById('menus2').appendChild(galleryPanel);
    }

    var galleryHandle = createMoveHandle(galleryPanel, 'gallery', 'top:4px;right:38px;width:26px;height:26px;');

    var galleryClose = document.createElement('div');
    galleryClose.setAttribute('role', 'button');
    galleryClose.setAttribute('aria-label', 'Close');
    galleryClose.style.cssText =
        'position:absolute;top:4px;right:6px;width:26px;height:26px;box-sizing:border-box;' +
        'border:3px solid #974545;border-radius:4px;background:#bb5555;cursor:pointer;' +
        'display:flex;align-items:center;justify-content:center;z-index:5;';
    galleryClose.innerHTML =
        '<svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="#e9c3c3" stroke-width="3" ' +
        'stroke-linecap="round" style="display:block;pointer-events:none"><path d="M2 2 L12 12 M12 2 L2 12"/></svg>';
    galleryClose.addEventListener('mouseenter', function () { galleryClose.style.filter = 'brightness(1.1)'; });
    galleryClose.addEventListener('mouseleave', function () { galleryClose.style.filter = ''; });
    galleryClose.addEventListener('click', function () {
        galleryPanel.classList.remove('active');
        galleryTooltip.style.display = 'none';
    });

    galleryPanel.append(galleryHandle, galleryClose);

    if (!galleryBtn) {
        galleryBtn = document.createElement('button');
        galleryBtn.id = 'galleryMenuButton';

        galleryBtn.style.width = '40px';
        galleryBtn.style.height = '40px';
        galleryBtn.style.background = '#e8d98b';
        galleryBtn.style.border = '4px solid #c4b66e';
        galleryBtn.style.color = '#fff';
        galleryBtn.style.cursor = 'pointer';

        galleryBtn.addEventListener('click', function () {
            var opening = !galleryPanel.classList.contains('active');

            if (opening) closeSiblingMenus(galleryPanel);
            galleryPanel.classList.toggle('active');

            if (opening) {
                renderGalleryGrid();
            }
        });

        buttonContainer.appendChild(galleryBtn);
    }

    addMenuButtonIcon(galleryBtn, ICON_GALLERY);

    if (!window.galleryKeyListenerAdded) {
        window.galleryKeyListenerAdded = true;

        document.addEventListener('keydown', function (e) {
            if (e.key.toLowerCase() !== 'x') return;

            if (
                e.target.tagName === 'INPUT' ||
                e.target.tagName === 'TEXTAREA' ||
                e.target.isContentEditable
            ) return;

            var opening = !galleryPanel.classList.contains('active');

            if (opening) closeSiblingMenus(galleryPanel);
            galleryPanel.classList.toggle('active');

            if (opening) {
                renderGalleryGrid();
            }
        });
    }

    var galleryTooltip = document.getElementById('galleryTooltip');

    if (!galleryTooltip) {
        galleryTooltip = document.createElement('canvas');
        galleryTooltip.id = 'galleryTooltip';

        galleryTooltip.style.cssText =
            'position:fixed;' +
            'display:none;' +
            'pointer-events:none;' +
            'z-index:2000;' +
            'image-rendering:auto;';

        document.body.appendChild(galleryTooltip);
    }

    var galleryObserver = null;

    var iconSize = 54;
    var cellSize = 54;
    var mobLabelWidth = 150;

    var galleryCache = null;

    function createGalleryCache(tiers, signature) {
        if (galleryObserver) {
            galleryObserver.disconnect();
        }

        galleryTooltip.style.display = 'none';

        galleryPanel.replaceChildren();
        galleryPanel.append(galleryHandle, galleryClose);

        galleryPanel.style.display = 'flex';
        galleryPanel.style.flexDirection = 'column';
        galleryPanel.style.overflow = 'hidden';

        var wrapper = document.createElement('div');
        wrapper.id = 'galleryMenuGridWrapper';

        wrapper.style.cssText =
            'flex:1 1 auto;' +
            'overflow-x:scroll;' +
            'overflow-y:auto;' +
            'min-width:0;' +
            'min-height:0;';

        galleryPanel.appendChild(wrapper);

        var gridColumns =
            mobLabelWidth + 'px repeat(' + tiers.length + ',' + cellSize + 'px)';

        var gridStyle =
            'display:grid;' +
            'grid-template-columns:' + gridColumns + ';' +
            'gap:5px;' +
            'align-items:center;' +
            'width:max-content;';

        var header = document.createElement('div');
        header.style.cssText = gridStyle;

        header.appendChild(document.createElement('div'));

        tiers.forEach(function (tier) {
            var heading = document.createElement('div');

            heading.textContent = tier.name || '';
            heading.style.cssText =
                'width:' + cellSize + 'px;' +
                'font-family:Ubuntu,sans-serif;' +
                'font-size:10px;' +
                'font-weight:bold;' +
                'text-align:center;' +
                'color:' + (tier.color || '#fff') + ';' +
                'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;' +
                'overflow:hidden;' +
                'text-overflow:ellipsis;' +
                'white-space:nowrap;';

            header.appendChild(heading);
        });

        var emptyMessage = document.createElement('div');

        emptyMessage.textContent = 'Mob Gallery is empty.';
        emptyMessage.style.cssText =
            'padding:20px;' +
            'font-family:Ubuntu,sans-serif;' +
            'font-size:16px;' +
            'font-weight:bold;' +
            'color:#fff;' +
            'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;';

        galleryObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;

                var host = entry.target;

                if (host._renderIcon) {
                    host._renderIcon();
                    host._renderIcon = null;
                }

                galleryObserver.unobserve(host);
            });
        }, {
            root: wrapper,
            rootMargin: '100px'
        });

        return {
            signature: signature,
            wrapper: wrapper,
            header: header,
            emptyMessage: emptyMessage,
            gridStyle: gridStyle,
            rows: new Map()
        };
    }

    function createMobRow(mob, mobIndex, tierCount) {
        var mobRow = document.createElement('div');
        mobRow.style.cssText = galleryCache.gridStyle + 'margin-bottom:5px;';

        var name = document.createElement('div');
        name.textContent = mob.name || ('Mob ' + mobIndex);
        name.style.cssText =
            'width:' + mobLabelWidth + 'px;' +
            'overflow:hidden;' +
            'text-overflow:ellipsis;' +
            'white-space:nowrap;' +
            'font-family:Ubuntu,sans-serif;' +
            'font-size:13px;' +
            'font-weight:bold;' +
            'color:#fff;' +
            'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;';

        mobRow.appendChild(name);

        var hosts = [];

        for (var rarityIndex = 0; rarityIndex < tierCount; rarityIndex++) {
            var host = document.createElement('div');

            host.style.cssText =
                'box-sizing:border-box;' +
                'position:relative;' +
                'width:' + cellSize + 'px;' +
                'height:' + cellSize + 'px;' +
                'display:flex;' +
                'align-items:center;' +
                'justify-content:center;' +
                'padding-top:0.25px;' +
                'background:#c4b66e;' +
                'border-radius:6px;' +
                'overflow:hidden;';

            mobRow.appendChild(host);
            hosts.push(host);
        }

        return { element: mobRow, hosts: hosts };
    }

    function unlockSlot(host, mobIndex, rarityIndex) {
        host._unlocked = true;

        host.addEventListener('mouseenter', function () {
            if (!host._unlocked) return;

            if (typeof mobTooltip !== 'function') return;

            var tooltipSource = mobTooltip(mobIndex, rarityIndex);

            if (
                !tooltipSource ||
                !tooltipSource.width ||
                !tooltipSource.height
            ) return;

            var bw = 350;
            var bh = 350 * tooltipSource.height / tooltipSource.width;

            galleryTooltip.width = bw;
            galleryTooltip.height = bh;

            var tooltipCtx = galleryTooltip.getContext('2d');

            tooltipCtx.clearRect(0, 0, bw, bh);
            tooltipCtx.imageSmoothingEnabled = true;
            tooltipCtx.imageSmoothingQuality = 'high';
            tooltipCtx.drawImage(tooltipSource, 0, 0, bw, bh);

            galleryTooltip.style.width = bw + 'px';
            galleryTooltip.style.height = bh + 'px';
            galleryTooltip.style.display = 'block';

            var rect = host.getBoundingClientRect();

            var x = rect.left + rect.width / 2 - bw / 2;
            var y = rect.top - bh - 10;

            x = Math.max(0, Math.min(x, window.innerWidth - bw));
            y = Math.max(0, Math.min(y, window.innerHeight - bh));

            galleryTooltip.style.left = x + 'px';
            galleryTooltip.style.top = y + 'px';
        });

        host.addEventListener('mouseleave', function () {
            galleryTooltip.style.display = 'none';
        });
    }

    function queueIcon(host, mobIndex, rarityIndex) {
        if (host._canvas || host._renderIcon) return;

        host._renderIcon = function () {
            try {
                var source = getWaveIcon({
                    index: mobIndex,
                    rarity: rarityIndex,
                    size: iconSize
                });

                if (!source || !source.width || !source.height) return;

                var iconCanvas = document.createElement('canvas');
                iconCanvas.width = source.width;
                iconCanvas.height = source.height;

                iconCanvas.style.cssText =
                    'width:100%;' +
                    'height:100%;' +
                    'display:block;' +
                    'pointer-events:none;';

                iconCanvas.getContext('2d').drawImage(source, 0, 0);
                host.appendChild(iconCanvas);
                host._canvas = iconCanvas;
            } catch (err) {
                console.warn(
                    '[Gallery] Failed to draw mob icon:',
                    mobIndex,
                    rarityIndex,
                    err
                );
            }
        };

        galleryObserver.observe(host);
    }

    function updateSlot(host, mobIndex, rarityIndex, killCount) {
        if (host._killCount === killCount) {
            if (host._unlocked) queueIcon(host, mobIndex, rarityIndex);
            return;
        }

        host._killCount = killCount;

        if (!(killCount > 0)) {
            if (host._unlocked) {
                host._unlocked = false;
                host._renderIcon = null;
                host._canvas = null;
                host._label = null;
                galleryObserver.unobserve(host);
                host.replaceChildren();
            }
            return;
        }

        if (!host._unlocked) {
            if (!host._listening) {
                unlockSlot(host, mobIndex, rarityIndex);
                host._listening = true;
            } else {
                host._unlocked = true;
            }
        }

        if (killCount > 1) {
            if (!host._label) {
                host._label = document.createElement('div');
                host._label.style.cssText =
                    'position:absolute;' +
                    'top:1px;' +
                    'right:3px;' +
                    'z-index:2;' +
                    'font-family:Ubuntu,sans-serif;' +
                    'font-size:10px;' +
                    'font-weight:bold;' +
                    'white-space:nowrap;' +
                    'color:#fff;' +
                    'text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;' +
                    'pointer-events:none;';

                host.appendChild(host._label);
            }

            var formattedAmount =
                typeof formatAmount === 'function'
                    ? formatAmount(killCount)
                    : String(killCount);

            host._label.textContent = 'x' + formattedAmount;
        } else if (host._label) {
            host._label.remove();
            host._label = null;
        }

        queueIcon(host, mobIndex, rarityIndex);
    }

    function renderGalleryGrid() {
        var s = state;

        if (!s || !Array.isArray(s.mobConfigs) || !Array.isArray(s.tiers)) {
            console.warn('[Gallery] Game state is not ready yet.');
            return;
        }

        if (galleryPanel.dataset.rendered === 'true') return;

        var mobs = s.mobConfigs;
        var tiers = s.tiers;

        var killData =
            s.MOBS_KILLED && typeof s.MOBS_KILLED === 'object'
                ? s.MOBS_KILLED
                : {};

        var signature = JSON.stringify([
            tiers.map(function (tier) { return [tier.name, tier.color]; }),
            mobs.map(function (mob) { return mob && mob.name; })
        ]);

        if (
            !galleryCache ||
            galleryCache.signature !== signature ||
            galleryCache.wrapper.parentNode !== galleryPanel
        ) {
            galleryCache = createGalleryCache(tiers, signature);
        }

        var wrapper = galleryCache.wrapper;
        var rows = galleryCache.rows;

        var mobRows = [];

        mobs.forEach(function (mob, mobIndex) {
            if (!mob || !Array.isArray(mob.tiers)) return;
            if (!killData[String(mobIndex)]) return;

            mobRows.push({
                mob: mob,
                mobIndex: mobIndex,
                name: String(mob.name || ('Mob ' + mobIndex))
            });
        });

        mobRows.sort(function (a, b) {
            return a.name.localeCompare(b.name);
        });

        var wanted = new Set(mobRows.map(function (row) { return row.mobIndex; }));

        rows.forEach(function (cached, mobIndex) {
            if (wanted.has(mobIndex)) return;

            cached.hosts.forEach(function (host) {
                galleryObserver.unobserve(host);
            });

            cached.element.remove();
            rows.delete(mobIndex);
            galleryTooltip.style.display = 'none';
        });

        if (mobRows.length === 0) {
            galleryCache.header.remove();
            wrapper.appendChild(galleryCache.emptyMessage);
            galleryPanel.dataset.rendered = 'true';
            return;
        }

        galleryCache.emptyMessage.remove();

        if (!galleryCache.header.parentNode) {
            wrapper.prepend(galleryCache.header);
        }

        var previous = galleryCache.header;

        mobRows.forEach(function (row) {
            var cached = rows.get(row.mobIndex);

            if (!cached) {
                cached = createMobRow(row.mob, row.mobIndex, tiers.length);
                rows.set(row.mobIndex, cached);

                wrapper.insertBefore(cached.element, previous.nextSibling);
            }

            previous = cached.element;

            var mobKillData = killData[String(row.mobIndex)];

            cached.hosts.forEach(function (host, rarityIndex) {
                var killCount = row.mob.tiers[rarityIndex]
                    ? Number(mobKillData?.tiers?.[String(rarityIndex)] ?? 0)
                    : 0;

                updateSlot(host, row.mobIndex, rarityIndex, killCount);
            });
        });

        galleryPanel.dataset.rendered = 'true';
    }

    window.refreshMobGallery = function () {
        if (!galleryPanel) return;

        galleryPanel.dataset.rendered = 'false';

        if (galleryPanel.classList.contains('active')) {
            renderGalleryGrid();
        }
    };

    if (!document.getElementById('galleryMenuStyles')) {
        var style = document.createElement('style');
        style.id = 'galleryMenuStyles';

        style.textContent =
            '#menus2 #galleryMenuPanel.movable{height:326px;padding-top:34px;}' +
            '#galleryMenuGridWrapper::-webkit-scrollbar{' +
            'width:10px;height:10px;' +
            '}' +
            '#galleryMenuGridWrapper::-webkit-scrollbar-track{' +
            'background:rgba(0,0,0,0.12);border-radius:4px;' +
            '}' +
            '#galleryMenuGridWrapper::-webkit-scrollbar-thumb{' +
            'background:rgba(0,0,0,0.35);border-radius:4px;' +
            '}' +
            '#galleryMenuGridWrapper::-webkit-scrollbar-thumb:hover{' +
            'background:rgba(0,0,0,0.55);' +
            '}';

        document.head.appendChild(style);
    }

}
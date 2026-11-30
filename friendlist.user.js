// ==UserScript==
// @name         GeoFS FriendList4
// @namespace    https://github.com
// @version      1.3
// @description  Track online friends, live flight info, last seen timestamps, and join them in GeoFS
// @author       Sulayman Jahangir
// @match        https://www.geo-fs.com/geofs.php?*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'geofs_friend_list_v1';
    const LAST_SEEN_KEY = 'geofs_friend_last_seen_v1';

    let friends = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    let lastSeen = JSON.parse(localStorage.getItem(LAST_SEEN_KEY) || '{}');
    let panelOpen = false;

    function saveFriends() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(friends));
    }

    function saveLastSeen() {
        localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(lastSeen));
    }

    function formatLastSeen(timestamp) {
        if (!timestamp) return 'Offline • Never seen';
        const diffSec = Math.floor((Date.now() - timestamp) / 1000);
        if (diffSec < 60) return 'Last seen: Just now';
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return `Last seen: ${diffMin}m ago`;
        const diffHr = Math.floor(diffMin / 60);
        if (diffHr < 24) return `Last seen: ${diffHr}h ago`;
        const d = new Date(timestamp);
        const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
        const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `Last seen: ${dateStr} ${timeStr}`;
    }

    function getOnlinePilotsMap() {
        const pilotMap = new Map();
        try {
            if (window.multiplayer && multiplayer.users) {
                Object.entries(multiplayer.users).forEach(([id, u]) => {
                    if (!u || !u.callsign) return;
                    const name = u.callsign.trim();
                    const co = u.co || (u.lastUpdate && u.lastUpdate.co) || null;
                    const acId = u.ac || (u.lastUpdate && u.lastUpdate.ac) || null;
                    let acName = '';
                    try {
                        if (acId && window.geofs && geofs.aircraftList && geofs.aircraftList[acId]) {
                            acName = geofs.aircraftList[acId].name;
                        }
                    } catch (e) {}
                    pilotMap.set(name, { id, callsign: name, co, aircraft: acName, raw: u });
                });
            }
        } catch (e) {}

        document.querySelectorAll('.geofs-player-list li, .geofs-list-collapsible-item').forEach(el => {
            const text = el.textContent.trim();
            if (!text) return;
            const cleanName = text.split('\n')[0].trim();
            if (!pilotMap.has(cleanName)) {
                pilotMap.set(cleanName, { id: null, callsign: cleanName, co: null, aircraft: '', domEl: el });
            } else if (!pilotMap.get(cleanName).domEl) {
                pilotMap.get(cleanName).domEl = el;
            }
        });

        return pilotMap;
    }

    function joinPilot(pilotData) {
        if (!pilotData) return;

        try {
            if (pilotData.id && window.multiplayer && typeof multiplayer.join === 'function') {
                multiplayer.join(pilotData.id);
                return;
            }
        } catch (e) {}

        try {
            if (pilotData.domEl) {
                pilotData.domEl.click();
                return;
            }
        } catch (e) {}

        try {
            if (pilotData.co && pilotData.co.length >= 3 && window.geofs && geofs.aircraft && geofs.aircraft.instance) {
                const lat = pilotData.co[0];
                const lon = pilotData.co[1];
                const altMeters = (pilotData.co[2] || 0) + 30;
                const heading = pilotData.co[3] || 0;
                geofs.aircraft.instance.llaLocation = [lat, lon, altMeters];
                if (typeof geofs.flyTo === 'function') {
                    geofs.flyTo([lat, lon, altMeters, heading]);
                }
            }
        } catch (e) {}
    }

    function formatFlightDetails(pilotData) {
        if (!pilotData) return 'Offline';
        const parts = [];
        if (pilotData.aircraft) parts.push(pilotData.aircraft);
        if (pilotData.co && pilotData.co.length >= 3) {
            const lat = Number(pilotData.co[0]).toFixed(2);
            const lon = Number(pilotData.co[1]).toFixed(2);
            const altFt = Math.round(Number(pilotData.co[2]) * 3.28084);
            parts.push(`${altFt.toLocaleString()} ft`);
            parts.push(`${lat}, ${lon}`);
        }
        return parts.length > 0 ? parts.join(' • ') : 'Online in flight';
    }

    function createUI() {
        if (document.getElementById('geofs-fl-btn')) return;

        const btn = document.createElement('button');
        btn.id = 'geofs-fl-btn';
        btn.textContent = 'FRIENDS';
        btn.style.cssText = 'position:fixed;bottom:46px;left:12px;background:#1b1b1b;color:#ffffff;border:1px solid #555;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:bold;cursor:pointer;z-index:2147483647;box-shadow:0 2px 8px rgba(0,0,0,0.5);pointer-events:auto;';

        const panel = document.createElement('div');
        panel.id = 'geofs-fl-panel';
        panel.style.cssText = 'display:none;position:fixed;bottom:84px;left:12px;width:310px;background:rgba(22,24,28,0.96);color:#fff;border:1px solid #555;border-radius:10px;padding:12px;z-index:2147483647;font-family:sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.6);';

        panel.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:14px;">Friends List</strong>
                <button id="geofs-fl-close" style="background:none;border:none;color:#aaa;font-size:16px;cursor:pointer;">✕</button>
            </div>
            <div style="display:flex;gap:6px;margin-bottom:10px;">
                <input id="geofs-fl-input" type="text" placeholder="Exact callsign..." style="flex:1;padding:6px 8px;border-radius:5px;border:1px solid #555;background:#111;color:#fff;font-size:13px;" />
                <button id="geofs-fl-add" style="padding:6px 10px;border-radius:5px;border:none;background:#2e7d32;color:#fff;font-weight:bold;cursor:pointer;">Add</button>
            </div>
            <div id="geofs-fl-list" style="max-height:220px;overflow-y:auto;font-size:13px;"></div>
        `;

        document.body.appendChild(panel);
        document.body.appendChild(btn);

        const input = document.getElementById('geofs-fl-input');
        ['keydown', 'keyup', 'keypress'].forEach(evt => {
            input.addEventListener(evt, e => e.stopPropagation());
        });

        btn.addEventListener('click', () => {
            panelOpen = !panelOpen;
            panel.style.display = panelOpen ? 'block' : 'none';
            if (panelOpen) renderList();
        });

        document.getElementById('geofs-fl-close').addEventListener('click', () => {
            panelOpen = false;
            panel.style.display = 'none';
        });

        document.getElementById('geofs-fl-add').addEventListener('click', () => {
            const val = input.value.trim();
            if (val && !friends.includes(val)) {
                friends.push(val);
                saveFriends();
                input.value = '';
                renderList();
            }
        });

        renderList();
    }

    function renderList() {
        const listEl = document.getElementById('geofs-fl-list');
        const btn = document.getElementById('geofs-fl-btn');
        if (!listEl || !btn) return;

        const onlineMap = getOnlinePilotsMap();
        let onlineCount = 0;
        let seenUpdated = false;

        if (friends.length === 0) {
            listEl.innerHTML = '<div style="color:#999;text-align:center;padding:8px;">No friends added yet.</div>';
            btn.style.background = '#1b1b1b';
            btn.textContent = 'FRIENDS';
            return;
        }

        listEl.innerHTML = '';

        friends.forEach((name, idx) => {
            const pilotData = onlineMap.get(name);
            const online = Boolean(pilotData);

            if (online) {
                onlineCount++;
                lastSeen[name] = Date.now();
                seenUpdated = true;
            }

            const row = document.createElement('div');
            row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:7px 4px;border-bottom:1px solid #333;gap:6px;';

            const infoCol = document.createElement('div');
            infoCol.style.cssText = 'flex:1;min-width:0;';

            const titleDiv = document.createElement('div');
            titleDiv.style.cssText = 'font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
            titleDiv.textContent = `${online ? '🟢' : '⚫'} ${name}`;

            const subDiv = document.createElement('div');
            subDiv.style.cssText = 'font-size:11px;color:#aaa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
            subDiv.textContent = online ? formatFlightDetails(pilotData) : formatLastSeen(lastSeen[name]);

            infoCol.appendChild(titleDiv);
            infoCol.appendChild(subDiv);

            const actionsCol = document.createElement('div');
            actionsCol.style.cssText = 'display:flex;gap:4px;flex-shrink:0;';

            if (online) {
                const joinBtn = document.createElement('button');
                joinBtn.textContent = 'Join';
                joinBtn.style.cssText = 'padding:4px 8px;border-radius:4px;border:none;background:#1976d2;color:#fff;font-size:11px;font-weight:bold;cursor:pointer;';
                joinBtn.addEventListener('click', () => joinPilot(pilotData));
                actionsCol.appendChild(joinBtn);
            }
                        const delBtn = document.createElement('button');
            delBtn.textContent = '✕';
            delBtn.title = 'Remove friend';
            delBtn.style.cssText = 'background:none;border:none;color:#e57373;cursor:pointer;font-size:13px;padding:2px 4px;';
            delBtn.addEventListener('click', () => {
                delete lastSeen[name];
                saveLastSeen();
                friends.splice(idx, 1);
                saveFriends();
                renderList();
            });
            actionsCol.appendChild(delBtn);

            row.appendChild(infoCol);
            row.appendChild(actionsCol);
            listEl.appendChild(row);
        });

        if (seenUpdated) saveLastSeen();

        btn.style.background = onlineCount > 0 ? '#2e7d32' : '#1b1b1b';
        btn.textContent = onlineCount > 0 ? `FRIENDS (${onlineCount})` : 'FRIENDS';
    }

    const initTimer = setInterval(() => {
        if (document.body) {
            clearInterval(initTimer);
            setTimeout(createUI, 1500);
        }
    }, 500);
})();



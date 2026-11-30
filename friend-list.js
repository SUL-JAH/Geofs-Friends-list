// ==UserScript==
// @name         GeoFS FriendList by Sulayman Jahangir
// @author       Sulayman Jahangir
// @namespace    https://github.com
// @version      1.1
// @description  Track online friends in GeoFS on iPad Safari and Desktop
// @match        https://*://*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'geofs_friend_list_v1';
    let friends = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    let panelOpen = false;

    function saveFriends() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(friends));
    }

    function getOnlinePilots() {
        const names = new Set();
        try {
            if (window.multiplayer && multiplayer.users) {
                Object.values(multiplayer.users).forEach(u => {
                    if (u && u.callsign) names.add(u.callsign.trim());
                });
            }
        } catch (e) {}
        document.querySelectorAll('.geofs-player-list li, .geofs-list-collapsible-item').forEach(el => {
            const text = (el.textContent || '').trim();
            if (text) names.add(text);
        });
        return Array.from(names);
    }

    function isFriendOnline(friendName, onlineList) {
        return onlineList.some(entry => entry === friendName || entry.startsWith(friendName + ' ('));
    }

    function createUI() {
        if (document.getElementById('geofs-fl-btn')) return;

        const bottomBar = document.querySelector('.geofs-ui-bottom') || document.body;

        const btn = document.createElement('button');
        btn.id = 'geofs-fl-btn';
        btn.textContent = 'FRIENDS';
        btn.style.cssText = `
            background: #1b1b1b;
            color: #ffffff;
            border: 1px solid #444;
            border-radius: 6px;
            padding: 4px 10px;
            margin-left: 8px;
            font-size: 12px;
            font-weight: bold;
            cursor: pointer;
            vertical-align: middle;
            z-index: 99999;
        `;

        const panel = document.createElement('div');
        panel.id = 'geofs-fl-panel';
        panel.style.cssText = `
            display: none;
            position: fixed;
            bottom: 52px;
            left: 50%;
            transform: translateX(-50%);
            width: 280px;
            background: rgba(22, 24, 28, 0.95);
            color: #fff;
            border: 1px solid #555;
            border-radius: 10px;
            padding: 12px;
            z-index: 100000;
            font-family: sans-serif;
            box-shadow: 0 4px 16px rgba(0,0,0,0.6);
        `;

        panel.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:14px;">Friends List</strong>
                <button id="geofs-fl-close" style="background:none;border:none;color:#aaa;font-size:16px;cursor:pointer;">✕</button>
            </div>
            <div style="display:flex;gap:6px;margin-bottom:10px;">
                <input id="geofs-fl-input" type="text" placeholder="Exact callsign..." style="flex:1;padding:6px 8px;border-radius:5px;border:1px solid #555;background:#111;color:#fff;font-size:13px;" />
                <button id="geofs-fl-add" style="padding:6px 10px;border-radius:5px;border:none;background:#2e7d32;color:#fff;font-weight:bold;cursor:pointer;">Add</button>
            </div>
            <div id="geofs-fl-list" style="max-height:180px;overflow-y:auto;font-size:13px;"></div>
        `;

        document.body.appendChild(panel);

        if (bottomBar !== document.body) {
            bottomBar.appendChild(btn);
        } else {
            btn.style.position = 'fixed';
            btn.style.bottom = '8px';
            btn.style.right = '140px';
            document.body.appendChild(btn);
        }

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
        setInterval(renderList, 15000);
    }

    function renderList() {
        const listEl = document.getElementById('geofs-fl-list');
        const btn = document.getElementById('geofs-fl-btn');
        if (!listEl || !btn) return;

        const onlinePilots = getOnlinePilots();
        let anyOnline = false;

        if (friends.length === 0) {
            listEl.innerHTML = '<div style="color:#999;text-align:center;padding:8px;">No friends added yet.</div>';
            btn.style.background = '#1b1b1b';
            return;
        }

        listEl.innerHTML = '';
        friends.forEach((name, idx) => {
            const online = isFriendOnline(name, onlinePilots);
            if (online) anyOnline = true;

            const row = document.createElement('div');
            row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:5px 4px;border-bottom:1px solid #333;';
            row.innerHTML = `
                <span>
                    <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${online ? '#4caf50' : '#666'};margin-right:7px;"></span>
                    ${name}
                </span>
                <button data-idx="${idx}" style="background:none;border:none;color:#e57373;cursor:pointer;font-size:12px;">Remove</button>
            `;
            row.querySelector('button').addEventListener('click', () => {
                friends.splice(idx, 1);
                saveFriends();
                renderList();
            });
            listEl.appendChild(row);
        });

        btn.style.background = anyOnline ? '#2e7d32' : '#1b1b1b';
    }

    const initTimer = setInterval(() => {
        if (document.querySelector('.geofs-ui-bottom') || document.readyState === 'complete') {
            clearInterval(initTimer);
            setTimeout(createUI, 1500);
        }
    }, 1000);
})();

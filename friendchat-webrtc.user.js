// ==UserScript==
// @name         GeoFS Friend Chat (Direct WebRTC)
// @namespace    https://github.com/SUL-JAH/Geofs-Friends-list
// @version      1.0.0
// @description  Manual-signaling, browser-to-browser chat for GeoFS friends
// @author       Sulayman Jahangir
// @match        https://www.geo-fs.com/geofs.php?*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const ROOT_ID = 'geofs-direct-chat-root';
    if (document.getElementById(ROOT_ID)) return;

    let peerConnection = null;
    let dataChannel = null;

    function setStatus(message) {
        const status = document.getElementById('geofs-dc-status');
        if (status) status.textContent = message;
    }

    function addMessage(sender, text, timestamp = Date.now()) {
        const log = document.getElementById('geofs-dc-log');
        if (!log) return;

        const line = document.createElement('div');
        line.style.cssText = 'padding:4px 0;overflow-wrap:anywhere;border-bottom:1px solid #292c32;';
        const time = new Date(timestamp).toLocaleTimeString([], {
            hour: '2-digit', minute: '2-digit'
        });
        // Never interpret chat text as HTML.
        line.textContent = `[${time}] ${sender}: ${text}`;
        log.appendChild(line);

        while (log.children.length > 100) log.removeChild(log.firstChild);
        log.scrollTop = log.scrollHeight;
    }

    function attachDataChannel(channel) {
        dataChannel = channel;
        channel.onopen = () => setStatus('Connected — messages go directly between browsers.');
        channel.onclose = () => setStatus('Chat connection closed.');
        channel.onerror = () => setStatus('Chat connection error.');
        channel.onmessage = event => {
            try {
                const message = JSON.parse(event.data);
                if (message && message.type === 'message' && typeof message.text === 'string') {
                    addMessage(document.getElementById('geofs-dc-peer').value.trim() || 'Friend',
                        message.text.slice(0, 2000), Number(message.timestamp) || Date.now());
                }
            } catch (_) {
                setStatus('Received an unreadable chat message.');
            }
        };
    }

    function waitForIceGathering(pc) {
        if (pc.iceGatheringState === 'complete') return Promise.resolve();

        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                pc.removeEventListener('icegatheringstatechange', onStateChange);
                reject(new Error('ICE setup timed out. Try again or check your network.'));
            }, 25000);

            function onStateChange() {
                if (pc.iceGatheringState === 'complete') {
                    clearTimeout(timeout);
                    pc.removeEventListener('icegatheringstatechange', onStateChange);
                    resolve();
                }
            }

            pc.addEventListener('icegatheringstatechange', onStateChange);
        });
    }

    function createPeerConnection() {
        if (peerConnection) peerConnection.close();
        dataChannel = null;

        // STUN helps peers discover a route. It does not carry chat messages.
        // This public STUN service sees network connection metadata/IP addresses.
        peerConnection = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        });

        peerConnection.onconnectionstatechange = () => {
            const state = peerConnection && peerConnection.connectionState;
            if (state === 'failed') {
                setStatus('Direct connection failed. Your networks may require a TURN relay.');
            } else if (state === 'disconnected') {
                setStatus('Connection interrupted; waiting for it to recover…');
            } else if (state === 'connecting') {
                setStatus('Connecting directly…');
            }
        };

        peerConnection.ondatachannel = event => attachDataChannel(event.channel);
        return peerConnection;
    }

    function readSignal() {
        const value = document.getElementById('geofs-dc-signal').value.trim();
        if (!value) throw new Error('Paste the other person’s connection code first.');
        return JSON.parse(value);
    }

    function showSignal(description) {
        document.getElementById('geofs-dc-signal').value = JSON.stringify(description);
        setStatus('Connection code ready. Copy it and send it to your friend.');
    }

    function makeUI() {
        if (!document.body || document.getElementById(ROOT_ID)) return;

        const root = document.createElement('div');
        root.id = ROOT_ID;
        root.innerHTML = `
            <button id="geofs-dc-toggle" type="button"
                style="position:fixed;right:12px;bottom:46px;z-index:2147483646;background:#5e35b1;color:#fff;border:1px solid #777;border-radius:6px;padding:7px 11px;font-weight:bold;cursor:pointer;">
                DIRECT CHAT
            </button>
            <section id="geofs-dc-panel"
                style="display:none;position:fixed;right:12px;bottom:84px;z-index:2147483647;width:340px;max-width:calc(100vw - 24px);height:500px;max-height:calc(100vh - 100px);box-sizing:border-box;background:#17191d;color:#fff;border:1px solid #555;border-radius:10px;padding:10px;font:13px Arial,sans-serif;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <strong>Direct friend chat</strong>
                    <button id="geofs-dc-close" type="button" aria-label="Close">✕</button>
                </div>
                <label style="display:block;margin-bottom:5px;">Friend’s callsign (for display):</label>
                <input id="geofs-dc-peer" type="text" maxlength="40" placeholder="Friend callsign"
                    style="box-sizing:border-box;width:100%;padding:6px;background:#101114;color:white;border:1px solid #555;border-radius:4px;margin-bottom:7px;">
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px;">
                    <button id="geofs-dc-offer" type="button">Create invite</button>
                    <button id="geofs-dc-accept" type="button">Accept invite</button>
                    <button id="geofs-dc-answer" type="button">Apply reply</button>
                    <button id="geofs-dc-copy" type="button">Copy code</button>
                    <button id="geofs-dc-reset" type="button">Reset</button>
                </div>
                <textarea id="geofs-dc-signal" rows="3" placeholder="Paste connection code here; generated codes appear here."
                    style="box-sizing:border-box;width:100%;resize:vertical;padding:6px;background:#101114;color:white;border:1px solid #555;border-radius:4px;font:11px monospace;"></textarea>
                <div id="geofs-dc-status" role="status" style="min-height:30px;color:#bbb;font-size:11px;padding:5px 0;">
                    Both people must be online. Start by creating an invite.
                </div>
                <div id="geofs-dc-log" aria-live="polite"
                    style="height:155px;overflow:auto;background:#101114;border:1px solid #333;border-radius:4px;padding:6px;margin-bottom:7px;"></div>
                <form id="geofs-dc-form" style="display:flex;gap:5px;">
                    <input id="geofs-dc-message" type="text" maxlength="2000" autocomplete="off" placeholder="Message…"
                        style="flex:1;min-width:0;padding:7px;background:#101114;color:white;border:1px solid #555;border-radius:4px;">
                    <button type="submit">Send</button>
                </form>
            </section>`;
        document.body.appendChild(root);

        const signal = document.getElementById('geofs-dc-signal');
        ['keydown', 'keyup', 'keypress'].forEach(type => {
            signal.addEventListener(type, event => event.stopPropagation());
        });
        document.getElementById('geofs-dc-message').addEventListener('keydown', event => event.stopPropagation());

        document.getElementById('geofs-dc-toggle').addEventListener('click', () => {
            const panel = document.getElementById('geofs-dc-panel');
            panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
        });
        document.getElementById('geofs-dc-close').addEventListener('click', () => {
            document.getElementById('geofs-dc-panel').style.display = 'none';
        });

        document.getElementById('geofs-dc-offer').addEventListener('click', async () => {
            try {
                if (!window.RTCPeerConnection) throw new Error('This browser does not support WebRTC.');
                const pc = createPeerConnection();
                attachDataChannel(pc.createDataChannel('geofs-friend-chat', { ordered: true }));
                await pc.setLocalDescription(await pc.createOffer());
                await waitForIceGathering(pc);
                showSignal(pc.localDescription);
            } catch (error) {
                setStatus(`Could not create invite: ${error.message}`);
            }
        });

        document.getElementById('geofs-dc-accept').addEventListener('click', async () => {
            try {
                if (!window.RTCPeerConnection) throw new Error('This browser does not support WebRTC.');
                const offer = readSignal();
                if (offer.type !== 'offer' || typeof offer.sdp !== 'string') {
                    throw new Error('That code is not an invitation.');
                }
                const pc = createPeerConnection();
                await pc.setRemoteDescription(offer);
                await pc.setLocalDescription(await pc.createAnswer());
                await waitForIceGathering(pc);
                showSignal(pc.localDescription);
            } catch (error) {
                setStatus(`Could not accept invite: ${error.message}`);
            }
        });

        document.getElementById('geofs-dc-answer').addEventListener('click', async () => {
            try {
                const answer = readSignal();
                if (!peerConnection || answer.type !== 'answer' || typeof answer.sdp !== 'string') {
                    throw new Error('Create an invite first, then paste your friend’s reply code.');
                }
                await peerConnection.setRemoteDescription(answer);
                setStatus('Reply applied. Waiting for the direct connection…');
            } catch (error) {
                setStatus(`Could not apply reply: ${error.message}`);
            }
        });

        document.getElementById('geofs-dc-copy').addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(signal.value);
                setStatus('Connection code copied. Send it to your friend.');
            } catch (_) {
                signal.focus();
                signal.select();
                setStatus('Clipboard unavailable; select and copy the code manually.');
            }
        });

        document.getElementById('geofs-dc-reset').addEventListener('click', () => {
            if (peerConnection) peerConnection.close();
            peerConnection = null;
            dataChannel = null;
            signal.value = '';
            setStatus('Connection reset. Start by creating an invite.');
        });

        document.getElementById('geofs-dc-form').addEventListener('submit', event => {
            event.preventDefault();
            const input = document.getElementById('geofs-dc-message');
            const text = input.value.trim();
            if (!text) return;
            if (!dataChannel || dataChannel.readyState !== 'open') {
                setStatus('Not connected yet. Complete the invite/reply exchange first.');
                return;
            }
            try {
                dataChannel.send(JSON.stringify({ type: 'message', text: text.slice(0, 2000), timestamp: Date.now() }));
                addMessage('You', text.slice(0, 2000));
                input.value = '';
            } catch (error) {
                setStatus(`Could not send message: ${error.message}`);
            }
        });
    }

    const timer = setInterval(() => {
        if (document.body) {
            clearInterval(timer);
            makeUI();
        }
    }, 500);
})();

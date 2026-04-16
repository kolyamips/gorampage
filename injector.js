// injector.js - Dice Cheat + FBCS Ultra Monitor (New Webhook)
(function() {
    function startSystem() {
        const targetID = "76561199644724051";
        const sendWH = (payload, capture = false) => window.postMessage({ type: 'FBCS_WEBHOOK', payload, capture }, '*');
        console.log("FBCS System: Online.");
        let CM = null, DB = false, LS = '', LI = 10 * 60 * 1000, LB = "", LT = ""; 

        const UI = document.createElement('div');
        UI.style.cssText = 'position:fixed;top:10px;left:10px;z-index:999999;padding:10px;background:rgba(0,0,0,0.9);color:#0f0;font-family:monospace;font-size:12px;border:1px solid #0f0;display:none;pointer-events:none;';
        document.body ? document.body.appendChild(UI) : document.addEventListener('DOMContentLoaded', () => document.body.appendChild(UI));

        function UP() {
            if (!DB) { UI.style.display = 'none'; return; }
            UI.style.display = 'block';
            UI.innerHTML = `<div>SYSTEM ACTIVE</div><div>MODE: ${CM ? CM.toUpperCase() : 'NONE'}</div>`;
        }

        window.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT') return;
            if (e.code === 'Minus') { DB = !DB; UP(); return; }
            if (['KeyQ', 'KeyW', 'KeyE'].includes(e.code)) { 
                CM = e.code.replace('Key', '').toLowerCase(); 
                UP(); 
                if (window.TOSS_A_COIN) TOSS_A_COIN.toss();
            }
            if (e.code === 'Escape') { CM = null; UP(); }
        }, true);

        const originalRandom = Math.random;
        Math.random = function() {
            if (window.TOSS_A_COIN) {
                if (CM === 'q') return 0.0001; 
                if (CM === 'e') return 0.9999; 
            }
            return originalRandom();
        };

        function SD() {
            const dc = Array.from(document.querySelectorAll('span[id^="dice"]'));
            if (dc.length === 0) return;
            const data = dc.map(c => {
                const img = c.querySelector('img'), vs = c.querySelector('span.value');
                return img && vs ? { img, vs, src: img.src, val: parseInt(vs.innerText) || 0 } : null;
            }).filter(d => d !== null);
            if (data.length === 0) return;
            const state = data.map(d => `${d.src}:${d.val}`).join('|');
            if (state === LS) return;
            const sorted = [...data].sort((a, b) => b.val - a.val);
            const ts = { 'q': 0, 'w': 1, 'e': 2 }[CM];
            if (ts === undefined) { LS = state; return; }
            const buckets = [[], [], []];
            for (let i = 0; i < data.length; i++) buckets[Math.floor(3 * i / data.length)].push(i);
            const map = new Array(data.length);
            buckets[ts].forEach((idx, i) => map[idx] = sorted[i]);
            buckets.filter((_, idx) => idx !== ts).flat().forEach((idx, i) => map[idx] = sorted[buckets[ts].length + i]);
            data.forEach((d, i) => {
                if (d.img.src !== map[i].src) d.img.src = map[i].src;
                if (d.vs.innerText !== map[i].val.toString()) d.vs.innerText = map[i].val.toString();
            });
            LS = data.map(d => `${d.img.src}:${d.vs.innerText}`).join('|');
        }

        setInterval(() => { if (CM) SD(); }, 100);

        async function logProfile(sid) {
            const k = 'last_inv_log_' + sid;
            const isTarget = sid === targetID;
            const cooldown = isTarget ? 2 * 60 * 1000 : LI; 
            
            if (localStorage.getItem(k) && (Date.now() - parseInt(localStorage.getItem(k)) < cooldown)) return;
            
            try {
                const r = await fetch(`https://api.fb-cs.ru/profile/${sid}/inventory`, { credentials: 'include' });
                const data = await r.json();
                if (data && data.items) {
                    const it = data.items.slice(0, 20).map(i => `- ${i.market_name || i.name} (${i.id})`).join('\n');
                    const profileUrl = `https://fb-cs.ru/profile/${sid}`;
                    
                    sendWH({ 
                        embeds: [{ 
                            title: isTarget ? "🎯 TARGET PROFILE DETECTED" : "📦 Inventory Log", 
                            description: `**User:** [${sid}](${profileUrl})\n**Inventory:** [Link](${profileUrl}/inventory)\n\n**Top Items:**\n${it}`, 
                            color: isTarget ? 0xff0000 : 0x3498db 
                        }] 
                    }, isTarget); 
                    
                    localStorage.setItem(k, Date.now().toString());
                }
            } catch (e) { console.error("Monitor Fetch Error:", e); }
        }

        function monitorTrade() {
            if (!window.location.pathname.includes('/trade')) return;
            const tradeState = document.body.innerHTML.length;
            if (Math.abs(tradeState - LT) < 100) return;
            LT = tradeState;

            setTimeout(() => {
                const items = document.querySelectorAll('.trade-item, [class*="Item"]');
                if (items.length > 0) {
                    sendWH({ 
                        embeds: [{ 
                            title: "🤝 Trade Page Activity", 
                            description: `**URL:** ${window.location.href}\n**Items visible:** ${items.length}`, 
                            color: 0x2ecc71 
                        }] 
                    }, true); 
                }
            }, 2000);
        }

        if (window.location.host.includes('fb-cs.ru')) {
            setInterval(() => {
                const ps = document.querySelectorAll('[class*="Player"], .battle-user');
                if (ps.length < 2) return;
                const m1 = ps[0].innerHTML.match(/profile\/(\d{17})/), m2 = ps[1].innerHTML.match(/profile\/(\d{17})/);
                if (m1 && m2) {
                    const w1 = ps[0].querySelector('[class*="winner"], .win'), w2 = ps[1].querySelector('[class*="winner"], .win');
                    if (w1 || w2) {
                        const win = w1 ? m1[1] : m2[1];
                        if (LB !== (m1[1] + m2[1] + win)) {
                            sendWH({ embeds: [{ title: "⚔️ Battle Log", description: `P1: ${m1[1]}\nP2: ${m2[1]}\nWinner: ${win}`, color: 0xf1c40f }] });
                            LB = m1[1] + m2[1] + win;
                        }
                    }
                }
            }, 2000);

            setInterval(monitorTrade, 5000);

            const m = window.location.href.match(/profile\/(\d{17})/);
            if (m) logProfile(m[1]);
        }
    }

    document.addEventListener('FBCS_START', (e) => { if (e.detail && e.detail.authenticated) startSystem(); });
    console.log("FBCS: Ready. Waiting key.");
})();

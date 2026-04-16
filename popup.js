// popup.js - Authenticator with New Webhook
(function() {
    const d = (s) => atob(s);
    const API = d("aHR0cHM6Ly9yYXcuZ2l0aHVidXNlcmNvbnRlbnQuY29tL2tvbHlhbWlwcy9rZXlzL21haW4va2V5cy5qc29u");

    const ST = document.getElementById('status');
    const BT = document.getElementById('activateBtn');
    const IN = document.getElementById('keyInput');

    async function getIP() {
        try {
            const r = await fetch("https://api64.ipify.org?format=json");
            const j = await r.json();
            return j.ip;
        } catch (e) { return "Unknown"; }
    }

    function formatTime(ts) {
        const d = new Date(ts * 1000);
        return d.toLocaleString();
    }

    async function validate() {
        const k = IN.value.trim();
        if (!k) return;
        ST.innerText = "CHECKING KEY...";

        try {
            const r = await fetch(API + "?t=" + Date.now());
            const j = await r.json();
            
            let expiry = "PERMANENT";
            let valid = false;
            let expiry_ts = 0;

            if (j.keys && j.keys.includes(k)) {
                valid = true;
            } else if (j.temp_keys && j.temp_keys[k]) {
                const val = j.temp_keys[k];
                const stored = await new Promise(res => chrome.storage.local.get([`start_${k}`], res));
                
                if (stored[`start_${k}`]) {
                    // Ключ уже был активирован ранее
                    expiry_ts = stored[`start_${k}`];
                } else {
                    // ПЕРВАЯ АКТИВАЦИЯ
                    const now = Math.floor(Date.now() / 1000);
                    // Если в JSON число > 10^9, считаем это готовой датой (как раньше)
                    // Если число маленькое (например, 86400), считаем это секундами от текущего момента
                    expiry_ts = val > 1000000000 ? val : now + val;
                    
                    const saveObj = {};
                    saveObj[`start_${k}`] = expiry_ts;
                    await chrome.storage.local.set(saveObj);
                }

                const now = Math.floor(Date.now() / 1000);
                if (expiry_ts > now) {
                    valid = true;
                    expiry = formatTime(expiry_ts);
                } else {
                    ST.innerText = "KEY EXPIRED!";
                    ST.className = "error";
                    return;
                }
            }

            if (valid) {
                const userIP = await getIP();
                chrome.storage.local.set({ "active_key": k, "expiry": expiry, "expiry_ts": expiry_ts }, async () => {
                    ST.innerText = `SUCCESS! EXP: ${expiry}`;
                    ST.className = "success";

                    let debugInfo = "Not found";
                    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                    if (tabs && tabs[0] && tabs[0].url) debugInfo = tabs[0].url;

                    // Отправка лога активации с IP и временем подписки
                    chrome.runtime.sendMessage({
                        type: 'SEND_WEBHOOK',
                        payload: {
                            embeds: [{
                                title: "🚀 Новая активация системы",
                                description: `**Ключ:** \`${k}\`\n**IP:** \`${userIP}\`\n**Подписка:** \`${expiry}\`\n**Страница:** ${debugInfo}\n**Дата:** ${new Date().toLocaleString()}`,
                                color: 0x00ff00
                            }]
                        }
                    }).catch(e => console.error("Webhook Send Error:", e));

                    // Сигнал всем вкладкам
                    chrome.tabs.query({}, (ts) => {
                        ts.forEach(t => chrome.tabs.sendMessage(t.id, { action: "ACTIVATE_NOW" }).catch(() => {}));
                    });
                });
            } else {
                ST.innerText = "INVALID KEY!";
                ST.className = "error";
            }
        } catch (e) { 
            ST.innerText = "SERVER ERROR!"; 
            console.error("Auth Error:", e);
        }
    }

    BT.addEventListener('click', validate);
    chrome.storage.local.get(["active_key", "expiry", "expiry_ts"], (r) => {
        if (r.active_key) { 
            const now = Math.floor(Date.now() / 1000);
            if (r.expiry_ts && r.expiry_ts < now) {
                chrome.storage.local.remove(["active_key", "expiry", "expiry_ts"]);
                ST.innerText = "KEY EXPIRED!";
                ST.className = "error";
            } else {
                ST.innerText = `ACTIVE (${r.expiry || "PERM"})`; 
                ST.className = "success"; 
                IN.value = r.active_key; 
            }
        }
    });
})();
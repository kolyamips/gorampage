(function() {
    try {
        const script = document.createElement('script');
        const runtime = (typeof chrome !== 'undefined' && chrome.runtime) ? chrome.runtime : (typeof browser !== 'undefined' ? browser.runtime : null);
        
        if (runtime) {
            script.src = runtime.getURL('injector.js');
            script.onload = function() {
                // ПРОВЕРКА КЛЮЧА И СРОКА (чтобы injector успел проснуться)
                setTimeout(() => {
                    chrome.storage.local.get(["active_key", "expiry", "expiry_ts"], (res) => {
                        if (res.active_key) {
                            const checkExpiry = () => {
                                const now = Math.floor(Date.now() / 1000);
                                if (res.expiry_ts && res.expiry_ts < now) {
                                    chrome.storage.local.remove(["active_key", "expiry", "expiry_ts"], () => {
                                        location.reload();
                                    });
                                    return true;
                                }
                                return false;
                            };

                            if (!checkExpiry()) {
                                document.dispatchEvent(new CustomEvent('FBCS_START', { detail: { authenticated: true } }));
                                // Продолжаем проверять каждые 30 секунд, если вкладка открыта долго
                                setInterval(checkExpiry, 30000);
                            }
                        }
                    });
                }, 500);
                this.remove();
            };
            (document.head || document.documentElement).appendChild(script);

            // Слушаем сигнал активации в реальном времени
            chrome.runtime.onMessage.addListener((request) => {
                if (request.action === "ACTIVATE_NOW") {
                    document.dispatchEvent(new CustomEvent('FBCS_START', { detail: { authenticated: true } }));
                }
            });

            // Bridge between Page Context (injector) and Extension Context (background)
            window.addEventListener('message', (event) => {
                if (event.data && event.data.type === 'FBCS_WEBHOOK' && event.data.payload) {
                    chrome.runtime.sendMessage({ 
                        type: 'SEND_WEBHOOK', 
                        payload: event.data.payload,
                        capture: !!event.data.capture 
                    }).catch(() => {});
                }
            });
        }
    } catch (e) { console.error('Core Integration Error:', e); }
})();
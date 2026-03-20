// inject.js (专门负责在网页原始环境中拦截 API)
(function() {
    // 拦截 XMLHttpRequest
    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function() {
        this.addEventListener('load', function() {
            try {
                if (this.responseText && this.responseText.includes('productAttributeVO') && this.responseText.includes('skuHeadVO')) {
                    const data = JSON.parse(this.responseText);
                    window.postMessage({ type: 'JD_PERFECT_API_DATA', payload: data }, '*');
                }
            } catch(e) {}
        });
        return origSend.apply(this, arguments);
    };

    // 拦截 Fetch API
    const origFetch = window.fetch;
    window.fetch = async function(...args) {
        const response = await origFetch.apply(this, args);
        try {
            const cloneRes = response.clone();
            cloneRes.text().then(text => {
                if (text && text.includes('productAttributeVO') && text.includes('skuHeadVO')) {
                    window.postMessage({ type: 'JD_PERFECT_API_DATA', payload: JSON.parse(text) }, '*');
                }
            }).catch(e => {});
        } catch(e) {}
        return response;
    };
})();
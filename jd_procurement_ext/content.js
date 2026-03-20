// content.js
// 1. 优雅地注入脚本文件，完美绕过 CSP 限制！
const script = document.createElement('script');
script.src = chrome.runtime.getURL('inject.js'); // 👈 核心改变：加载实体文件
script.onload = function() {
    this.remove(); // 加载完就销毁，不留痕迹
};
(document.head || document.documentElement).appendChild(script);

// 2. 准备一个变量，用来装拦截到的宝贵数据
let apiDataStore = null;

// 3. 接收拦截器发过来的数据
window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'JD_PERFECT_API_DATA') {
        apiDataStore = event.data.payload;
        console.log("🔥🔥🔥 [插件] 成功拦截到京东底层 API 核心数据！", apiDataStore);
    }
});

// 4. 等待用户点击弹窗按钮
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "EXTRACT_DATA") {
        
        if (apiDataStore) {
            try {
                const skuMatch = window.location.pathname.match(/\d+/);
                
                const resultData = {
                    brand_id: request.brand_id || null, // 👈 从 popup 透传过来的真实 ID
                    procurement_id: request.procurement_id,
                    sku: skuMatch ? skuMatch[0] : "未知",
                    platform: '京东',
                    title: apiDataStore.skuHeadVO.skuTitle || "未知标题",
                    price: parseFloat(apiDataStore.price.p || 0),
                    shop_name: apiDataStore.itemShopInfo.shopName || "京东自营/未知",
                    sales: "0",                     
                    detail_url: window.location.href,
                    hot_info: "",                   
                    item_name: request.item_name    
                };

                console.log("✅ 从 API 提取成功:", resultData);
                sendResponse({ success: true, data: resultData });
            } catch (err) {
                sendResponse({ success: false, error: "API JSON解析失败" });
            }
        } else {
            sendResponse({ success: false, error: "未拦截到商品API数据，请刷新页面后重试。" });
        }
    }
    return true; 
});
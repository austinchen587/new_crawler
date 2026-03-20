let currentTask = null; // 在内存中保存当前正在处理的任务

// ==========================================
// 动作 1：从云端 FastAPI 领任务
// ==========================================
document.getElementById('getTaskBtn').addEventListener('click', () => {
    const statusDiv = document.getElementById('status');
    statusDiv.innerText = "正在从云端队列抽取任务...";
    statusDiv.style.color = "blue";
    
    // 🚀 指向你的云端服务器公网 IP
    fetch('http://121.43.77.214:8080/api/get_task') 
    .then(res => res.json())
    .then(res => {
        if (res.status === 'success') {
            currentTask = res.data;
            document.getElementById('taskArea').style.display = 'block';
            document.getElementById('extractBtn').style.display = 'block';
            
            // 渲染数据
            document.getElementById('taskName').innerText = currentTask.item_name || '未知商品';
            document.getElementById('taskSpecs').innerText = currentTask.specifications || '无具体规格要求';
            statusDiv.innerText = "接单成功！已为您打开搜索页。";
            statusDiv.style.color = "green";
            
            // 拿到任务直接帮用户打开京东搜索页
            let searchWord = currentTask.key_word || currentTask.item_name;
            let jdSearchUrl = `https://search.jd.com/Search?keyword=${encodeURIComponent(searchWord)}`;
            chrome.tabs.create({ url: jdSearchUrl });
            
        } else if (res.status === 'empty') {
            statusDiv.innerText = res.message;
            statusDiv.style.color = "green";
        } else {
            statusDiv.innerText = "❌ 获取失败: " + (res.message || "未知错误");
            statusDiv.style.color = "red";
        }
    })
    .catch(err => {
        statusDiv.innerText = "❌ 无法连接到云端服务器！请检查网络或服务器防火墙。";
        statusDiv.style.color = "red";
        console.error("Fetch Error:", err);
    });
});

// ==========================================
// 动作 2：提取详情页数据并回传交单
// ==========================================
document.getElementById('extractBtn').addEventListener('click', async () => {
    const statusDiv = document.getElementById('status');
    
    if (!currentTask) {
        statusDiv.innerText = "请先获取一个任务！";
        return;
    }

    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab.url.includes("item.jd.com")) {
        statusDiv.innerText = "错误：提取数据必须在商品详情页！";
        statusDiv.style.color = "red";
        return;
    }

    statusDiv.innerText = "正在提取并回传云端...";
    statusDiv.style.color = "blue";

    // 发送消息给 content.js，把 brand_id 也传过去
    chrome.tabs.sendMessage(tab.id, { 
        action: "EXTRACT_DATA", 
        procurement_id: currentTask.procurement_id,
        item_name: currentTask.item_name,
        brand_id: currentTask.brand_id  
    }, (response) => {
        if (response && response.success) {
            
            // 🚀 回传给你的云端服务器
            fetch('http://121.43.77.214:8080/api/submit_sku', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(response.data)
            })
            .then(res => res.json())
            .then(serverRes => {
                if(serverRes.status === 'success') {
                    statusDiv.innerText = "🎉 交单成功！云端已触发 AI 选品。";
                    statusDiv.style.color = "green";
                    document.getElementById('extractBtn').style.display = 'none';
                    currentTask = null; 
                } else {
                    statusDiv.innerText = "❌ 服务器保存失败: " + (serverRes.message || serverRes.detail);
                    statusDiv.style.color = "red";
                }
            })
            .catch(err => {
                statusDiv.innerText = "❌ 回传失败，网络错误或跨域被拦截。";
                statusDiv.style.color = "red";
                console.error("Submit Error:", err);
            });
        } else {
            statusDiv.innerText = "提取失败: " + (response ? response.error : "未收到响应，请刷新页面重试！");
            statusDiv.style.color = "red";
        }
    });
});
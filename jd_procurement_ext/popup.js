let currentTask = null; // 在内存中保存当前正在处理的任务

// ==========================================
// 动作 1：从 Django 领任务
// ==========================================
document.getElementById('getTaskBtn').addEventListener('click', () => {
    const statusDiv = document.getElementById('status');
    statusDiv.innerText = "正在从 Redis 队列抽取任务...";
    statusDiv.style.color = "blue";
    
    // 注意：修改为你本地或服务器的 Django 地址
    fetch('http://127.0.0.1:8000/api/get_plugin_task/') 
    .then(res => res.json())
    .then(res => {
        if (res.status === 'success') {
            currentTask = res.data;
            document.getElementById('taskArea').style.display = 'block';
            document.getElementById('extractBtn').style.display = 'block';
            
            // 渲染数据 (对应你 brand.txt 里的字段)
            document.getElementById('taskName').innerText = currentTask.item_name || '未知商品';
            document.getElementById('taskSpecs').innerText = currentTask.specifications || '无具体规格要求';
            statusDiv.innerText = "接单成功！已为您打开搜索页。";
            statusDiv.style.color = "green";
            
            // 🔥 神级体验：拿到任务直接帮用户打开京东搜索页！
            let searchWord = currentTask.key_word || currentTask.item_name;
            let jdSearchUrl = `https://search.jd.com/Search?keyword=${encodeURIComponent(searchWord)}`;
            chrome.tabs.create({ url: jdSearchUrl });
            
        } else if (res.status === 'empty') {
            statusDiv.innerText = res.message;
            statusDiv.style.color = "green";
        } else {
            statusDiv.innerText = "❌ 获取失败: " + res.message;
            statusDiv.style.color = "red";
        }
    })
    .catch(err => {
        statusDiv.innerText = "❌ 无法连接到 Django 服务器！";
        statusDiv.style.color = "red";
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

    statusDiv.innerText = "正在提取并回传...";
    statusDiv.style.color = "blue";

    // 发送消息给 content.js，把 brand_id 也传过去
    chrome.tabs.sendMessage(tab.id, { 
        action: "EXTRACT_DATA", 
        procurement_id: currentTask.procurement_id,
        item_name: currentTask.item_name,
        brand_id: currentTask.brand_id  // 👈 非常重要
    }, (response) => {
        if (response && response.success) {
            
            // 发送给 Django 后端保存
            fetch('http://127.0.0.1:8000/api/plugin_submit_sku/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(response.data)
            })
            .then(res => res.json())
            .then(serverRes => {
                if(serverRes.status === 'success') {
                    statusDiv.innerText = "🎉 交单成功！已触发 AI 选品。";
                    statusDiv.style.color = "green";
                    // 隐藏提交按钮，强迫用户点“获取新任务”
                    document.getElementById('extractBtn').style.display = 'none';
                    currentTask = null; 
                } else {
                    statusDiv.innerText = "❌ 服务器保存失败: " + serverRes.message;
                    statusDiv.style.color = "red";
                }
            });
        } else {
            statusDiv.innerText = "提取失败，请刷新商品页面重试！";
            statusDiv.style.color = "red";
        }
    });
});
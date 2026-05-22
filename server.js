const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const CDP = require('chrome-remote-interface');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

// Basic Auth 安全鉴权配置
const configPath = path.join(__dirname, 'config.json');
let config = {};
try {
    config = require(configPath);
} catch (e) {}

const AUTH_USER = process.env.REMOTE_USER || config.username || 'admin';
const AUTH_PASS = process.env.REMOTE_PASS || config.password || ''; // 密码为空时不开启鉴权

function checkAuth(req, res, next) {
    if (!AUTH_PASS) return next();
    
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        res.setHeader('WWW-Authenticate', 'Basic realm="Secure Remote Control"');
        return res.status(401).send('Unauthorized');
    }

    try {
        const auth = Buffer.from(authHeader.split(' ')[1], 'base64').toString().split(':');
        if (auth[0] === AUTH_USER && auth[1] === AUTH_PASS) {
            return next();
        }
    } catch (e) {}

    res.setHeader('WWW-Authenticate', 'Basic realm="Secure Remote Control"');
    return res.status(401).send('Unauthorized');
}

// 拦截未授权访问
app.use(checkAuth);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// 优雅安全的 WebSocket Upgrade 拦截
server.on('upgrade', (request, socket, head) => {
    if (AUTH_PASS) {
        let authorized = false;
        
        // 1. 从 HTTP Authorization 头部验证
        const authHeader = request.headers.authorization;
        if (authHeader) {
            try {
                const auth = Buffer.from(authHeader.split(' ')[1], 'base64').toString().split(':');
                if (auth[0] === AUTH_USER && auth[1] === AUTH_PASS) {
                    authorized = true;
                }
            } catch (e) {}
        }
        
        // 2. 从 URL Query Parameter (?auth=base64) 验证，方便某些不支持设置 Header 的客户端
        if (!authorized) {
            try {
                const urlObj = new URL(request.url, 'http://localhost');
                const queryAuth = urlObj.searchParams.get('auth');
                if (queryAuth) {
                    const auth = Buffer.from(queryAuth, 'base64').toString().split(':');
                    if (auth[0] === AUTH_USER && auth[1] === AUTH_PASS) {
                        authorized = true;
                    }
                }
            } catch (e) {}
        }
        
        if (!authorized) {
            console.log('⚠️ [WS] Unauthorized upgrade request rejected.');
            socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
            socket.destroy();
            return;
        }
    }
    
    wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
    });
});


const PORTS = [9000, 9001, 9002, 9003];

function getJson(url) {
    return new Promise((resolve, reject) => {
        http.get(url, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
            });
        }).on('error', reject);
    });
}

async function discoverCDP() {
    for (const port of PORTS) {
        try {
            const list = await getJson(`http://127.0.0.1:${port}/json/list`);
            const target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
            if (target) return { port, url: target.webSocketDebuggerUrl };
        } catch (e) {}
    }
    throw new Error('CDP not found. Did you start Antigravity with --remote-debugging-port=9000 ?');
}

let cdpClient = null;

async function setupCDP() {
    if (cdpClient) return;
    try {
        const target = await discoverCDP();
        console.log('✅ Found Antigravity target:', target.url);
        cdpClient = await CDP({ target: target.url });
        await cdpClient.Runtime.enable();
        console.log('🔗 CDP Connected. Monitoring DOM...');
    } catch (err) {
        console.error('❌ CDP Connection failed:', err.message);
    }
}

const CAPTURE_SCRIPT = `(() => {
    try {
        // Fallback sequentially from specific to broad
        const cascade = document.body;
            
        if (!cascade) return { error: 'No container found' };

        // Inject unique IDs into the REAL desktop DOM so the clone inherits them
        let idCounter = 0;
        cascade.querySelectorAll('*').forEach(node => {
            node.setAttribute('data-remote-id', idCounter++);
        });
        // Also tag the cascade container itself
        cascade.setAttribute('data-remote-id', 'root');

        const clone = cascade.cloneNode(true);

        // Remove input boxes from the clone so we don't render duplicate inputs
        const redundantElements = clone.querySelectorAll('[contenteditable="true"], form, .mx-8.mb-8, .fixed.bottom-0');
        redundantElements.forEach(el => { try { el.remove(); } catch(e) {} });

        // Remove the overlapping placeholder text safely
        const treeWalker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT, null, false);
        const textNodesToRemove = [];
        while (treeWalker.nextNode()) {
            if (treeWalker.currentNode.nodeValue.includes("Ask anything, @") || treeWalker.currentNode.nodeValue.includes("for actions")) {
                textNodesToRemove.push(treeWalker.currentNode.parentElement);
            }
        }
        textNodesToRemove.forEach(el => { try { el.remove(); } catch(e) {} });

        // Make model switcher fully clickable by ensuring it doesn't get pointer-events-none CSS
        const rules = [];
        for (const sheet of document.styleSheets) {
            try {
                for (const rule of sheet.cssRules) {
                    rules.push(rule.cssText);
                }
            } catch (e) { }
        }

        return {
            html: clone.outerHTML,
            css: rules.join('\\n'),
            htmlClass: document.documentElement.className,
            bodyClass: document.body.className,
            bg: getComputedStyle(document.body).backgroundColor || 'rgb(16, 16, 16)',
            styleVars: (() => {
                const styles = getComputedStyle(document.documentElement);
                const vars = {};
                for (let i = 0; i < styles.length; i++) {
                    const prop = styles[i];
                    if (prop.startsWith('--')) {
                        vars[prop] = styles.getPropertyValue(prop);
                    }
                }
                const bodyStyles = getComputedStyle(document.body);
                for (let i = 0; i < bodyStyles.length; i++) {
                    const prop = bodyStyles[i];
                    if (prop.startsWith('--')) {
                        vars[prop] = bodyStyles.getPropertyValue(prop);
                    }
                }
                return vars;
            })()
        };
    } catch (e) {
        return { error: e.toString() };
    }
})()`;

// WebSocket 客户端状态监视
wss.on('connection', (ws) => {
    ws.isFirstSync = true;
    console.log('🔌 [WS] Client connected. Queued for initial full sync.');
});

// Polling Loop
let lastHtml = '';

setInterval(async () => {
    if (!cdpClient) {
        await setupCDP();
        return;
    }
    try {
        const { result, exceptionDetails } = await cdpClient.Runtime.evaluate({ expression: CAPTURE_SCRIPT, returnByValue: true });
        
        if (exceptionDetails) {
            console.error('CDP Eval Exception:', exceptionDetails);
            return;
        }
        
        if (result && result.value) {
            if (result.value.error) {
                console.error('Capture Error from Desktop:', result.value.error);
            } else if (result.value.html) {
                const currentHtml = result.value.html;
                
                // 检查是否有任何处于待首次完整同步状态的客户端
                const hasPendingFirstSync = Array.from(wss.clients).some(c => c.isFirstSync && c.readyState === 1);
                
                // 如果 HTML 未发生任何改变，且没有任何新客户端接入，直接跳过同步，完全不消耗带宽
                if (currentHtml === lastHtml && !hasPendingFirstSync) {
                    return; 
                }

                const isHtmlChanged = currentHtml !== lastHtml;
                lastHtml = currentHtml;

                // 针对各客户端当前状态进行按需分发
                wss.clients.forEach(c => {
                    if (c.readyState !== 1) return;

                    if (c.isFirstSync) {
                        // 首次同步：发送全量数据，包含庞大的 CSS 与 CSS 变量
                        const payload = JSON.stringify({ 
                            type: 'sync', 
                            isFull: true,
                            html: currentHtml, 
                            css: result.value.css,
                            htmlClass: result.value.htmlClass,
                            bodyClass: result.value.bodyClass,
                            bg: result.value.bg,
                            styleVars: result.value.styleVars
                        });
                        c.send(payload);
                        c.isFirstSync = false;
                        console.log(`[SYNC] Sent FULL payload (${Math.round(payload.length / 1024)}KB) to new client.`);
                    } else if (isHtmlChanged) {
                        // 增量同步：画面变化时只下发差异 DOM 和背景参数，过滤掉几百 KB 的 CSS 规则
                        const payload = JSON.stringify({ 
                            type: 'sync', 
                            isFull: false,
                            html: currentHtml, 
                            htmlClass: result.value.htmlClass,
                            bodyClass: result.value.bodyClass,
                            bg: result.value.bg
                        });
                        c.send(payload);
                    }
                });
            }
        }
    } catch (err) {
        console.error('CDP Disconnected:', err.message);
        cdpClient = null; // 触发下一轮轮询重连
    }
}, 500);

// Input Injection API
app.post('/api/send', async (req, res) => {
    const { text } = req.body;
    if (!cdpClient) return res.status(500).json({ error: 'Not connected to Antigravity' });

    const safeText = JSON.stringify(text);
    const EXPRESSION = `(async () => {
        const editors = [...document.querySelectorAll('[contenteditable="true"]')].filter(el => el.offsetParent !== null);
        const editor = editors.at(-1);
        if (!editor) return { ok:false, error:"No input box found on desktop" };
        
        editor.focus();
        document.execCommand("selectAll", false, null);
        document.execCommand("delete", false, null);
        
        // Handle insertion robustly
        let inserted = false;
        try { inserted = !!document.execCommand("insertText", false, ${safeText}); } catch {}
        if (!inserted) {
            editor.textContent = ${safeText};
            editor.dispatchEvent(new InputEvent("input", { bubbles:true, inputType:"insertText", data: ${safeText} }));
        }
        
        await new Promise(r => setTimeout(r, 100));
        
        const submit = document.querySelector("svg.lucide-arrow-right")?.closest("button");
        if (submit && !submit.disabled) {
            submit.click();
            return { ok:true };
        }
        
        editor.dispatchEvent(new KeyboardEvent("keydown", { bubbles:true, key:"Enter", code:"Enter" }));
        editor.dispatchEvent(new KeyboardEvent("keyup", { bubbles:true, key:"Enter", code:"Enter" }));
        return { ok:true };
    })()`;

    try {
        const { result } = await cdpClient.Runtime.evaluate({ expression: EXPRESSION, awaitPromise: true, returnByValue: true });
        res.json(result.value || {});
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Remote Click API
app.post('/api/click', async (req, res) => {
    const { remoteId } = req.body;
    if (!cdpClient) return res.status(500).json({ error: 'Not connected' });

    // 强制尝试前置窗口（辅助）
    try {
        if (cdpClient.Page && typeof cdpClient.Page.bringToFront === 'function') {
            await cdpClient.Page.bringToFront();
        }
    } catch (e) {}

    // 第一重保障：在网页 V8 内部派发极其逼真的 Pointer & Mouse 虚拟仿真事件链。
    // 这能完全绕过操作系统对于“失焦非活动窗口”物理硬件点击的强制拦截，实现后台 0 毫秒完美触发，并完美兼容 React 各种合成事件
    const EXPRESSION = `(() => {
        const el = document.querySelector('[data-remote-id="${remoteId}"]');
        if (!el) return { success: false, error: 'Element not found' };
        
        // 尝试进行物理获焦，辅助激活元素状态
        if (typeof el.focus === 'function') {
            try { el.focus(); } catch (e) {}
        }
        
        const rect = el.getBoundingClientRect();
        const clientX = rect.left + rect.width / 2;
        const clientY = rect.top + rect.height / 2;
        
        const eventOpts = {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX: clientX,
            clientY: clientY,
            screenX: clientX,
            screenY: clientY,
            buttons: 1
        };

        try {
            // 完美模拟现代组件库（如 React、Radix UI）所需的完整交互生命周期
            el.dispatchEvent(new PointerEvent('pointerdown', eventOpts));
            el.dispatchEvent(new MouseEvent('mousedown', eventOpts));
            
            // 触发 focus 事件让 React 表单和按钮状态感应
            el.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
            
            el.dispatchEvent(new PointerEvent('pointerup', eventOpts));
            el.dispatchEvent(new MouseEvent('mouseup', eventOpts));
            el.dispatchEvent(new MouseEvent('click', eventOpts));
            return { success: true };
        } catch (err) {
            return { success: false, error: err.toString() };
        }
    })()`;

    try {
        const { result } = await cdpClient.Runtime.evaluate({ expression: EXPRESSION, returnByValue: true });
        
        if (result && result.value && result.value.success) {
            return res.json({ ok: true, method: 'virtual_event_cascade' });
        }
        
        // 第二重保障（物理兜底）：如果上述虚拟事件派发失败，或者元素发生特定物理坐标偏移，使用 CDP 物理硬件事件作为最终安全底线！
        const getCoordsExpr = `(() => {
            const el = document.querySelector('[data-remote-id="${remoteId}"]');
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            return {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2
            };
        })()`;

        const { result: coordsResult } = await cdpClient.Runtime.evaluate({ expression: getCoordsExpr, returnByValue: true });
        const coords = coordsResult.value;
        
        if (!coords) {
            return res.status(404).json({ error: 'Element not found' });
        }

        // 物理模拟点击
        await cdpClient.Input.dispatchMouseEvent({ type: 'mouseMoved', x: coords.x, y: coords.y });
        await cdpClient.Input.dispatchMouseEvent({ type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await cdpClient.Input.dispatchMouseEvent({ type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        
        res.json({ ok: true, method: 'physical_hardware_fallback' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

server.listen(3399, '0.0.0.0', () => {
    console.log('\\n===================================================');
    console.log('🚀 Antigravity CDP Bridge Server is running');
    console.log('🌐 Access via: http://localhost:3399');
    console.log('===================================================\\n');
});

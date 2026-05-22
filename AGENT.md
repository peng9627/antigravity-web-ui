# Antigravity Web UI Developer & AI Assistant Guide (AGENT.md) 🤖💻

[English Guide](#-english-guide) | [中文版 指南](#-中文版-指南)

---

## 🇺🇸 English Guide

Hello, peer developer! If you are an AI coding assistant taking over this project, **please read this document carefully before making any code modifications or architectural expansions.** This project incorporates deep strategies to combat underlying complex environments (such as React/SVG interaction barriers and public network tunneling latency). Blind refactoring may lead to serious regressions.

### 🏗️ Architecture Design

This project aims to achieve a seamless mobile remote collaboration experience. The overall data flow and instruction routing are as follows:

```mermaid
graph TD
    User["📱 Mobile/Remote Browser"] 
    Express["🌐 Node.js Express (Port: 3399)"]
    WS["🔌 WebSocket Incremental Channel (noServer Upgrade)"]
    CDP["🔗 Chrome DevTools Protocol (Port: 9000)"]
    Desktop["💻 Mac Antigravity Desktop App"]

    User -- "1. Page Load & API Click Send" --> Express
    User -- "2. WS Persistent Connection" --> WS
    WS -- "3. Incremental DOM Broadcast (20KB)" --> User
    Express -- "4. Physical Event Dispatch & Exec" --> CDP
    CDP -- "5. Desktop State Polling" --> Express
    Desktop -- "6. Real DOM Structure" --> CDP
```

### Core Technical Caveats & Solutions

During iterations, we encountered two extremely difficult technical challenges that could have potentially broken the project. We successfully solved them using the following approaches. Please adhere to these core designs during maintenance:

#### 1. 🖱️ Why not use traditional `el.click()`?
*   **The Pain Point**: The desktop Antigravity interface is a highly complex and modern React/Tailwind application containing intricate SVG icons, React state bindings, and dropdown containers. In initial versions, the frontend sent click actions to `/api/click`. The backend tried to fetch elements in the Chrome environment and execute `el.click()`.
*   **The Failure Reason**: React implements its own synthetic event listeners. For complex SVG tags and React-triggered popup dialogs, traditional DOM synthetic click events are **completely ignored by React**, resulting in buttons not responding.
*   **The Solution (CDP Hardware Click)**:
    1.  During a client click, the frontend passes the element identifier back via `data-remote-id`.
    2.  In the `/api/click` endpoint of `server.js`, the backend first executes a script to calculate the **physical center coordinate** `{x, y}` of the element relative to the active screen viewport using `getBoundingClientRect()`.
    3.  Via `chrome-remote-interface`, it calls the underlying CDP hardware input interfaces to dispatch mouse actions:
        - `Input.dispatchMouseEvent({ type: 'mouseMoved', x, y })`
        - `Input.dispatchMouseEvent({ type: 'mousePressed', button: 'left', x, y, clickCount: 1 })`
        - `Input.dispatchMouseEvent({ type: 'mouseReleased', button: 'left', x, y, clickCount: 1 })`
    4.  This bypasses all frontend virtual barriers, leading the browser kernel to recognize it as a **genuine physical mouse click**. Consequently, all React dialogs, dropdowns, close buttons, and settings panels are 100% clickable!

#### 2. 🚀 Why use the "Incremental Sync Protocol"?
*   **The Pain Point**: Previously, the server pushed the complete HTML DOM and global CSS stylesheet via WebSockets every 500ms. Since the Antigravity Desktop stylesheet is extremely massive and contains hundreds of CSS variables, each payload exceeded **440KB**.
*   **The Failure Reason**: When accessing remotely over tunnels like Ngrok, receiving ~0.5MB of data every half second would immediately clog up the mobile network, resulting in heavy rendering flickers and latency of up to tens of seconds.
*   **The Solution (Incremental Sync Mechanism)**:
    -   **Client Tagging**: Once a WebSocket handshake completes successfully, we mark the server-side `ws` instance with `ws.isFirstSync = true`.
    -   **On-demand Sync Logic**:
        1.  **First Sync**: Sends a full payload containing `isFull: true` along with the massive `css` string and `styleVars` JSON object. The frontend `app.js` injects it into the DOM style node.
        2.  **Incremental Sync**: Filters out all CSS data, transmitting only the updated `html` structure. This slashes the average payload size **from 440KB to just 10-20KB** (a 95%+ traffic reduction!).
        3.  **Cache-Diffing**: The backend `server.js` maintains a `lastHtml` cache. If the latest HTML matches the cache and no new client has connected, **the broadcast cycle is skipped entirely**. This drops idle bandwidth consumption to **absolute zero**.

### 🔒 Authentication Protocol

To prevent public control ends from being scanned and compromised, we have implemented double-layer security barriers at the entry point:
1. **HTTP Basic Auth Interception**: If credentials are configured, the Express layer executes the `checkAuth` middleware. Unauthorized requests are rejected with a `401 Unauthorized` challenge.
2. **WebSocket Upgrade Guarding**: We intercept WebSocket handshake requests within `server.on('upgrade')`:
   - Extracts and verifies the `Authorization` header.
   - Extracts and verifies the `?auth=base64_str` query parameter (designed for clients that cannot set headers during WebSocket connection).
   - Any auth failure triggers `socket.destroy()` instantly, preventing handshake establishment.

### 💡 Suggestions for Future AI Assistants

If you need to extend this project, consider the following optimization paths:
1. **画面压缩与变化差异补丁 (DOM Diff Patching)**: Although we have optimized the payload down to ~20KB, you can implement a delta-patching protocol (like `jsdiff` or a custom patch format) to transmit only DOM changes over WS, making updates even smoother.
2. **Multi-session Support**: If the desktop application supports multiple active tabs in the future, CDP needs to dynamically detect and follow the active tab in `CAPTURE_SCRIPT`.
3. **Virtual Keyboard Layout**: For special hotkeys (e.g., Command, Control combination keys), add a quick shortcut panel on the Web UI and dispatch them using CDP `Input.dispatchKeyEvent`.

---

## 🇨🇳 中文版 指南

您好，同行！如果您是后续接手该项目的 AI 编码助手，**请在进行任何代码修改或架构扩展前，仔细通读本文档**。本项目包含了一些深度对抗底层复杂环境（如 React/SVG 交互阻碍、弱网高延迟穿透）的设计，盲目重构可能会导致严重的 Regression（功能退化）。

### 🏗️ 整体架构设计 (Architecture)

本项目旨在实现“无终端感”的手机网页端远程协同。整体的数据流与指令路由链路如下：

```mermaid
graph TD
    User["📱 移动端/外网浏览器"] 
    Express["🌐 Node.js Express (Port: 3399)"]
    WS["🔌 WebSocket 增量通道 (noServer Upgrade)"]
    CDP["🔗 Chrome DevTools Protocol (Port: 9000)"]
    Desktop["💻 Mac Antigravity Desktop App"]

    User -- "1. 网页载入 & API 点击发送" --> Express
    User -- "2. WS 双向持续连接" --> WS
    WS -- "3. 增量 DOM 广播 (20KB)" --> User
    Express -- "4. 物理事件投递 & 动作执行" --> CDP
    CDP -- "5. 桌面渲染状态轮询" --> Express
    Desktop -- "6. 真实的 DOM 树结构" --> CDP
```

### 核心技术设计债与完美击破记录 (Technical Caveats & Solutions)

在系统迭代过程中，我们遭遇了两个几乎能判项目死刑的“硬骨头”技术难题，并进行了针对性击破。请您在维护时遵循相同的设计思想：

#### 1. 🖱️ 为什么不使用传统的 `el.click()`？
*   **痛点**：桌面端的 Antigravity 界面是高度复杂现代的 React/Tailwind 应用，带有许多复杂的 SVG 图标、React 状态绑定和下拉框。在最初的版本中，前端将点击动作通过 `/api/click` 发给后端，后端在 Chrome 环境里尝试抓取元素执行 `el.click()`。
*   **失效原因**：React 对很多交互做的是合成事件监听，对于复杂的 SVG 标签和 React 触发的悬浮 dialog，传统的 DOM 合成点击事件会**直接被 React 丢弃**，造成“点击没有任何反应，按钮点不了”的灾难。
*   **破局方案（CDP Hardware Click）**：
    1.  前端点击时，通过 `data-remote-id` 将元素标识发回。
    2.  后端在 `server.js` 的 `/api/click` 接口中，首先执行一段脚本，通过 `getBoundingClientRect()` 计算出该元素在真实屏幕视窗中的**物理中心绝对坐标** `{x, y}`。
    3.  通过 `chrome-remote-interface`，调用 CDP 底层的硬件输入接口投递指令：
        - `Input.dispatchMouseEvent({ type: 'mouseMoved', x, y })`
        - `Input.dispatchMouseEvent({ type: 'mousePressed', button: 'left', x, y, clickCount: 1 })`
        - `Input.dispatchMouseEvent({ type: 'mouseReleased', button: 'left', x, y, clickCount: 1 })`
    4.  这绕过了所有前端事件的虚假阻碍，让浏览器内核以为是**真实的物理鼠标在进行点击**。从此所有 React 对话框、下拉菜单、关闭按钮 and 关闭设置均能 100% 成功点击响应！

#### 2. 🚀 为什么必须使用“按需增量更新协议”？
*   **痛点**：原来每隔 500ms 服务端就会通过 WebSocket 下发一次完整的 HTML DOM 和全局 CSS 样式数据包。由于 Antigravity Desktop 的样式表极度膨胀，加上几百个 CSS 变量，每个数据包的大小常年维持在 **440KB** 以上。
*   **失效原因**：在外网通过 Ngrok 等穿透通道访问时，每半秒接近 0.5MB 的下行宽带流会导致外网手机移动端网络瞬间卡死，造成严重的重绘闪烁和数十秒的极高操作延迟。
*   **破局方案 (增量同步机制)**：
    *   **客户端标记**：在 WebSocket 连接握手成功后，我们在服务器端的 `ws` 实例上打上 `ws.isFirstSync = true` 标记。
    *   **按需同步逻辑**：
        1.  **首次握手 (First Sync)**：下发带有 `isFull: true` 标记的全量数据包，包含完整的庞大 `css` 字符串和 `styleVars` JSON 对象。前端 `app.js` 将其注入 DOM 样式中。
        2.  **日常心跳 (Incremental Sync)**：过滤掉一切 CSS 数据，只传输最新的 `html`。这使数据包体积**从 440KB 直接缩减至 10-20KB**，缩减了 95% 以上的流量！
        3.  **防抖检测 (Cache-Diffing)**：在服务端 `server.js` 维护一个 `lastHtml` 缓存。如果最新的屏幕渲染 HTML 结构和缓存完全一致，且没有新的客户端连接加入，则**直接跳过该轮广播**。这使静态屏幕下的数据消耗量降为**绝对的 0**。

### 🔒 鉴权加固 (Authentication Protocol)

为了杜绝外网控制端被扫描沦为肉鸡，我们在项目入口处设计了两重鉴权防护：
1. **HTTP Basic Auth 拦截**：如果配置了用户名密码，在 Express 层将执行 `checkAuth` 中间件，未通过的请求一律打回 `401 Unauthorized` 并要求输入密码。
2. **WebSocket Upgrade 防卫**：在 `server.on('upgrade')` 中，拦截 WebSocket 握手请求。
   - 提取并比对 HTTP 握手自带的 `Authorization` 头部信息。
   - 提取并比对 URL 查询参数中的 `?auth=base64_str` 值（以便于不支持 Header 升级的客户端接入）。
   - 鉴权失败立即调用 `socket.destroy()` 掐断链路，使其在协议握手前就被直接拒绝。

### 💡 给未来 AI 助手的开发任务建议

如果您需要继续扩展此项目，可以参考以下潜在的优化方向：
1. **画面压缩与变化差异补丁 (DOM Diff Patching)**：虽然我们已经将包瘦身到了 20KB 左右，但如果您觉得还有提升空间，可以使用类似于 `jsdiff` 或自定义的 patch 协议，只在 WebSocket 中传输差异部分的 Patch，让渲染更加丝滑。
2. **多会话分离 (Multi-session Support)**：如果桌面端将来支持多页面，需要在 `CAPTURE_SCRIPT` 中通过 CDP 动态侦测并跟随活动的 Tab。
3. **加入虚拟软键盘交互支持**：对于特殊按键（如 Command, Control 组合键），在 Web UI 上添加快捷键面板，同样通过 CDP 的 `Input.dispatchKeyEvent` 投递给桌面端。

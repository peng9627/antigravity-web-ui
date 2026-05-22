# 将 Web 控制台重构为 Antigravity 桌面版镜像代理

## 背景与目标
用户希望在之前编写的 `antigravity-web-ui` 项目中，借鉴开源项目 `antigravity_phone_chat` 的原理，彻底抛弃对第三方大模型 API 的依赖，转而通过底层协议接管本地运行的 **Antigravity 2.0 桌面版**。
最终目标：在手机网页上发送文字，实质上是在操控电脑桌面版的输入框发消息；桌面版生成的文字，实时“投屏”到手机气泡中。

## 方案评估：能否实现？
**答案是：完全可以实现。** 
Node.js 拥有非常完善的 CDP（Chrome DevTools Protocol）生态（比如 `chrome-remote-interface` 或 `puppeteer-core`）。只要您的 Antigravity 桌面版带上了 `--remote-debugging-port=9000` 参数启动，我们的 `server.js` 就能像“骇客”一样长驱直入。

## 核心技术难点 (Difficulties)

在我们的独立 Web 项目中实现这种“镜像劫持”，存在以下几个极具挑战的难点，这也是我们需要重点攻克的：

> [!WARNING]
> **1. UI 状态与真机的完全脱节 (State Desync)**
> 之前的网页，项目和对话列表是我们自己存在 `data/` 文件夹的。一旦接管桌面版，**“真正的对话数据”全部在桌面版内部**。
> **难点**：我们很难完美读取并操控桌面版的“左侧侧边栏”来切换项目。最稳妥的做法是：**手机端只作为当前桌面上处于“激活状态”的对话的只读/输入监视器**。手机端的侧边栏可能需要隐藏，或者只是单向同步桌面版当前可见的列表。

> [!IMPORTANT]
> **2. 实时流式输出的监听 (Streaming DOM Mutation)**
> 桌面版在输出 AI 内容时，是直接修改 DOM 树（打字机效果）。
> **难点**：我们的 Node.js 必须通过 CDP 注入一段 `MutationObserver` 脚本，或者以 100ms 的极高频率轮询桌面版的对话框 DOM 结构，发现有新的文字变化，立刻通过 WebSocket 传给手机气泡。如果轮询过快会占用 CPU，过慢会失去“丝滑打字”的感觉。

> [!CAUTION]
> **3. 复杂的元素点击与输入模拟 (Input Injection)**
> 桌面版是用 React/Vue 等框架写的，直接修改 `input.value` 往往无法触发其内部状态更新。
> **难点**：我们必须通过 CDP 模拟真实的键盘敲击（Dispatch KeyEvent）和鼠标点击（Dispatch MouseEvent），精确锁定桌面版那个 `contenteditable="true"` 的输入框，模拟回车发送。

## 拟定架构调整 (Proposed Changes)

为了实现这个目标，我将对现有的 `antigravity-web-ui` 进行以下底层架构大换血：

### 1. 后端完全剥离 API (`server.js`)
#### [DELETE] 删除对 Gemini API 的调用逻辑
#### [MODIFY] 引入 `chrome-remote-interface` 库
通过 HTTP 请求 `http://localhost:9000/json/list` 获取桌面版 WebSocket Debugger URL，建立长连接。
#### [NEW] 实现 CDP 代理逻辑
* **注入拦截脚本**：监控 `#conversation` 或类似 DOM ID 的变化。
* **消息发送接口**：接收手机发来的文字，转化为 CDP `Input.dispatchKeyEvent` 发送给桌面版。

### 2. 前端精简为“监控面具” (`app.js` & `index.html`)
#### [MODIFY] 冻结左侧边栏
既然操作的是桌面版，新建项目和对话的控制权交还给电脑端。左侧边栏可以改为“当前电脑端对话信息展示”。
#### [MODIFY] WebSocket 协议重写
将其改为被动接收模式，不再携带历史记录，纯粹作为一块“副屏显示器”展示电脑端吐出的增量 DOM。

## 用户确认 (Open Questions)

在开始写代码“动大手术”之前，我需要向您确认您的预期：

1. **左侧列表的取舍**：接管桌面版后，手机上很难再随意“创建项目”和“切换项目”（因为跨层级的 DOM 抓取极易因桌面版更新而失效）。您是否接受**手机端主要作为一个单纯的“收发消息窗口”**（即电脑打开了哪个对话，手机上就只能在这个对话里聊）？
2. **是否需要立即动手改造**：这需要删掉我们之前写的很大一部分数据库和 API 逻辑。如果您同意，请点击批准计划！

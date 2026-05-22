# Antigravity Web UI Remote Control Console 🚀 / 远程控制控制台 🚀

[English README](#-english-readme) | [中文版 README](#-中文版-readme)

---

## 🇺🇸 English README

This is an ultra-minimalist, lightweight, and highly aesthetic mobile/desktop Web console deeply customized for **Antigravity**. Whether you are in the local network or accessing from the public internet, you can monitor and control your locally running Antigravity desktop application in real-time through an elegant Web chat interface.

> [!NOTE]
> This project has been heavily optimized for transmission overhead and package size to ensure smooth performance under public network and weak connection environments.

### 📸 Interface Preview

![Antigravity Web UI Remote Console](screenshot.png)

### ✨ Key Features

1. **🎨 Premium & Aesthetic Design**: Styled after Claude.ai's minimalist chat experience, featuring an elegant dark mode and glassmorphism design tailored for mobile screens.
2. **🛡️ Military-grade Security (Credential Lock)**: Supports **security credential locks (HTTP Basic Auth)** and **WebSocket upgrade handshake verification** to protect your Mac's privacy from public internet intrusions.
3. **🚀 Ultra-fast Low-latency Data Stream**:
   - **First Sync**: Transmits the full page DOM and CSS variable rules.
   - **Subsequent Heartbeats**: Filters out all redundant CSS (reducing size by 95%), sending only incremental adjustments of the HTML DOM.
   - **Zero Overhead on Idle**: Bandwidth consumption drops to absolute zero when the Mac desktop remains unchanged, saving your mobile data.
4. **🖱️ Hardware-level Mouse & Keyboard Simulation**: Replaced traditional DOM `click()` events that easily fail. The backend uses **CDP absolute coordinate driving** to simulate real hardware mouse clicks, enabling perfect interactions with all React/SVG buttons and complex elements.

### 🛠️ Local Quick Start

#### 1. Start Antigravity in Debug Mode
Make sure your Antigravity desktop application has enabled the Chrome Remote Debugging port (default is `9000`). Select your operating system below to start it with debugging enabled:

##### 🍎 For macOS Users
Launch the app via Terminal with the debugging flag:
```bash
/Applications/Antigravity.app/Contents/MacOS/Antigravity --remote-debugging-port=9000
```

##### 🔌 For Windows Users
Choose one of the following methods:
- **Method A (Command Line / PowerShell)**:
  ```powershell
  .\Antigravity.exe --remote-debugging-port=9000
  ```
- **Method B (GUI Desktop Shortcut)**:
  1. Right-click the Antigravity desktop shortcut, then select **Properties**.
  2. In the **Target** input field, append `--remote-debugging-port=9000` to the very end (ensure there is a space before the flag).
  3. Click **OK**, and launch the app via this shortcut.

##### 🐧 For Linux Users
Run the executable with the flag:
```bash
./antigravity --remote-debugging-port=9000
```

#### 2. Start the Web UI Bridge Server
Enter the directory of this project:
```bash
cd /path/to/antigravity-web-ui
npm install   # Install dependencies for the first run
node server.js
```
The server will run on `http://localhost:3399` by default.

### 🔒 Public Network Tunneling Config (Ngrok)

Since this system can fully control your physical Mac, **it must never be exposed to the public internet without password protection.**

#### Step 1: Set Credentials Lock
You can enable password protection through either the **config file** or **environment variables**. The server will automatically intercept unauthorized requests once enabled.

##### Method A: Use Config File (Recommended)
Create or edit the `config.json` file in the root directory:
```json
{
  "username": "admin",
  "password": "your_secure_strong_password"
}
```

##### Method B: Start with Environment Variables
Pass credentials when starting the server:
```bash
REMOTE_USER=admin REMOTE_PASS=your_secure_password node server.js
```

#### Step 2: Enable Ngrok Tunneling

##### 1. Add your Authtoken (if not already done)
```bash
ngrok config add-authtoken <YOUR_NGROK_AUTHTOKEN>
```

##### 2. Start tunneling securely (specify Singapore region for lower latency in Asia)
Using Ngrok's cloud Basic Auth lock and AP node, run:
```bash
ngrok http 3399 --region=ap
```
If you want to apply credentials directly on Ngrok's cloud service, you can run:
```bash
ngrok http 3399 --region=ap --basic-auth="admin:your_secure_password"
```

Once started, the Ngrok terminal will print a public Forwarding link (e.g., `https://xxxx.ngrok-free.app`). Open it in your mobile browser, enter your credentials, and control your Mac from anywhere!

### 📂 Directory Structure

```
antigravity-web-ui/
├── server.js          # Express Routing + WebSocket Incremental Broadcast + CDP Physical Bridge
├── package.json       # Dependencies
├── config.json        # Credentials config file (optional)
├── public/
│   ├── index.html     # Premium Web Console HTML
│   ├── style.css      # Full Glassmorphism Styles
│   └── app.js         # Frontend logic, diff DOM rendering, CDP click interception
├── AGENT.md           # Underlying technical principles for future AI Coding Assistants
└── LICENSE            # MIT License file
```

### 📄 License
This project is licensed under the [MIT License](LICENSE).

---

## 🇨🇳 中文版 README

这是一个专为 **Antigravity** 深度定制的极简、轻量、高美感移动端/桌面端 Web 控制台。无论您在局域网内还是远在外网，均可通过精美的 Web 聊天界面，实时监视并操控您 Mac 本地运行的 Antigravity 桌面应用。

> [!NOTE]
> 本项目已针对**公网弱网环境**进行了极限的体积与传输开销优化。

### 📸 界面预览

![Antigravity Web UI Remote Console 界面预览](screenshot.png)

### ✨ 核心特性

1. **🎨 极高质感设计**：对标 Claude.ai 的极简聊天交互，采用暗黑精致风、磨砂玻璃拟物设计，专为手机屏幕而生。
2. **🛡️ 军工级安全保障 (加密码锁)**：支持**安全密码锁 (HTTP Basic Auth)** 和 **WebSocket 升级握手校验**，防范公网黑客入侵，保护您的 Mac 隐私。
3. **🚀 极速低延迟数据流**：
   - **首次同步**：发送完整的页面 DOM 与 CSS 变量规则。
   - **后续心跳**：滤除一切重复的 CSS（降幅 95% 体积），仅做 HTML DOM 的增量微调。
   - **空网零开销**：在 Mac 桌面没有发生变化时，网络带宽占用归零，极为节省移动流量。
4. **🖱️ 硬件级键鼠模拟**：放弃了容易失效的传统 DOM `click()` 合成事件，后端通过 **CDP 物理坐标驱动** 模拟真实的硬件鼠标点击，完美点击一切 React/SVG 按钮和复杂元素。

### 🛠️ 本地快速开始

#### 1. 启动 Antigravity 调试模式
请确保您的 Antigravity 桌面应用在启动时开启了 Chrome 远程调试端口（默认 `9000`）。请根据您的操作系统选择对应的启动方法：

##### 🍎 For macOS 用户
通过终端命令行带上调试参数启动：
```bash
/Applications/Antigravity.app/Contents/MacOS/Antigravity --remote-debugging-port=9000
```

##### 🔌 For Windows 用户
您可以选择以下任一方式启动：
- **方式 A（命令行 / PowerShell）**：
  ```powershell
  .\Antigravity.exe --remote-debugging-port=9000
  ```
- **方式 B（桌面快捷方式属性配置，推荐）**：
  1. 在桌面的 Antigravity 快捷方式上点击**右键**，选择 **“属性”**。
  2. 在 **“目标” (Target)** 输入框内容的末尾，先敲一个空格，然后追加：`--remote-debugging-port=9000`。
  3. 点击**确定**保存，随后直接双击该快捷方式启动桌面端。

##### 🐧 For Linux 用户
通过终端运行二进制文件启动：
```bash
./antigravity --remote-debugging-port=9000
```

#### 2. 启动 Web UI 桥接服务
进入本项目目录：
```bash
cd /path/to/antigravity-web-ui
npm install   # 首次运行安装依赖
node server.js
```
服务默认运行在 `http://localhost:3399`。

### 🔒 外网安全穿透配置 (Ngrok)

由于本系统能操控您的实体 Mac 电脑，**绝对不能在无密码保护的情况下裸露在公网上**。

#### 第一步：设置安全密码锁
您可以通过**配置文件**或**环境变量**来启用密码保护。服务在检测到密码后，会自动拦截一切未登录请求。

##### 方式 A：使用配置文件（推荐）
在项目根目录下创建（或修改） `config.json` 文件：
```json
{
  "username": "admin",
  "password": "您想要设置的强密码"
}
```

##### 方式 B：使用环境变量启动
在启动服务时传入凭证：
```bash
REMOTE_USER=admin REMOTE_PASS=您的强密码 node server.js
```

#### 第二步：一键开启 Ngrok 穿透

##### 1. 绑定您的授权 Token (如未绑定)
```bash
ngrok config add-authtoken <您的NGROK_AUTHTOKEN>
```

##### 2. 安全启动穿透（指定亚洲区以降低延迟）
使用 Ngrok 的云端 Basic Auth 锁以及新加坡节点，运行：
```bash
ngrok http 3399 --region=ap
```
如果您想在 Ngrok 云端直接加锁，也可以直接使用以下参数（此时本地 `config.json` 无需额外配密）：
```bash
ngrok http 3399 --region=ap --basic-auth="admin:您的强密码"
```

启动后，Ngrok 终端会输出一个公网的 `Forwarding` 链接（例如 `https://xxxx.ngrok-free.app`）。在手机或外网浏览器中打开该链接，输入密码即可随时随地掌控您的电脑！

### 📂 文件目录结构

```
antigravity-web-ui/
├── server.js          # Express 路由 + WebSocket 增量分发 + CDP 物理桥接
├── package.json       # 项目依赖
├── config.json        # 安全密码配置文件（自定义）
├── public/
│   ├── index.html     # 精美 Web 控制台 HTML
│   ├── style.css      # 全量玻璃拟物样式
│   └── app.js         # 前端控制逻辑、差异 DOM 渲染、CDP 点击拦截
├── AGENT.md           # 面向 AI 编码助手的底层技术原理解析（专供后续助手查阅）
└── LICENSE            # MIT 开源许可证文件
```

### 📄 开源许可证
本项目基于 [MIT 开源许可证](LICENSE) 授权。

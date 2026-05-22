#!/bin/bash
echo "==================================================="
echo "🚀 启动 Antigravity 远程访问极速安全通道"
echo "==================================================="

# 确保处于脚本所在目录下
cd "$(dirname "$0")"

# 检查 config.json 里的密码
if [ ! -f "config.json" ]; then
    echo "⚠️  提示：未在当前目录检测到 config.json 配置文件。"
    echo "为了防止您的 Mac 被外网恶意控制，强烈建议创建 config.json 来加锁！"
    echo "示例格式："
    echo '{"username": "admin", "password": "您的强密码"}'
    echo "==================================================="
fi

# 启动 Node 服务在后台
echo "1. 正在后台启动本地 Web 桥接服务器 (Port: 3399)..."
node server.js > /dev/null 2>&1 &
NODE_PID=$!

# 捕获退出信号，确保退出脚本时自动杀掉后台的 node 进程，防止端口一直被占用
trap "echo -e '\n🛑 正在关闭服务并清理后台进程...'; kill $NODE_PID; exit 0" INT TERM EXIT

# 等待本地 node 服务初始化
sleep 1.5

# 检查 node 服务是否成功启动
if ! kill -0 $NODE_PID 2>/dev/null; then
    echo "❌ 错误：本地 Web 服务器启动失败，请检查端口 3399 是否已被占用！"
    exit 1
fi

echo "✅ 本地服务器启动成功！"
echo "2. 正在启动 Ngrok 公网穿透 (已自动优化为新加坡亚太 ap 节点)..."
echo "👉 请在下方的终端输出中寻找 [Forwarding] 对应的 https://xxxx.ngrok-free.app 链接！"
echo "👉 您可以使用手机或外网浏览器打开该链接，输入密码登录以进行远程操控。"
echo "👉 随时按下 [Ctrl + C] 即可一键安全退出所有服务。"
echo "==================================================="

# 启动 Ngrok（支持通过 Ctrl+C 触发上面的 trap 陷阱）
ngrok http 3399 --region=ap

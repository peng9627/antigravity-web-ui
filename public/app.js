// ==================== 国际化 (i18n) 模块 ====================
const i18nDict = {
  zh: {
    sidebar_title: "Antigravity Remote",
    status_connected: "已连接至桌面终端",
    sidebar_desc: "您的手机现已成为桌面版 Antigravity 的超级遥控器。<br><br>所有消息将直接发送至电脑端执行，电脑端的计算结果和代码将实时镜像投屏到此界面。",
    chat_title: "桌面同步模式 (Live)",
    sync_waiting: "正在同步桌面版视窗...",
    input_placeholder: "输入指令，控制您的电脑...",
    conn_lost: "⚠️ 连接已断开，正在尝试重连..."
  },
  en: {
    sidebar_title: "Antigravity Remote",
    status_connected: "Connected to Desktop",
    sidebar_desc: "Your phone is now a super remote control for Antigravity desktop.<br><br>All messages are sent directly to the PC. Terminal output and code mirror here in real time.",
    chat_title: "Desktop Sync Mode (Live)",
    sync_waiting: "Syncing desktop window...",
    input_placeholder: "Enter commands to control your computer...",
    conn_lost: "⚠️ Connection lost, trying to reconnect..."
  }
};

let currentLang = localStorage.getItem('antigravity_lang');
if (!currentLang) {
  const browserLang = navigator.language || navigator.userLanguage;
  currentLang = (browserLang && browserLang.toLowerCase().startsWith('zh')) ? 'zh' : 'en';
}

function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('antigravity_lang', lang);
  
  // 遍历并翻译所有带 data-i18n 的普通静态标签
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (i18nDict[lang] && i18nDict[lang][key]) {
      // 添加短暂动效类
      el.classList.remove('i18n-fade');
      void el.offsetWidth; // 触发回流，确保动画再次加载
      el.classList.add('i18n-fade');
      el.innerHTML = i18nDict[lang][key];
    }
  });

  // 遍历并翻译所有带 data-i18n-placeholder 的输入框提示文字
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (i18nDict[lang] && i18nDict[lang][key]) {
      el.placeholder = i18nDict[lang][key];
    }
  });

  // 更新语言切换按钮状态样式
  document.querySelectorAll('.lang-btn').forEach(btn => {
    if (btn.getAttribute('data-lang') === lang) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// 绑定语言切换按钮点击事件
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const selectedLang = btn.getAttribute('data-lang');
      if (selectedLang !== currentLang) {
        applyLanguage(selectedLang);
      }
    });
  });
  
  // 初始化界面语言
  applyLanguage(currentLang);
});

const els = {
  desktopView: document.getElementById('desktop-view'),
  chatForm: document.getElementById('chat-form'),
  chatInput: document.getElementById('chat-input'),
  sendBtn: document.getElementById('send-btn'),
  menuBtn: document.getElementById('menu-btn'),
  closeSidebar: document.getElementById('close-sidebar'),
  sidebar: document.getElementById('sidebar')
};

// Inject dynamic styles from the desktop
const styleNode = document.createElement('style');
document.head.appendChild(styleNode);

// Establish WebSocket for DOM mirroring
const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const ws = new WebSocket(`${protocol}//${window.location.host}/`);

ws.onopen = () => {
  console.log('Connected to local bridge');
};

let isFirstLoad = true;

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === 'sync') {
    // 仅在数据包中包含 css 时更新样式表节点，避免重复重绘
    if (data.css !== undefined && styleNode.textContent !== data.css) {
      styleNode.textContent = data.css;
    }
    
    // Apply desktop's theme classes to the actual html and body tags 
    // so background colors and global Tailwind rules trigger correctly
    document.documentElement.className = data.htmlClass || '';
    document.body.className = `dark-mode ${data.bodyClass || ''}`;
    
    // 仅在有变量更新时应用，节省 CPU 算力
    if (data.styleVars && typeof data.styleVars === 'object') {
        for (const [prop, value] of Object.entries(data.styleVars)) {
            document.body.style.setProperty(prop, value);
        }
    }
    els.desktopView.className = `chat-messages`;
    
    // Apply the desktop's body background color to our body AND to our popups!
    if (data.bg) {
        document.body.style.backgroundColor = data.bg;
        
        let dynamicBg = document.getElementById('dynamic-bg-style');
        if (!dynamicBg) {
            dynamicBg = document.createElement('style');
            dynamicBg.id = 'dynamic-bg-style';
            document.head.appendChild(dynamicBg);
        }
        // Force all React popups (Settings, Dropdowns) to have an opaque background matching the desktop theme
        dynamicBg.innerHTML = `
            #desktop-view [role="dialog"],
            #desktop-view [data-radix-popper-content-wrapper],
            #desktop-view > div:not(#root):not(#a11y-live-announcer):not(.sr-only):not(script):not([aria-hidden="true"]) {
                background-color: ${data.bg} !important;
            }
        `;
    }
    
    // 1. Identify all scrollable elements and save their positions BEFORE updating DOM
    const scrollStates = new Map();
    const allOldElements = els.desktopView.querySelectorAll('*');
    
    // Find the primary scrolling container (the one with the largest scrollHeight)
    let primaryScrollerIndex = -1;
    let maxScrollHeight = 0;
    let wasAtBottom = false;

    allOldElements.forEach((el, index) => {
        // Check if element is scrollable
        if (el.scrollHeight > el.clientHeight && el.clientHeight > 0) {
            scrollStates.set(index, el.scrollTop);
            if (el.scrollHeight > maxScrollHeight) {
                maxScrollHeight = el.scrollHeight;
                primaryScrollerIndex = index;
                // Check if user is scrolled to the very bottom (within 50px tolerance)
                wasAtBottom = (el.scrollHeight - el.scrollTop - el.clientHeight) < 50;
            }
        }
    });

    // 2. Update the DOM using morphdom to prevent flashing!
    const newDOM = document.createElement('div');
    newDOM.className = els.desktopView.className;
    newDOM.innerHTML = data.html;
    
    if (window.morphdom) {
        morphdom(els.desktopView, newDOM, {
            childrenOnly: true,
            // Preserve the user's focus/selection if they are interacting
            onBeforeElUpdated: function(fromEl, toEl) {
                if (fromEl.isEqualNode(toEl)) {
                    return false;
                }
                return true;
            }
        });
    } else {
        els.desktopView.innerHTML = data.html;
    }
    
    // 3. Restore scroll positions
    const allNewElements = els.desktopView.querySelectorAll('*');
    
    scrollStates.forEach((scrollTop, index) => {
        if (allNewElements[index]) {
            // If this was the primary scroller and it was at the bottom, 
            // OR if it's the first load, force it to the NEW bottom.
            if (index === primaryScrollerIndex && (wasAtBottom || isFirstLoad)) {
                allNewElements[index].scrollTop = allNewElements[index].scrollHeight;
            } else {
                // Otherwise restore the exact scroll position
                allNewElements[index].scrollTop = scrollTop;
            }
        }
    });

    if (isFirstLoad) {
        // Fallback for the wrapper itself just in case
        els.desktopView.scrollTop = els.desktopView.scrollHeight;
        isFirstLoad = false;
    }
  }
};

ws.onclose = () => {
  const errMsg = (i18nDict[currentLang] && i18nDict[currentLang].conn_lost) || "⚠️ Connection lost, trying to reconnect...";
  els.desktopView.innerHTML = `
    <div style="padding: 20px; text-align: center; color: #f87171;">
       <p>${errMsg}</p>
    </div>
  `;
  setTimeout(() => window.location.reload(), 3000);
};

// Input handlers
els.chatInput.addEventListener('input', () => {
  els.chatInput.style.height = 'auto';
  els.chatInput.style.height = Math.min(els.chatInput.scrollHeight, 150) + 'px';
  els.sendBtn.disabled = !els.chatInput.value.trim();
});

els.chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!els.sendBtn.disabled) els.chatForm.dispatchEvent(new Event('submit'));
  }
});

els.chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = els.chatInput.value.trim();
  if (!text) return;

  els.chatInput.value = '';
  els.chatInput.style.height = 'auto';
  els.sendBtn.disabled = true;

  try {
    await fetch('/api/send', { 
      method: 'POST', 
      headers: {'Content-Type': 'application/json'}, 
      body: JSON.stringify({ text }) 
    });
  } catch (err) {
    console.error('Send error:', err);
  }
});

// ==================== 远程点击极速响应处理器 ====================
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;
let lastClickTime = 0;

// 统一的点击触发器（带 200ms 防抖）
async function triggerRemoteClick(target, remoteId) {
  const now = Date.now();
  if (now - lastClickTime < 200) return;
  lastClickTime = now;

  // 视觉反馈动效
  const originalOpacity = target.style.opacity;
  target.style.opacity = '0.5';
  setTimeout(() => target.style.opacity = originalOpacity, 300);
  
  try {
    await fetch('/api/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remoteId })
    });
  } catch (err) {
    console.error('Click error:', err);
  }
}

// 1. 移动端触摸手势支持：消除 300ms 点击延迟，容忍手指微小滑动（抖动）
els.desktopView.addEventListener('touchstart', (e) => {
  const touch = e.touches[0];
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
  touchStartTime = Date.now();
}, { passive: true });

els.desktopView.addEventListener('touchend', async (e) => {
  const touch = e.changedTouches[0];
  const deltaX = Math.abs(touch.clientX - touchStartX);
  const deltaY = Math.abs(touch.clientY - touchStartY);
  const deltaTime = Date.now() - touchStartTime;

  // 只要滑动位移小于 10px（属于正常手抖范围），且按下时间小于 300ms
  if (deltaX < 10 && deltaY < 10 && deltaTime < 300) {
    let target = e.target;
    let remoteId = target.getAttribute('data-remote-id');
    
    while (!remoteId && target && target !== els.desktopView) {
        target = target.parentElement;
        if (target) remoteId = target.getAttribute('data-remote-id');
    }
    
    if (remoteId && remoteId !== 'root') {
      // 阻止浏览器后续的默认模拟 click 行为，避免双重触发
      e.preventDefault();
      triggerRemoteClick(target, remoteId);
    }
  }
});

// 2. PC 鼠标点击支持（或者不支持 touch 的浏览器回退方案）
els.desktopView.addEventListener('click', async (e) => {
  let target = e.target;
  let remoteId = target.getAttribute('data-remote-id');
  
  while (!remoteId && target && target !== els.desktopView) {
      target = target.parentElement;
      if (target) remoteId = target.getAttribute('data-remote-id');
  }
  
  if (!remoteId || remoteId === 'root') return;

  e.preventDefault();
  triggerRemoteClick(target, remoteId);
});

// Sidebar handlers for mobile
els.menuBtn.addEventListener('click', () => els.sidebar.classList.add('open'));
els.closeSidebar.addEventListener('click', () => els.sidebar.classList.remove('open'));

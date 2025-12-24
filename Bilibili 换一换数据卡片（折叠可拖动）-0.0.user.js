// ==UserScript==
// @name         Bilibili 换一换数据卡片（折叠可拖动）
// @match        https://www.bilibili.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  console.log('🟢 油猴脚本已加载');

  // ====== 注入页面上下文，hook fetch ======
  const script = document.createElement('script');
  script.textContent = `
    function normalizeItem(item) {
      if (item.goto === 'av') {
        return {
          type: 'video',
          title: item.title,
          author: item.owner?.name ?? '未知UP',
          view: item.stat?.view ?? 0,
          cover: item.pic,
          url: item.uri
        };
      }
      if (item.goto === 'ad' && item.business_info?.archive) {
        const arc = item.business_info.archive;
        return {
          type: 'ad',
          title: arc.title,
          author: arc.owner?.name ?? item.business_info.adver_name ?? '推广',
          view: arc.stat?.view ?? 0,
          cover: arc.pic,
          url: arc.short_link_v2 || item.business_info.url
        };
      }
      return null;
    }

    (function () {
      const rawFetch = window.fetch;
      window.fetch = async function (...args) {
        const url = args[0]?.toString?.() || '';
        const response = await rawFetch.apply(this, args);
        if (
          url.includes('/x/web-interface') &&
          url.includes('/top/feed/rcmd')
        ) {
          response.clone().json().then(json => {
            const items = json?.data?.item;
            if (Array.isArray(items)) {
              const videos = items.map(normalizeItem).filter(Boolean);
              window.postMessage({ source: 'bili-rcmd', videos });
            }
          });
        }
        return response;
      };
    })();
  `;
  document.documentElement.appendChild(script);

  // ====== 页面 UI 逻辑 ======
  let card;
  const historyVideos = [];
  let currentIndex = 0;
  let isCollapsed = false;

  window.addEventListener('message', e => {
    if (e.data?.source !== 'bili-rcmd') return;
    const newVideos = e.data.videos;
    historyVideos.unshift(newVideos);
    if (historyVideos.length > 3) historyVideos.pop();
    currentIndex = 0;
    renderCard();
  });

  function renderCard() {
    if (!card) {
      card = createCard();
      document.body.appendChild(card);
    }

    const list = card.querySelector('.bili-card-list');
    const tabs = card.querySelector('.bili-card-tabs');

    if (isCollapsed) {
      list.style.display = 'none';
      tabs.style.display = 'none';
    } else {
      list.style.display = 'block';
      tabs.style.display = 'flex';
      list.innerHTML = '';
      if (historyVideos[currentIndex]) {
        historyVideos[currentIndex].forEach(v => list.appendChild(createItem(v)));
      }
    }

    const buttons = card.querySelectorAll('.bili-tab-btn');
    buttons.forEach((btn, idx) => {
      btn.style.fontWeight = idx === currentIndex ? 'bold' : 'normal';
      btn.style.background = idx === currentIndex ? '#f0f0f0' : 'transparent';
    });
  }

  function createCard() {
    const div = document.createElement('div');
    div.id = 'bili-rcmd-card';
    div.innerHTML = `
      <div class="bili-card-title">
        📺 换一换推荐（最近三次）
        <button class="bili-collapse-btn">🔽</button>
      </div>
      <div class="bili-card-tabs">
        <button class="bili-tab-btn">最新</button>
        <button class="bili-tab-btn">上一次</button>
        <button class="bili-tab-btn">再前一次</button>
      </div>
      <div class="bili-card-list"></div>
    `;

    div.style.cssText = `
      position: fixed;
      left: 16px;
      bottom: 16px;
      width: 360px;
      max-height: 70vh;
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0,0,0,.15);
      z-index: 999999;
      overflow: hidden;
      font-family: system-ui;
      cursor: grab;
    `;

    const style = document.createElement('style');
    style.textContent = `
      #bili-rcmd-card .bili-card-title {
        padding: 10px 12px;
        font-weight: bold;
        border-bottom: 1px solid #eee;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      #bili-rcmd-card .bili-card-tabs {
        display: flex;
        justify-content: space-around;
        border-bottom: 1px solid #eee;
      }
      .bili-tab-btn {
        flex: 1;
        padding: 6px 0;
        border: none;
        background: transparent;
        cursor: pointer;
        font-size: 13px;
      }
      .bili-tab-btn:hover { background: #f9f9f9; }
      .bili-card-list { overflow-y: auto; max-height: 60vh; }
      .bili-item {
        display: flex;
        gap: 8px;
        padding: 8px;
        border-bottom: 1px solid #f0f0f0;
        cursor: pointer;
      }
      .bili-item:hover { background: #f6f6f6; }
      .bili-item img {
        width: 96px;
        height: 54px;
        object-fit: cover;
        border-radius: 6px;
        flex-shrink: 0;
      }
      .bili-item-title { font-size: 13px; line-height: 1.4; font-weight: 500; }
      .bili-item-meta { font-size: 12px; color: #888; margin-top: 4px; }
      .bili-collapse-btn { border: none; background: transparent; cursor: pointer; font-size: 14px; }
    `;
    document.head.appendChild(style);

    // 栏目切换
    const buttons = div.querySelectorAll('.bili-tab-btn');
    buttons.forEach((btn, idx) => { btn.onclick = () => { currentIndex = idx; renderCard(); }; });

      // 折叠按钮
      const collapseBtn = div.querySelector('.bili-collapse-btn');
      collapseBtn.onclick = () => {
          isCollapsed = !isCollapsed;
          collapseBtn.textContent = isCollapsed ? '🔼' : '🔽';
          if (isCollapsed) {
              div.style.height = div.querySelector('.bili-card-title').offsetHeight + 'px';
              div.querySelector('.bili-card-tabs').style.display = 'none';
              div.querySelector('.bili-card-list').style.display = 'none';
          } else {
              div.style.height = 'auto';
              div.querySelector('.bili-card-tabs').style.display = 'flex';
              div.querySelector('.bili-card-list').style.display = 'block';
              renderCard(); // 重新渲染列表
          }
      };


    // 拖动整个卡片
    let isDragging = false, startX, startY, origX, origY;
    div.addEventListener('mousedown', e => {
      // 点击按钮不触发拖动
      if (e.target === collapseBtn || e.target.classList.contains('bili-tab-btn')) return;
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      const rect = div.getBoundingClientRect();
      origX = rect.left;
      origY = rect.top;
      div.style.cursor = 'grabbing';
      e.preventDefault();
    });
    document.addEventListener('mousemove', e => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      div.style.left = origX + dx + 'px';
      div.style.top = origY + dy + 'px';
    });
    document.addEventListener('mouseup', () => { isDragging = false; div.style.cursor = 'grab'; });

    return div;
  }

  function createItem(video) {
    const div = document.createElement('div');
    div.className = 'bili-item';
    div.innerHTML = `
      <img src="${video.cover}">
      <div>
        <div class="bili-item-title">${video.title}</div>
        <div class="bili-item-meta">
          👤 ${video.author} · ▶ ${formatView(video.view)}
        </div>
      </div>
    `;
    div.onclick = () => window.open(video.url, '_blank');
    return div;
  }

  function formatView(num) {
    if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
    if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
    return num;
  }

})();

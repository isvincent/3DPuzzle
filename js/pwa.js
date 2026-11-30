/* =========================================================================
   PWA：Service Worker 註冊、更新提示、安裝按鈕、離線提示、載入逾時處理
   （一般 script，即使 3D 模組載入失敗也能運作）
   ========================================================================= */
(function () {
  'use strict';

  var toastEl = document.getElementById('toast');
  var toastText = document.getElementById('toast-text');
  var toastAction = document.getElementById('toast-action');
  var toastTimer = null;

  function showToast(text, actionLabel, onAction, duration) {
    if (!toastEl) return;
    toastText.textContent = text;
    if (actionLabel) {
      toastAction.textContent = actionLabel;
      toastAction.hidden = false;
      toastAction.onclick = function () {
        hideToast();
        onAction();
      };
    } else {
      toastAction.hidden = true;
      toastAction.onclick = null;
    }
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    if (duration !== 0) toastTimer = setTimeout(hideToast, duration || 3500);
  }

  function hideToast() {
    if (toastEl) toastEl.hidden = true;
  }

  /* ---------- 載入逾時：3D 引擎（CDN）無法下載時給予提示 ---------- */
  setTimeout(function () {
    if (window.__puzzleReady) return;
    var loader = document.getElementById('loading-overlay');
    if (!loader) return;
    loader.classList.add('is-error');
    document.getElementById('loader-title').textContent = '載入時間比預期久';
    document.getElementById('loader-sub').textContent = navigator.onLine
      ? '3D 引擎仍在下載中，網路較慢時請稍候，或按下方按鈕重新載入。'
      : '目前沒有網路連線。第一次開啟需要連網下載 3D 引擎，之後即可離線遊玩。';
    var btn = document.getElementById('btn-reload');
    btn.hidden = false;
    btn.onclick = function () { location.reload(); };
  }, 20000);

  /* ---------- 連線狀態 ---------- */
  window.addEventListener('offline', function () {
    showToast('📴 已離線，遊戲仍可繼續遊玩');
  });
  window.addEventListener('online', function () {
    showToast('🌐 已恢復網路連線');
  });

  /* ---------- 安裝按鈕（Chrome / Edge / Android） ---------- */
  var deferredPrompt = null;
  var installBtn = document.getElementById('btn-install');

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.hidden = false;
  });

  if (installBtn) {
    installBtn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () {
        deferredPrompt = null;
        installBtn.hidden = true;
      });
    });
  }

  window.addEventListener('appinstalled', function () {
    if (installBtn) installBtn.hidden = true;
    showToast('✅ 已安裝！可從主畫面開啟數字推盤');
  });

  /* ---------- Service Worker ---------- */
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;

  var refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (refreshing) return;
    refreshing = true;
    location.reload();
  });

  function promptUpdate(worker) {
    showToast('🆕 有新版本可以使用', '立即更新', function () {
      worker.postMessage({ type: 'SKIP_WAITING' });
    }, 0);
  }

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);

      reg.addEventListener('updatefound', function () {
        var worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', function () {
          if (worker.state !== 'installed') return;
          if (navigator.serviceWorker.controller) {
            promptUpdate(worker);
          } else {
            showToast('📦 已可離線遊玩');
          }
        });
      });
    }).catch(function (err) {
      console.warn('Service Worker 註冊失敗：', err);
    });
  });
})();

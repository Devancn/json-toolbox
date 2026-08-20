// ──────────────────────────────────────────────
// background.js - 点击图标时打开独立窗口
// ──────────────────────────────────────────────

let winId = null;

chrome.action.onClicked.addListener(() => {
  // 如果窗口已存在，聚焦它
  if (winId !== null) {
    chrome.windows.get(winId, (win) => {
      if (chrome.runtime.lastError || !win) {
        winId = null;
        createWindow();
      } else {
        chrome.windows.update(winId, { focused: true });
      }
    });
  } else {
    createWindow();
  }
});

function createWindow() {
  chrome.windows.create({
    url: chrome.runtime.getURL('popup.html'),
    type: 'popup',
    width: 1000,
    height: 720
  }, (win) => {
    winId = win.id;
  });
}

chrome.windows.onRemoved.addListener((id) => {
  if (id === winId) {
    winId = null;
  }
});

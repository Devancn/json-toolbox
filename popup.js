// ──────────────────────────────────────────────
// JSON Toolbox - popup 逻辑
// ──────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initResizers();
  initCopyButtons();
  initKeyboardShortcuts();
  initFormat();
  initParse();
  initCompare();
  initCompress();
});

// ── Tab 切换 ──
function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === `tab-${target}`));
    });
  });
}

// ── 拖拽分隔条：调整左右面板宽度 ──
function initResizers() {
  document.querySelectorAll('.resizer').forEach(resizer => {
    let startX = 0;
    let leftWidth = 0;
    let leftPanel = null;

    resizer.addEventListener('mousedown', (e) => {
      leftPanel = resizer.previousElementSibling;
      if (!leftPanel) return;

      startX = e.clientX;
      leftWidth = leftPanel.getBoundingClientRect().width;
      resizer.classList.add('dragging');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const containerWidth = leftPanel.parentElement.getBoundingClientRect().width;
        const newWidth = Math.max(150, Math.min(containerWidth - 150, leftWidth + dx));
        leftPanel.style.flex = 'none';
        leftPanel.style.width = newWidth + 'px';
      };

      const onUp = () => {
        resizer.classList.remove('dragging');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      };

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  });
}

// ── 工具函数 ──
function getIndent(selector) {
  const v = document.getElementById(selector).value;
  return v === '\\t' ? '\t' : parseInt(v, 10);
}

function flashCopyButton(btn) {
  const original = btn.textContent;
  btn.textContent = '已复制 ✓';
  btn.classList.add('copied');
  setTimeout(() => {
    btn.textContent = original;
    btn.classList.remove('copied');
  }, 1200);
}

function showOutput(el, html) {
  el.innerHTML = html;
}

function showError(el, msg) {
  el.innerHTML = `<span class="hl-error">⚠ ${msg}</span>`;
}

// ── 复制按钮 ──
function initCopyButtons() {
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      if (!target || !target.dataset.raw) return;
      navigator.clipboard.writeText(target.dataset.raw).then(() => {
        flashCopyButton(btn);
      });
    });
  });
}

// ── 快捷键：Cmd/Ctrl+A 全选 & Cmd/Ctrl+C 复制输出 ──
function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey)) return;

    const focused = document.activeElement;
    if (!focused || !focused.classList.contains('output-area')) return;

    // Cmd/Ctrl+A：全选当前输出区内容（而非整个页面）
    if (e.key === 'a') {
      e.preventDefault();
      const range = document.createRange();
      range.selectNodeContents(focused);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }

    // Cmd/Ctrl+C：无选区时复制全部结果
    if (e.key !== 'c') return;

    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) return;

    if (!focused.dataset.raw) return;
    e.preventDefault();
    navigator.clipboard.writeText(focused.dataset.raw).then(() => {
      const activeTab = document.querySelector('.tab-content.active');
      const btn = activeTab.querySelector(`.copy-btn[data-target="${focused.id}"]`);
      if (btn) flashCopyButton(btn);
    });
  });
}

// ── 语法高亮：把 JSON 字符串着色 ──
function syntaxHighlight(json) {
  json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return json.replace(
    /("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    match => {
      let cls = 'hl-number';
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? 'hl-key' : 'hl-string';
      } else if (/true|false/.test(match)) {
        cls = 'hl-bool';
      } else if (/null/.test(match)) {
        cls = 'hl-null';
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

// ══════════════════════════════
// 1. 格式化
// ══════════════════════════════
function initFormat() {
  const input = document.getElementById('format-input');
  const output = document.getElementById('format-output');
  const btn = document.getElementById('format-btn');

  btn.addEventListener('click', () => {
    const raw = input.value.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const indent = getIndent('format-indent');
      const formatted = JSON.stringify(parsed, null, indent);
      showOutput(output, syntaxHighlight(formatted));
      output.dataset.raw = formatted;
    } catch (e) {
      showError(output, `解析失败: ${e.message}`);
    }
  });
}

// ══════════════════════════════
// 2. 解析（仅显示格式化后的 JSON）
// ══════════════════════════════
function initParse() {
  const input = document.getElementById('parse-input');
  const output = document.getElementById('parse-output');
  const btn = document.getElementById('parse-btn');

  btn.addEventListener('click', () => {
    const raw = input.value.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const formatted = JSON.stringify(parsed, null, 2);
      showOutput(output, syntaxHighlight(formatted));
      output.dataset.raw = formatted;
    } catch (e) {
      showError(output, `解析失败: ${e.message}`);
    }
  });
}

// ══════════════════════════════
// 3. 对比
// ══════════════════════════════
function initCompare() {
  const leftEl = document.getElementById('compare-left');
  const rightEl = document.getElementById('compare-right');
  const output = document.getElementById('compare-output');
  const btn = document.getElementById('compare-btn');
  const swapBtn = document.getElementById('compare-swap');

  btn.addEventListener('click', () => {
    const leftRaw = leftEl.value.trim();
    const rightRaw = rightEl.value.trim();
    if (!leftRaw || !rightRaw) return;

    let left, right;
    try {
      left = JSON.parse(leftRaw);
    } catch (e) {
      return showError(output, `JSON A 解析失败: ${e.message}`);
    }
    try {
      right = JSON.parse(rightRaw);
    } catch (e) {
      return showError(output, `JSON B 解析失败: ${e.message}`);
    }

    const diffs = diffJSON(left, right, '');
    if (diffs.length === 0) {
      showOutput(output, '<span class="hl-string">✓ 两个 JSON 完全相同</span>');
      output.dataset.raw = '两个 JSON 完全相同';
    } else {
      const lines = diffs.map(d => {
        const path = d.path || '(root)';
        if (d.type === 'added') {
          return `+ ${path}: ${JSON.stringify(d.value)}`;
        }
        if (d.type === 'removed') {
          return `- ${path}: ${JSON.stringify(d.value)}`;
        }
        return `- ${path}: ${JSON.stringify(d.oldValue)} -> + ${path}: ${JSON.stringify(d.newValue)}`;
      });
      const text = lines.join('\n');

      const html = diffs.map(d => {
        const path = d.path || '(root)';
        if (d.type === 'added') {
          return `<span class="hl-added">+ ${path}: ${JSON.stringify(d.value)}</span>`;
        }
        if (d.type === 'removed') {
          return `<span class="hl-removed">- ${path}: ${JSON.stringify(d.value)}</span>`;
        }
        return `<span class="hl-removed">- ${path}: ${JSON.stringify(d.oldValue)}</span> -> <span class="hl-changed-new">${JSON.stringify(d.newValue)}</span>`;
      }).join('\n');

      showOutput(output, html);
      output.dataset.raw = text;
    }
  });

  swapBtn.addEventListener('click', () => {
    const tmp = leftEl.value;
    leftEl.value = rightEl.value;
    rightEl.value = tmp;
  });
}

function diffJSON(a, b, path) {
  const diffs = [];

  if (Array.isArray(a) && Array.isArray(b)) {
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      const p = `${path}[${i}]`;
      if (i >= a.length) {
        diffs.push({ type: 'added', path: p, value: b[i] });
      } else if (i >= b.length) {
        diffs.push({ type: 'removed', path: p, value: a[i] });
      } else {
        diffs.push(...diffJSON(a[i], b[i], p));
      }
    }
  } else if (isObject(a) && isObject(b)) {
    const allKeys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of allKeys) {
      const p = path ? `${path}.${key}` : key;
      if (!(key in a)) {
        diffs.push({ type: 'added', path: p, value: b[key] });
      } else if (!(key in b)) {
        diffs.push({ type: 'removed', path: p, value: a[key] });
      } else {
        diffs.push(...diffJSON(a[key], b[key], p));
      }
    }
  } else if (a !== b) {
    diffs.push({ type: 'changed', path, oldValue: a, newValue: b });
  }

  return diffs;
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// ══════════════════════════════
// 4. 压缩（可转义）
// ══════════════════════════════
function initCompress() {
  const input = document.getElementById('compress-input');
  const output = document.getElementById('compress-output');
  const escapeChk = document.getElementById('compress-escape');
  const btn = document.getElementById('compress-btn');

  btn.addEventListener('click', () => {
    const raw = input.value.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      let compressed = JSON.stringify(parsed);
      if (escapeChk.checked) {
        compressed = compressed.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      }
      const sizeBefore = new Blob([raw]).size;
      const sizeAfter = new Blob([compressed]).size;
      const ratio = ((1 - sizeAfter / sizeBefore) * 100).toFixed(1);
      const info = `\n\n── 压缩信息 ──\n原始: ${sizeBefore} bytes\n压缩: ${sizeAfter} bytes\n节省: ${ratio}%`;
      const display = escapeChk.checked
        ? compressed.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        : syntaxHighlight(compressed);
      showOutput(output, display + `<span style="color:var(--text-dim)">${info.replace(/\n/g, '<br>')}</span>`);
      output.dataset.raw = compressed;
    } catch (e) {
      showError(output, `解析失败: ${e.message}`);
    }
  });
}

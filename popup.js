// ──────────────────────────────────────────────
// Code Toolbox - popup 逻辑
// ──────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initResizers();
  initCopyButtons();
  initKeyboardShortcuts();
  initTreeToggles();
  initFormat();
  initCompare();
  initCompress();
  initCodeTools();
});

// ── 侧边栏导航切换 ──
function initNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.page;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === `page-${target}`));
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
  el.innerHTML = `<span class="hl-error">⚠ ${esc(msg)}</span>`;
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
      const activeTab = document.querySelector('.page.active');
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

// ── JSON 树：层级展开/收起 ──
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderValueHTML(value) {
  if (value === null) return '<span class="hl-null">null</span>';
  switch (typeof value) {
    case 'string': return `<span class="hl-string">"${esc(value)}"</span>`;
    case 'number': return `<span class="hl-number">${value}</span>`;
    case 'boolean': return `<span class="hl-bool">${value}</span>`;
  }
  return '';
}

function renderJSONTree(data) {
  return renderTreeNode(data, '', 0, true);
}

function renderTreeNode(value, keyPrefix, depth, isLast) {
  const comma = isLast ? '' : ',';
  const isArr = Array.isArray(value);
  const isObj = isObject(value);
  const entries = isArr ? value.map((v, i) => [i, v]) : isObj ? Object.entries(value) : null;

  // 叶子节点或空容器：单行输出，不可折叠
  if (!entries || entries.length === 0) {
    const inline = isArr ? '[]' : isObj ? '{}' : renderValueHTML(value);
    return `<div class="json-line" style="padding-left:${depth * INDENT}px"><span class="json-toggle json-leaf"></span>${keyPrefix}${inline}${comma}</div>`;
  }

  const open = isArr ? '[' : '{';
  const close = isArr ? ']' : '}';
  const count = `${entries.length} ${isArr ? '项' : '个属性'}`;
  const pad = depth * INDENT;

  const children = entries
    .map(([k, v], i) => renderTreeNode(v, isArr ? '' : `<span class="hl-key">"${esc(String(k))}"</span>: `, depth + 1, i === entries.length - 1))
    .join('');

  return `<div class="json-item">`
    + `<div class="json-line" style="padding-left:${pad}px"><span class="json-toggle"></span>${keyPrefix}${open}<span class="json-preview">… <span class="json-count">${count}</span> ${close}</span>${comma}</div>`
    + `<div class="json-body">${children}</div>`
    + `<div class="json-line json-close" style="padding-left:${pad}px">${close}${comma}</div>`
    + `</div>`;
}

const INDENT = 16;

function initTreeToggles() {
  document.querySelectorAll('.output-area').forEach(el => {
    el.addEventListener('click', (e) => {
      const item = e.target.closest('.json-item');
      if (item && e.target.closest('.json-line') === item.querySelector(':scope > .json-line')) {
        item.classList.toggle('collapsed');
      }
    });
  });
}

// ══════════════════════════════
// 1. JSON 格式化（原「解析」已合并：树视图 / 文本视图切换）
// ══════════════════════════════
function initFormat() {
  const input = document.getElementById('format-input');
  const output = document.getElementById('format-output');
  const btn = document.getElementById('format-btn');
  const view = document.getElementById('format-view');

  btn.addEventListener('click', () => {
    const raw = input.value.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const indent = getIndent('format-indent');
      const formatted = JSON.stringify(parsed, null, indent);
      const isTree = view.value === 'tree';
      output.classList.toggle('tree-view', isTree);
      showOutput(output, isTree ? renderJSONTree(parsed) : syntaxHighlight(formatted));
      output.dataset.raw = formatted;
    } catch (e) {
      showError(output, `解析失败: ${e.message}`);
    }
  });
}

// ══════════════════════════════
// 2. 对比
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
// 3. 压缩（可转义）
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
      const display = escapeChk.checked
        ? compressed.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        : syntaxHighlight(compressed);
      showOutput(output, display);
      output.dataset.raw = compressed;
    } catch (e) {
      showError(output, `解析失败: ${e.message}`);
    }
  });
}

// ══════════════════════════════
// 4. 代码美化 / 压缩（CSS / HTML / XML / SQL / JS / TS / Markdown）
// ══════════════════════════════
function initCodeTools() {
  initCodePage('beautify');
  initCodePage('minify');
}

function initCodePage(name) {
  const input = document.getElementById(`${name}-input`);
  const output = document.getElementById(`${name}-output`);
  const btn = document.getElementById(`${name}-btn`);
  const isBeautify = name === 'beautify';

  btn.addEventListener('click', async () => {
    const raw = input.value.trim();
    if (!raw) return;
    const lang = document.getElementById(`${name}-lang`).value;
    try {
      const result = isBeautify
        ? await CodeFormatter.beautify(lang, raw, { unit: getIndent(`${name}-indent`) })
        : await CodeFormatter.minify(lang, raw);
      showOutput(output, CodeHighlighter.highlight(lang, result));
      output.dataset.raw = result;
    } catch (e) {
      showError(output, `处理失败: ${e.message}`);
    }
  });
}

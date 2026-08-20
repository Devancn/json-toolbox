// ──────────────────────────────────────────────
// highlighter.js - 代码语法高亮
//
// 工业级实现：vendor/highlight.min.js（highlight.js 11 UMD，common 打包，
// 已覆盖 css / xml(含 HTML) / sql / javascript / typescript / markdown）。
// 库未加载时回退到内置的轻量正则高亮，保证输出仍可读。
// 两套实现共用 highlight.js 的类名（hljs-*），样式统一在 styles.css 定义。
// ──────────────────────────────────────────────

const CodeHighlighter = {
  // 项目语言 ID → highlight.js 语言 ID
  ALIAS: {
    css: 'css', html: 'xml', xml: 'xml', sql: 'sql',
    js: 'javascript', ts: 'typescript', md: 'markdown'
  },

  highlight(lang, code) {
    const name = this.ALIAS[lang] || lang;
    if (typeof hljs !== 'undefined' && hljs.getLanguage(name)) {
      try {
        return hljs.highlight(code, { language: name, ignoreIllegals: true }).value;
      } catch (e) {
        // 输入异常导致内部报错，落到回退实现
      }
    }
    return fallbackHighlight(lang, code);
  }
};

// ══════════════════════════════
// 内置正则高亮（vendor 库缺失时的回退）
// ══════════════════════════════

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ts 与 js 共用一套规则；sql 关键字复用 formatter.js 的 SQL_KEYWORDS
let FALLBACK_RULES = null;

function buildFallbackRules() {
  const jsKeywords = 'var|let|const|function|return|if|else|for|while|do|switch|case|default'
    + '|break|continue|new|class|extends|super|this|typeof|instanceof|in|of|try|catch|finally'
    + '|throw|async|await|yield|import|export|from|as|static|get|set|delete|void';
  const sqlKeywords = [...SQL_KEYWORDS].join('|');

  return {
    js: [
      { re: /\/\/[^\n]*|\/\*[\s\S]*?\*\//, cls: 'comment' },
      { re: /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/, cls: 'string' },
      { re: /\b(?:true|false|null|undefined|NaN|Infinity)\b/, cls: 'literal' },
      { re: new RegExp(`\\b(?:${jsKeywords})\\b`), cls: 'keyword' },
      { re: /\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/, cls: 'number' }
    ],
    css: [
      { re: /\/\*[\s\S]*?\*\//, cls: 'comment' },
      { re: /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/, cls: 'string' },
      { re: /@[\w-]+/, cls: 'meta' },
      { re: /!important\b/, cls: 'keyword' },
      { re: /#[0-9a-fA-F]{3,8}\b/, cls: 'number' },
      { re: /[-a-zA-Z]+(?=\s*:)/, cls: 'attr' },
      { re: /-?\d*\.?\d+(?:px|em|rem|vh|vw|%|s|ms|deg|fr)?\b/, cls: 'number' }
    ],
    html: [
      { re: /<!--[\s\S]*?-->/, cls: 'comment' },
      { re: /<![^>]*>/, cls: 'meta' },
      { re: /<\/?[a-zA-Z][\w:.-]*/, cls: 'name' },
      { re: /"(?:[^"]*)"|'(?:[^']*)'/, cls: 'string' },
      { re: /\s[a-zA-Z_:][\w:.-]*(?==)/, cls: 'attr' }
    ],
    sql: [
      { re: /--[^\n]*|\/\*[\s\S]*?\*\//, cls: 'comment' },
      { re: /'(?:''|[^'])*'/, cls: 'string' },
      { re: new RegExp(`\\b(?:${sqlKeywords})\\b`), cls: 'keyword' },
      { re: /\b\d+(?:\.\d+)?\b/, cls: 'number' }
    ],
    md: [
      { re: /```[\s\S]*?```/, cls: 'code' },
      { re: /^#{1,6}[^\n]*/, cls: 'section' },
      { re: /`[^`\n]+`/, cls: 'code' },
      { re: /\*\*[^*\n]+\*\*|__[^_\n]+__/, cls: 'strong' },
      { re: /\*[^*\n]+\*|_[^_\n]+_/, cls: 'emphasis' },
      { re: /\[[^\]\n]*\]\([^)\n]*\)/, cls: 'link' }
    ]
  };
}

function fallbackHighlight(lang, code) {
  if (!FALLBACK_RULES) FALLBACK_RULES = buildFallbackRules();
  const rules = FALLBACK_RULES[lang === 'ts' ? 'js' : lang === 'xml' ? 'html' : lang];
  if (!rules) return escHtml(code);

  // 合成单一正则，捕获组编号对应命中规则；sql 关键字大小写不敏感
  const master = new RegExp(rules.map(r => `(${r.re.source})`).join('|'),
    lang === 'sql' ? 'gmi' : 'gm');

  let html = '';
  let last = 0;
  for (const m of code.matchAll(master)) {
    html += escHtml(code.slice(last, m.index));
    const rule = rules[m.slice(1).findIndex(g => g !== undefined)];
    html += `<span class="hljs-${rule.cls}">${escHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return html + escHtml(code.slice(last));
}

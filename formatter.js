// ──────────────────────────────────────────────
// formatter.js - 通用代码格式化器
//
// 工业级实现（vendor/ 目录下的本地库，由 popup.html 引入）：
//   - CSS / HTML / JS / TS / Markdown 美化: Prettier standalone（v2，同步 API）
//   - SQL 美化: sql-formatter
//   - JS 压缩: Terser
//   - CSS 压缩: csso
// 若对应库未加载（如未下载 vendor 文件），自动回退到下方内置的
// 轻量级启发式实现，保证插件始终可用。
// ──────────────────────────────────────────────

const CodeFormatter = {
  async beautify(lang, code, opts) {
    switch (lang) {
      case 'css':
        return prettierFormat(code, 'css', ['postcss'], opts)
          ?? formatCSS(code, opts.unit);
      case 'html':
        return prettierFormat(code, 'html', ['html'], opts)
          ?? formatHTML(code, opts.unit);
      case 'xml':
        return formatHTML(code, opts.unit);
      case 'sql':
        return sqlFormat(code, opts) ?? formatSQL(code, opts.unit);
      case 'js':
        // estree printer 已内置在 parser-babel UMD 中，无需单独插件
        return prettierFormat(code, 'babel', ['babel'], opts)
          ?? formatJS(code, opts.unit);
      case 'ts':
        return prettierFormat(code, 'typescript', ['typescript'], opts)
          ?? formatJS(code, opts.unit);
      case 'md':
        return prettierFormat(code, 'markdown', ['markdown'], opts)
          ?? formatMarkdown(code, opts.unit);
      default:
        throw new Error(`不支持的语言: ${lang}`);
    }
  },

  async minify(lang, code) {
    switch (lang) {
      case 'css':
        return cssoMinify(code) ?? minifyCSS(code);
      case 'html':
      case 'xml':
        return minifyHTML(code);
      case 'sql':
        return minifySQL(code);
      case 'js':
        return (await terserMinify(code)) ?? minifyJS(code);
      case 'ts':
        // Terser 不支持 TS 语法，使用空白折叠（保留类型标注，输出仍为合法 TS）
        return minifyJS(code);
      case 'md':
        return minifyMarkdown(code);
      default:
        throw new Error(`不支持的语言: ${lang}`);
    }
  }
};

// ══════════════════════════════
// 工业级实现（vendor 库）
// ══════════════════════════════

// Prettier：CSS / HTML / JS 美化
// 返回 null 表示库未加载，由调用方回退到启发式实现；
// 语法错误会直接抛出（Prettier 错误信息带代码帧，方便定位）
function prettierFormat(code, parser, pluginNames, opts) {
  if (typeof prettier === 'undefined' || typeof prettierPlugins === 'undefined') return null;
  const plugins = pluginNames.map(n => prettierPlugins[n]);
  if (plugins.some(p => !p)) return null;
  return prettier.format(code, {
    parser,
    plugins,
    tabWidth: opts.unit === '\t' ? 2 : opts.unit,
    useTabs: opts.unit === '\t',
    printWidth: 80
  });
}

// sql-formatter：SQL 美化
function sqlFormat(code, opts) {
  if (typeof sqlFormatter === 'undefined') return null;
  const indent = opts.unit === '\t' ? '\t' : ' '.repeat(opts.unit);
  return sqlFormatter.format(code, { language: 'sql', indent, uppercase: true });
}

// Terser：JS 压缩（不混淆变量名，语义安全）
async function terserMinify(code) {
  if (typeof Terser === 'undefined') return null;
  const result = await Terser.minify(code, {
    compress: true,
    mangle: false,
    format: { comments: false }
  });
  if (result.error) throw result.error;
  return result.code;
}

// csso：CSS 压缩（带结构重构优化）
function cssoMinify(code) {
  if (typeof csso === 'undefined') return null;
  return csso.minify(code).css;
}

// ══════════════════════════════
// 内置启发式实现（vendor 库缺失时的回退）
// ══════════════════════════════

// ── 工具函数 ──
// unit 可能是数字（空格数）或 '\t'，统一转成字符串
function indentStr(depth, unit) {
  const u = typeof unit === 'string' ? unit : ' '.repeat(unit);
  return u.repeat(Math.max(0, depth));
}

// 找到字符串字面量的结束位置（跳过转义）
function findStringEnd(code, start, quote) {
  let i = start + 1;
  while (i < code.length) {
    if (code[i] === '\\') { i += 2; continue; }
    if (code[i] === quote) return i + 1;
    if (quote !== '`' && code[i] === '\n') return i; // 未闭合，保守截断
    i++;
  }
  return code.length;
}

// ── CSS ──
function formatCSS(code, unit) {
  const src = code.replace(/\s+/g, ' ').trim();
  let out = '';
  let depth = 0;
  let i = 0;
  let inStr = false, quote = '';

  while (i < src.length) {
    const ch = src[i];

    if (inStr) {
      out += ch;
      if (ch === '\\') { out += src[i + 1] ?? ''; i += 2; continue; }
      if (ch === quote) inStr = false;
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") { inStr = true; quote = ch; out += ch; i++; continue; }

    if (src.startsWith('/*', i)) {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? src.length : end + 2;
      out += src.slice(i, stop);
      i = stop;
      continue;
    }

    if (ch === '{') {
      depth++;
      out = out.replace(/[ \t]+$/, '') + ' {\n' + indentStr(depth, unit);
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
      out = out.replace(/[ \t]+$/, '') + '\n' + indentStr(depth, unit) + '}';
      if (src[i + 1] && src[i + 1] !== '}') out += '\n' + indentStr(depth, unit);
    } else if (ch === ';') {
      out = out.replace(/[ \t]+$/, '') + ';\n' + indentStr(depth, unit);
    } else if (ch === ',') {
      out = out.replace(/[ \t]+$/, '') + ',\n' + indentStr(depth, unit);
    } else {
      out += ch;
    }
    i++;
  }

  return out.replace(/\n[ \t]*\n+/g, '\n').replace(/[ \t]+$/gm, '').trim() + '\n';
}

function minifyCSS(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~+])\s*/g, '$1')
    .trim();
}

// ── HTML / XML ──
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr']);

function formatHTML(code, unit) {
  // 去掉相邻标签之间的空白，保留文本节点内部空格
  const tokens = code.replace(/>\s+</g, '><').trim().match(/<[^>]+>|[^<]+/g) || [];
  const lines = [];
  let depth = 0;

  for (const tok of tokens) {
    if (!tok.trim()) continue;

    if (!tok.startsWith('<')) {
      const text = tok.replace(/\s+/g, ' ').trim();
      if (text) lines.push(indentStr(depth, unit) + text);
      continue;
    }

    // 注释 / DOCTYPE / XML 声明：独立一行，不影响层级
    if (tok.startsWith('<!') || tok.startsWith('<?')) {
      lines.push(indentStr(depth, unit) + tok);
      continue;
    }

    if (tok.startsWith('</')) {
      depth = Math.max(0, depth - 1);
      lines.push(indentStr(depth, unit) + tok);
      continue;
    }

    lines.push(indentStr(depth, unit) + tok);
    if (!/\/>$/.test(tok)) {
      const m = tok.match(/^<([a-zA-Z0-9:-]+)/);
      const tag = m ? m[1].toLowerCase() : '';
      if (!VOID_TAGS.has(tag)) depth++;
    }
  }

  return lines.join('\n') + '\n';
}

function minifyHTML(code) {
  return code
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
}

// ── SQL ──
const SQL_KEYWORDS = new Set(('SELECT,FROM,WHERE,GROUP,BY,HAVING,ORDER,LIMIT,OFFSET,' +
  'UNION,ALL,INSERT,INTO,VALUES,UPDATE,SET,DELETE,CREATE,TABLE,ALTER,DROP,' +
  'JOIN,INNER,LEFT,RIGHT,FULL,CROSS,OUTER,ON,AS,AND,OR,NOT,NULL,IN,IS,LIKE,BETWEEN,' +
  'DISTINCT,COUNT,SUM,AVG,MIN,MAX,CASE,WHEN,THEN,ELSE,END,EXISTS,' +
  'PRIMARY,KEY,FOREIGN,REFERENCES,DEFAULT,INDEX,VIEW').split(','));

// 触发换行的子句关键字
const SQL_NEWLINE = new Set(('SELECT,FROM,WHERE,GROUP,ORDER,HAVING,LIMIT,OFFSET,' +
  'UNION,INSERT,VALUES,UPDATE,DELETE,SET,CREATE,ALTER,DROP,JOIN,AND,OR,ON').split(','));

// JOIN 前缀：出现在这些词后面的 JOIN 不换行（保持 LEFT JOIN 同行）
const SQL_JOIN_PREFIX = new Set(['LEFT', 'RIGHT', 'INNER', 'OUTER', 'CROSS', 'FULL']);

function tokenizeSQL(code) {
  const src = code.replace(/\s+/g, ' ').trim();
  const tokens = [];
  let buf = '';

  const flush = () => { if (buf) { tokens.push({ type: 'word', value: buf }); buf = ''; } };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "'") {
      const end = src.indexOf("'", i + 1);
      const stop = end === -1 ? src.length : end + 1;
      flush();
      tokens.push({ type: 'string', value: src.slice(i, stop) });
      i = stop - 1;
      continue;
    }
    if (ch === ' ') { flush(); continue; }
    if ('(),;'.includes(ch)) { flush(); tokens.push({ type: 'punct', value: ch }); continue; }
    buf += ch;
  }
  flush();
  return tokens;
}

function formatSQL(code, unit) {
  const tokens = tokenizeSQL(code);
  const lines = [];
  let line = '';
  let depth = 0;
  let prevUpper = '';

  const breakLine = () => {
    if (line.trim()) lines.push(line.replace(/\s+$/, ''));
    line = indentStr(depth, unit);
  };

  for (const tok of tokens) {
    if (tok.type === 'string') {
      line += tok.value + ' ';
      prevUpper = '';
      continue;
    }
    if (tok.type === 'word') {
      const upper = tok.value.toUpperCase();
      const isKw = SQL_KEYWORDS.has(upper);
      const isNewlineKw = isKw && SQL_NEWLINE.has(upper)
        && !(upper === 'JOIN' && SQL_JOIN_PREFIX.has(prevUpper));
      if (isNewlineKw) breakLine();
      line += (isKw ? upper : tok.value) + ' ';
      prevUpper = upper;
      continue;
    }

    const p = tok.value;
    if (p === '(') {
      depth++;
      line = line.replace(/\s+$/, '') + '(';
      prevUpper = '';
    } else if (p === ')') {
      depth = Math.max(0, depth - 1);
      line = line.replace(/\s+$/, '') + ') ';
      prevUpper = '';
    } else if (p === ',') {
      lines.push(line.replace(/\s+$/, '') + ',');
      line = indentStr(depth, unit);
      prevUpper = '';
    } else if (p === ';') {
      lines.push(line.replace(/\s+$/, '') + ';');
      line = '';
      depth = 0;
      prevUpper = '';
    }
  }
  if (line.trim()) lines.push(line.replace(/\s+$/, ''));

  return lines.join('\n').replace(/\n\s*\n/g, '\n').trim() + '\n';
}

function minifySQL(code) {
  return code.replace(/\s+/g, ' ').trim();
}

// ── Markdown ──
// 轻量整理：去行尾空白、折叠连续空行（Prettier 未加载时的回退）
function formatMarkdown(code, unit) {
  return code
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n';
}

function minifyMarkdown(code) {
  return formatMarkdown(code);
}

// ── JavaScript ──
function formatJS(code, unit) {
  let out = '';
  let depth = 0;
  let parenDepth = 0; // 用于判断 ';' 是否在 for 头部等括号内
  let i = 0;

  const skipWS = () => { while (i < code.length && /\s/.test(code[i])) i++; };

  while (i < code.length) {
    const ch = code[i];
    const two = code.slice(i, i + 2);

    // 字符串 / 模板字符串原样保留
    if (ch === '"' || ch === "'" || ch === '`') {
      const end = findStringEnd(code, i, ch);
      out += code.slice(i, end);
      i = end;
      continue;
    }

    // 注释原样保留
    if (two === '//') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = code.length;
      out += code.slice(i, end).replace(/\s+$/, '');
      i = end;
      continue;
    }
    if (two === '/*') {
      let end = code.indexOf('*/', i + 2);
      if (end === -1) end = code.length; else end += 2;
      out += code.slice(i, end);
      i = end;
      continue;
    }

    if (ch === '{') {
      depth++;
      out = out.replace(/[ \t]+$/, '') + ' {\n' + indentStr(depth, unit);
      i++;
      skipWS();
      continue;
    }

    if (ch === '}') {
      depth = Math.max(0, depth - 1);
      out = out.replace(/[ \t]+$/, '') + '\n' + indentStr(depth, unit) + '}';
      i++;
      const rest = code.slice(i).replace(/^[ \t\r\n]+/, '');
      if (/^(else|catch|finally)\b/.test(rest)) {
        out += ' '; // "} else {" / "} catch {" 保持同行
      } else if (rest !== '' && !/^[)\]},;.:?]/.test(rest)) {
        out += '\n' + indentStr(depth, unit);
        skipWS();
      } else if (rest !== '') {
        skipWS();
      }
      continue;
    }

    if (ch === '(') { parenDepth++; depth++; out += ch; i++; continue; }
    if (ch === '[') { depth++; out += ch; i++; continue; }
    if (ch === ')' || ch === ']') {
      if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
      depth = Math.max(0, depth - 1);
      out = out.replace(/[ \t]+$/, '') + ch;
      i++;
      continue;
    }

    if (ch === ';') {
      out = out.replace(/[ \t]+$/, '') + ';';
      i++;
      if (parenDepth === 0) {
        out += '\n' + indentStr(depth, unit);
        skipWS();
      }
      continue;
    }

    if (ch === '\n') {
      out = out.replace(/[ \t]+$/, '') + '\n' + indentStr(depth, unit);
      i++;
      while (i < code.length && /[ \t]/.test(code[i])) i++;
      continue;
    }

    out += ch;
    i++;
  }

  return out
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n') // 连续空行折叠为一个
    .replace(/[ \t]+$/gm, '')
    .trim() + '\n';
}

function minifyJS(code) {
  let out = '';
  let i = 0;

  while (i < code.length) {
    const ch = code[i];
    const two = code.slice(i, i + 2);

    // 字符串原样保留
    if (ch === '"' || ch === "'" || ch === '`') {
      const end = findStringEnd(code, i, ch);
      out += code.slice(i, end);
      i = end;
      continue;
    }

    // 去掉注释
    if (two === '//') {
      let end = code.indexOf('\n', i);
      i = end === -1 ? code.length : end;
      continue;
    }
    if (two === '/*') {
      let end = code.indexOf('*/', i + 2);
      i = end === -1 ? code.length : end + 2;
      continue;
    }

    // 空白折叠：仅在相邻字符都是标识符字符时补一个空格
    if (/\s/.test(ch)) {
      const nextMatch = code.slice(i).match(/\S/);
      const nextCh = nextMatch ? nextMatch[0] : '';
      const lastCh = out.slice(-1);
      if (lastCh && /[\w$]/.test(lastCh) && nextCh && /[\w$]/.test(nextCh)) out += ' ';
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  return out.trim();
}

# Code Toolbox - Chrome 扩展

一个轻量的 Chrome 浏览器扩展，开发者的小工具箱：JSON 格式化、对比、压缩，以及 CSS / HTML / XML / SQL / JavaScript / TypeScript / Markdown 的代码美化与压缩。

点击工具栏图标后会以独立窗口（1000×720）打开，方便长时间使用。

## 功能

### JSON 工具

| 功能       | 说明                                                                                    |
| ---------- | --------------------------------------------------------------------------------------- |
| **格式化** | 将压缩的 JSON 美化为易读格式，支持 2 空格 / 4 空格 / Tab 缩进，带语法高亮，可在**树视图**（层级可折叠）与**文本视图**间切换 |
| **对比**   | 逐键递归对比两段 JSON，高亮新增 / 删除 / 修改的字段及路径，支持一键交换左右输入        |
| **压缩**   | 将 JSON 压缩为单行，可选转义引号（结果可直接嵌入代码字符串）                            |

### 代码工具

支持 CSS、HTML、XML、SQL、JavaScript、TypeScript、Markdown 七种语言：

| 功能     | 说明                                                                 |
| -------- | -------------------------------------------------------------------- |
| **美化** | 将杂乱的代码格式化为易读结构，支持 2 空格 / 4 空格 / Tab 缩进，带语法高亮 |
| **压缩** | 移除多余空白与换行，将代码压缩为紧凑形式（JavaScript 压缩会安全地处理注释与分隔符） |

## 使用特性

- **侧边栏导航** - 功能按「JSON」「代码」分组，切换即用
- **独立窗口** - 点击扩展图标以独立窗口打开，不会因点击页面其他区域而关闭
- **暗色主题** - 采用 Catppuccin Mocha 风格配色，长时间使用不伤眼
- **语法高亮** - JSON 输出按键名、字符串、数字、布尔值、null 着色；代码输出由本地 highlight.js 按语言着色
- **树视图折叠** - JSON 树视图的层级节点可点击展开 / 收起，并显示子项数量预览
- **拖拽分隔条** - 左右面板之间可拖拽调整宽度
- **快捷键** - 在输出区按 `Cmd/Ctrl+A` 全选输出内容，`Cmd/Ctrl+C` 复制全部结果
- **浮动复制按钮** - 鼠标悬停在输出区即可看到复制按钮，点击一键复制

## 安装方式

1. 打开 Chrome，进入 `chrome://extensions/`
2. 右上角开启 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择本项目文件夹
5. 工具栏中出现 Code Toolbox 图标，点击即可使用

## 项目结构

```
project/
├── manifest.json    # Chrome 扩展清单（Manifest V3）
├── background.js    # Service Worker - 点击图标时打开独立窗口
├── popup.html       # 主页面结构（侧边栏 + 各功能页）
├── popup.js         # 页面交互逻辑（导航、JSON 工具、快捷键、复制等）
├── formatter.js     # 代码美化 / 压缩实现（vendor 库优先，内置实现回退）
├── highlighter.js   # 代码语法高亮（highlight.js 优先，内置正则高亮回退）
├── styles.css       # 样式（Catppuccin Mocha 暗色主题）
├── icons/           # 扩展图标
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── vendor/          # 本地依赖库（均已提交到仓库）
│   ├── prettier.min.js / parser-*.js   # Prettier 及其语法插件（CSS / HTML / JS / TS / Markdown 美化）
│   ├── sql-formatter.min.js            # SQL 美化
│   ├── terser.min.js                   # JavaScript 压缩
│   ├── csso.js                         # CSS 压缩
│   └── highlight.min.js                # 语法高亮
└── README.md
```

## 技术说明

- **Manifest V3** - 兼容最新 Chrome 扩展规范
- **纯前端实现** - 无任何网络请求，所有数据在本地处理
- **本地依赖** - 代码美化、压缩与语法高亮使用 `vendor/` 目录下的本地库（Prettier、sql-formatter、Terser、csso、highlight.js），符合 MV3 CSP；对应库未加载时自动回退到内置的轻量实现，插件始终可用
- **Service Worker** - 通过 `background.js` 管理独立窗口的生命周期，避免重复打开

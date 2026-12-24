# Webxtract Copy

**一键把当前网页复制成 Markdown / JSON / Text。本地抽取，不调大模型，不联网。**

**Copy any web page as Markdown, JSON or plain text in one click — local extraction, no LLM, no network.**

![Webxtract Copy 弹窗预览](docs/popup-preview.png)

## 为什么做这个

做 RAG 和数据入库的人都绕不开一步：把网页洗成干净文本。常见做法要么调 LLM（贵、慢、结果飘），
要么用 Readability 这类规则抽取（正文还行，作者和日期经常丢）。

[webxtract](https://github.com/taehnkim/webxtract) 是个新思路：一个不到 100 KB（gzip）的
梯度提升决策树小模型，流式解析原始 HTML，几毫秒抽出标题、作者、日期、正文，
**还给每个字段附上置信度**。置信度这个设计很对生产胃口——
便宜的确定性抽取做第一道清洗，低置信度的页面再交给 LLM 兜底，成本和可靠性都好控制。

但它太新了（2026-12-21 才开源），基准也主要是作者自测。
所以我做了这个插件：**在真实页面上随手验证它的可靠性**，测够了再决定要不要进生产流水线。
仓库里附了一份[验证清单](VALIDATION.md)，欢迎一起测、一起报翻车案例。

## 功能

- 打开任意网页，点插件图标（或按 `Alt+Shift+X`），自动抽取并显示：
  标题、作者、日期、是否文章页、正文/标题置信度、词数、抽取耗时
- 三个按钮一键复制，预览框里看到的就是复制出去的内容：
  - **Markdown**：默认带 YAML frontmatter（title / author / date / source），可关
  - **JSON**：完整结果——text + markdown + html 三种格式、全部元数据和置信度，外加 `sourceUrl`
  - **Text**：纯正文；非文章页正文为空时自动用 Markdown 兜底并注明
- 抽的是当前渲染后的 DOM，SPA 页面正文渲染出来就能抽
- 非文章页会明确提示「模型判断这不是文章页」，不装懂

## 隐私

- 只申请 `activeTab` + `scripting` 两个权限，仅在你点击时读取当前标签页的 HTML
- 无 host 权限、无后台脚本、无任何网络请求；页面内容只进你的剪贴板
- 打包的 `vendor/webxtract.js` 已检查：无 `fetch` / `XMLHttpRequest` / `WebSocket` / `eval`

## 安装

目前通过开发者模式加载（还没上架 Chrome Web Store）：

1. 下载本仓库（Code → Download ZIP，或 `git clone`）并解压
2. Chrome 打开 `chrome://extensions`，右上角打开「开发者模式」
3. 点「加载已解压的扩展程序」，选择本仓库文件夹
4. 把插件固定到工具栏，或直接用快捷键 `Alt+Shift+X`

更新：拉取新代码后，在 `chrome://extensions` 点插件卡片上的刷新按钮。

## 已知限制

- 浏览器内置页（`chrome://`）、扩展商店、PDF、本地文件不能抽取，弹窗会直接报错
- 只抽主 frame，iframe 里的内容不包含
- 页面 HTML 超过 10 MiB（webxtract 上限）会报错
- 需要登录或滚动懒加载的内容，先让它在页面上显示出来再点插件
- Markdown/HTML 是 webxtract 的实验性 rich extraction，复制去渲染前仍应做 sanitize
- 中文页面效果还在验证中：初步测试标题、日期、正文可用，作者容易漏抽（会老实返回空，不编造）

## 它是怎么工作的

```
当前标签页 DOM ──outerHTML──▶ webxtract（本地小模型）──▶ 标题/作者/日期/正文 + 置信度
                                                              │
                                          Markdown / JSON / Text 一键复制
```

插件本体只有 `manifest.json` + `popup.html/css/js`（Manifest V3，无构建步骤），
抽取能力全部来自打包在 `vendor/` 里的 webxtract v0.0.6 浏览器版 bundle，原样未改动。

升级 webxtract：`npm pack webxtract@<版本>`，用包内 `dist/browser.js` 替换
`vendor/webxtract.js` 并同步许可文件。注意它还在 0.0.x，API 可能有破坏性变更
（如 0.0.4→0.0.5 移除了 `mode` 参数），升级前先看上游 changelog。

## 一起验证

测到翻车页面（抽错、漏段、混入广告、高置信度却抽错）欢迎开 Issue，
附上 URL 和复制出来的 JSON（注意脱敏）。验证方法和记录模板见 [VALIDATION.md](VALIDATION.md)。

## 致谢与许可

- 抽取模型：[taehnkim/webxtract](https://github.com/taehnkim/webxtract)（MIT），
  许可文件见 `vendor/webxtract-LICENSE.txt` 与 `vendor/THIRD_PARTY_LICENSES.txt`
- 本插件代码以 [MIT](LICENSE) 开源

---

## English summary

Webxtract Copy is a Chrome (Manifest V3) extension that extracts the current page
locally with [webxtract](https://github.com/taehnkim/webxtract) — a sub-100 KB
gradient-boosted-tree model, no LLM and no network — and copies it as
**Markdown** (optional YAML frontmatter), **JSON** (full result with metadata and
per-field confidence scores) or **plain text** in one click. The popup shows
whether the page looks like an article, plus title/body confidence, word count
and extraction time, so you can judge extraction quality at a glance.
Permissions are limited to `activeTab` + `scripting`; page content never leaves
your browser. Install via `chrome://extensions` → Developer mode → Load unpacked.

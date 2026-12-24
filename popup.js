import { extract, modelVersion } from './vendor/webxtract.js';

const MAX_HTML_BYTES = 10 * 1024 * 1024; // webxtract input limit

const els = {
  model: document.getElementById('model'),
  meta: document.getElementById('meta'),
  title: document.getElementById('title'),
  byline: document.getElementById('byline'),
  badges: document.getElementById('badges'),
  status: document.getElementById('status'),
  preview: document.getElementById('preview'),
  frontmatter: document.getElementById('frontmatter'),
  reextract: document.getElementById('reextract'),
  buttons: {
    markdown: document.getElementById('copy-markdown'),
    json: document.getElementById('copy-json'),
    text: document.getElementById('copy-text'),
  },
  counts: {
    markdown: document.getElementById('count-markdown'),
    json: document.getElementById('count-json'),
    text: document.getElementById('count-text'),
  },
};

let result = null;
let sourceUrl = '';
let outputs = { markdown: '', json: '', text: '' };
let previewFormat = 'markdown';

els.model.textContent = modelVersion ? `model ${modelVersion}` : '';

function setStatus(message, kind = '') {
  els.status.textContent = message;
  els.status.className = `status ${kind}`.trim();
}

function pct(value) {
  return typeof value === 'number' ? `${Math.round(value * 100)}%` : '—';
}

function yamlString(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function buildOutputs() {
  const markdownBody = result.markdown || '';
  let markdown = markdownBody;
  if (els.frontmatter.checked) {
    const lines = ['---'];
    if (result.title) lines.push(`title: ${yamlString(result.title)}`);
    if (result.authors?.length) lines.push(`author: ${yamlString(result.authors.join(', '))}`);
    if (result.publishedAt) lines.push(`date: ${result.publishedAt}`);
    if (sourceUrl) lines.push(`source: ${yamlString(sourceUrl)}`);
    lines.push('---', '');
    markdown = lines.join('\n') + markdownBody;
  }
  outputs = {
    markdown,
    json: JSON.stringify({ ...result, sourceUrl }, null, 2),
    // bodyText can be null on non-article pages; fall back so copy never silently empties.
    text: result.bodyText ?? markdownBody,
  };
  for (const format of Object.keys(outputs)) {
    els.counts[format].textContent = `${outputs[format].length.toLocaleString()} 字符`;
    els.buttons[format].disabled = outputs[format].length === 0;
  }
  els.preview.value = outputs[previewFormat];
}

function renderMeta(tabTitle) {
  els.title.textContent = result.title || tabTitle || '(无标题)';
  const byline = [
    result.authors?.join(', '),
    result.publishedAt,
    result.site || result.domain,
  ].filter(Boolean).join(' · ');
  els.byline.textContent = byline;

  const badges = [
    {
      text: result.isArticle ? '文章页' : '非文章页',
      kind: result.isArticle ? 'good' : 'warn',
    },
    { text: `正文置信度 ${pct(result.bodyConfidence)}` },
    { text: `标题置信度 ${pct(result.titleConfidence)}` },
  ];
  if (typeof result.wordCount === 'number') badges.push({ text: `${result.wordCount.toLocaleString()} 词` });
  if (typeof result.parseTime === 'number') badges.push({ text: `${result.parseTime.toFixed(1)} ms` });
  if (result.extractorType) badges.push({ text: result.extractorType });

  els.badges.replaceChildren(...badges.map(({ text, kind }) => {
    const span = document.createElement('span');
    span.className = `badge ${kind || ''}`.trim();
    span.textContent = text;
    return span;
  }));
  els.meta.hidden = false;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    els.preview.value = text;
    els.preview.focus();
    els.preview.select();
    document.execCommand('copy');
  }
}

async function copy(format) {
  previewFormat = format;
  els.preview.value = outputs[format];
  await copyText(outputs[format]);
  const label = { markdown: 'Markdown', json: 'JSON', text: 'Text' }[format];
  const fallbackNote = format === 'text' && result.bodyText == null
    ? '（正文为空，已用 Markdown 兜底）'
    : '';
  setStatus(`已复制 ${label}，${outputs[format].length.toLocaleString()} 字符${fallbackNote}`, 'ok');
}

async function run() {
  result = null;
  els.meta.hidden = true;
  els.preview.value = '';
  for (const button of Object.values(els.buttons)) button.disabled = true;
  setStatus('正在抽取当前页面…');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('找不到当前标签页。');
    if (!/^https?:/i.test(tab.url || '')) {
      throw new Error('这个页面不能抽取（浏览器内置页 / 本地文件 / PDF 等受限页面）。请在普通网页上使用。');
    }

    const [{ result: page }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        html: document.documentElement.outerHTML,
        url: location.href,
        title: document.title,
      }),
    });

    const bytes = new Blob([page.html]).size;
    if (bytes > MAX_HTML_BYTES) {
      throw new Error(`页面 HTML 有 ${(bytes / 1024 / 1024).toFixed(1)} MiB，超过 webxtract 的 10 MiB 上限。`);
    }

    sourceUrl = page.url;
    result = await extract(page.html, {
      url: page.url,
      formats: ['text', 'markdown', 'html'],
    });

    renderMeta(page.title);
    buildOutputs();
    setStatus(result.isArticle
      ? '抽取完成，点按钮即可复制。'
      : '抽取完成，但模型判断这不是文章页，结果请人工核对。');
  } catch (error) {
    const message = error?.code
      ? `抽取失败（${error.code}）：${error.message}`
      : `抽取失败：${error?.message || error}`;
    setStatus(message, 'error');
  }
}

for (const format of Object.keys(els.buttons)) {
  els.buttons[format].addEventListener('click', () => copy(format));
}
els.frontmatter.addEventListener('change', () => {
  if (result) buildOutputs();
});
els.reextract.addEventListener('click', run);

run();

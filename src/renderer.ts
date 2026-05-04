/**
 * MDUI Renderer — converts AST nodes to HTML, applying theme tokens.
 * No CSS is authored by the user. All styling comes from the theme config.
 */

import { marked } from 'marked';
import type {
  MduiNode,
  ComponentNode,
  ThemeConfig,
  ResolvedData,
} from './types.js';
import { bindData, evaluateCondition, resolvePath } from './template.js';
import { generateThemeCSS } from './config.js';

/**
 * Render a full page to HTML.
 */
export function renderPage(
  nodes: MduiNode[],
  data: ResolvedData,
  theme: ThemeConfig,
  title: string,
  options?: { hotReload?: boolean }
): string {
  const bodyHtml = renderNodes(nodes, data, theme);
  const themeCSS = generateThemeCSS(theme);
  const hotReloadScript = options?.hotReload ? HOT_RELOAD_SCRIPT : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    ${themeCSS}
    ${BASE_STYLES}
  </style>
</head>
<body>
  <div class="mdui-page">
    ${bodyHtml}
  </div>
  <script>${CLIENT_SCRIPT}</script>
  ${hotReloadScript}
</body>
</html>`;
}

/**
 * Render an array of AST nodes to HTML.
 */
export function renderNodes(
  nodes: MduiNode[],
  data: ResolvedData,
  theme: ThemeConfig
): string {
  return nodes.map((node) => renderNode(node, data, theme)).join('\n');
}

/**
 * Render a single AST node.
 */
function renderNode(
  node: MduiNode,
  data: ResolvedData,
  theme: ThemeConfig
): string {
  switch (node.type) {
    case 'markdown':
      return renderMarkdown(node.content, data);
    case 'component':
      return renderComponent(node, data, theme);
    case 'conditional':
      return renderConditional(node, data, theme);
    case 'loop':
      return renderLoop(node, data, theme);
    case 'include':
      return `<!-- include: ${node.component} -->`;
    default:
      return '';
  }
}

/**
 * Render markdown content with data binding.
 */
function renderMarkdown(content: string, data: ResolvedData): string {
  const bound = bindData(content, data);
  return marked.parse(bound) as string;
}

/**
 * Render a conditional block.
 */
function renderConditional(
  node: { condition: string; trueBranch: MduiNode[]; falseBranch: MduiNode[] },
  data: ResolvedData,
  theme: ThemeConfig
): string {
  const result = evaluateCondition(node.condition, data);
  const branch = result ? node.trueBranch : node.falseBranch;
  return renderNodes(branch, data, theme);
}

/**
 * Render a loop block.
 */
function renderLoop(
  node: { variable: string; collection: string; body: MduiNode[] },
  data: ResolvedData,
  theme: ThemeConfig
): string {
  const items = resolvePath(data, node.collection);
  if (!Array.isArray(items)) return '';

  return items
    .map((item) => {
      const loopData = { ...data, [node.variable]: item };
      return renderNodes(node.body, loopData, theme);
    })
    .join('\n');
}

/**
 * Render a component node.
 */
function renderComponent(
  node: ComponentNode,
  data: ResolvedData,
  theme: ThemeConfig
): string {
  // Handle repeat
  if (node.repeat) {
    const items = resolvePath(data, node.repeat.collection);
    if (!Array.isArray(items)) return '';
    return items
      .map((item) => {
        const itemData = { ...data, item };
        return renderSingleComponent(node, itemData, theme);
      })
      .join('\n');
  }

  // Handle data source for tables
  if (node.props._dataSource) {
    const items = resolvePath(data, node.props._dataSource);
    const augmented = { ...data, _tableData: items };
    return renderSingleComponent(node, augmented, theme);
  }

  return renderSingleComponent(node, data, theme);
}

/**
 * Render a single instance of a component (after repeat expansion).
 */
function renderSingleComponent(
  node: ComponentNode,
  data: ResolvedData,
  theme: ThemeConfig
): string {
  const props = bindComponentProps(node.props, data);

  switch (node.tag) {
    case 'button':
      return renderButton(props);
    case 'card':
      return renderCard(props);
    case 'form':
      return renderForm(props);
    case 'table':
      return renderTable(props, data);
    case 'alert':
      return renderAlert(props);
    case 'modal':
      return renderModal(props);
    case 'tabs':
      return renderTabs(props);
    case 'nav':
      return renderNav(props);
    case 'image':
      return renderImage(props);
    case 'badge':
      return renderBadge(props);
    case 'list':
      return renderList(props);
    case 'hero':
      return renderHero(props);
    case 'divider':
      return renderDivider(props);
    case 'code':
      return renderCodeBlock(props);
    default:
      return `<div class="mdui-${node.tag}">${JSON.stringify(props)}</div>`;
  }
}

/**
 * Bind {{ }} expressions in component props.
 */
function bindComponentProps(
  props: Record<string, any>,
  data: ResolvedData
): Record<string, any> {
  const bound: Record<string, any> = {};
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('_')) continue;
    if (typeof value === 'string') {
      bound[key] = bindData(value, data);
    } else if (Array.isArray(value)) {
      bound[key] = value.map((item) => {
        if (typeof item === 'object' && item !== null) {
          return bindComponentProps(item, data);
        }
        if (typeof item === 'string') {
          return bindData(item, data);
        }
        return item;
      });
    } else if (typeof value === 'object' && value !== null) {
      bound[key] = bindComponentProps(value, data);
    } else {
      bound[key] = value;
    }
  }
  return bound;
}

// ── Component Renderers ──────────────────────────────────────────────

function renderButton(props: Record<string, any>): string {
  const variant = props.variant || 'primary';
  const href = props.href;
  const label = props.label || 'Button';
  const action = props.action;
  const onSuccess = props.on_success || '';
  const onError = props.on_error || '';
  const confirmMsg = props.confirm || '';

  const cls = `mdui-btn mdui-btn--${variant}`;

  if (href) {
    return `<a href="${escapeHtml(href)}" class="${cls}">${escapeHtml(label)}</a>`;
  }

  let dataAttrs = '';
  if (action) {
    dataAttrs += ` data-action="${escapeHtml(action)}"`;
  }
  if (confirmMsg) {
    dataAttrs += ` data-confirm="${escapeHtml(confirmMsg)}"`;
  }
  if (onSuccess) {
    dataAttrs += ` data-on-success="${escapeHtml(onSuccess)}"`;
  }
  if (onError) {
    dataAttrs += ` data-on-error="${escapeHtml(onError)}"`;
  }

  return `<button class="${cls}"${dataAttrs}>${escapeHtml(label)}</button>`;
}

function renderCard(props: Record<string, any>): string {
  const title = props.title || '';
  const description = props.description || '';
  const image = props.image || '';
  const link = props.link || '';
  const badge = props.badge || '';
  const action = props.action;

  let html = '<div class="mdui-card">';
  if (image) {
    html += `<img class="mdui-card__image" src="${escapeHtml(image)}" alt="${escapeHtml(title)}" />`;
  }
  html += '<div class="mdui-card__body">';
  if (badge) {
    html += `<span class="mdui-badge">${escapeHtml(badge)}</span>`;
  }
  if (title) {
    html += `<h3 class="mdui-card__title">${escapeHtml(title)}</h3>`;
  }
  if (description) {
    html += `<p class="mdui-card__desc">${escapeHtml(description)}</p>`;
  }
  if (link) {
    html += `<a href="${escapeHtml(link)}" class="mdui-btn mdui-btn--primary">View</a>`;
  }
  if (action && typeof action === 'object') {
    html += `<a href="${escapeHtml(action.href || '#')}" class="mdui-btn mdui-btn--primary">${escapeHtml(action.label || 'View')}</a>`;
  }
  html += '</div></div>';
  return html;
}

function renderForm(props: Record<string, any>): string {
  const action = props.action || '';
  const fields = props.fields || [];
  const submitLabel = props.submit || 'Submit';
  const onSuccess = props.on_success || '';
  const onError = props.on_error || '';

  let method = 'POST';
  let formAction = action;

  // Parse "POST /api/something" format
  const methodMatch = action.match(/^(GET|POST|PUT|PATCH|DELETE)\s+(.+)$/);
  if (methodMatch) {
    method = methodMatch[1];
    formAction = methodMatch[2];
  }

  const isMcp = action.startsWith('mcp://');

  let html = `<form class="mdui-form" data-action="${escapeHtml(isMcp ? action : formAction)}" data-method="${method}" data-submit-label="${escapeHtml(submitLabel)}"`;
  if (isMcp) {
    html += ` data-mcp="true"`;
  }
  if (onSuccess) {
    html += ` data-on-success="${escapeHtml(onSuccess)}"`;
  }
  if (onError) {
    html += ` data-on-error="${escapeHtml(onError)}"`;
  }
  html += '>';

  for (const field of fields) {
    html += '<div class="mdui-form__field">';
    if (field.label) {
      html += `<label class="mdui-form__label" for="${escapeHtml(field.name)}">${escapeHtml(field.label)}</label>`;
    }
    if (field.type === 'textarea') {
      html += `<textarea class="mdui-form__input" name="${escapeHtml(field.name)}" id="${escapeHtml(field.name)}"`;
      if (field.placeholder) html += ` placeholder="${escapeHtml(field.placeholder)}"`;
      if (field.required) html += ' required';
      html += '></textarea>';
    } else if (field.type === 'select' && field.options) {
      html += `<select class="mdui-form__input" name="${escapeHtml(field.name)}" id="${escapeHtml(field.name)}"`;
      if (field.required) html += ' required';
      html += '>';
      for (const opt of field.options) {
        const optVal = typeof opt === 'object' ? opt.value : opt;
        const optLabel = typeof opt === 'object' ? opt.label : opt;
        html += `<option value="${escapeHtml(optVal)}">${escapeHtml(optLabel)}</option>`;
      }
      html += '</select>';
    } else {
      html += `<input class="mdui-form__input" type="${escapeHtml(field.type || 'text')}" name="${escapeHtml(field.name)}" id="${escapeHtml(field.name)}"`;
      if (field.placeholder) html += ` placeholder="${escapeHtml(field.placeholder)}"`;
      if (field.required) html += ' required';
      html += ' />';
    }
    html += '</div>';
  }

  html += `<button type="submit" class="mdui-btn mdui-btn--primary">${escapeHtml(submitLabel)}</button>`;
  html += '</form>';


  return html;
}

function renderTable(
  props: Record<string, any>,
  data: ResolvedData
): string {
  const columns = props.columns || [];
  const items = data._tableData || [];

  let html = '<div class="mdui-table-wrapper"><table class="mdui-table">';

  // Header
  html += '<thead><tr>';
  for (const col of columns) {
    html += `<th>${escapeHtml(col.label || col.field)}</th>`;
  }
  html += '</tr></thead>';

  // Body
  html += '<tbody>';
  if (Array.isArray(items)) {
    for (const row of items) {
      html += '<tr>';
      for (const col of columns) {
        const val = row[col.field];
        html += `<td>${escapeHtml(String(val ?? ''))}</td>`;
      }
      html += '</tr>';
    }
  }
  html += '</tbody></table></div>';

  return html;
}

function renderAlert(props: Record<string, any>): string {
  const variant = props.variant || 'info';
  const message = props.message || props.content || '';
  const title = props.title || '';

  let html = `<div class="mdui-alert mdui-alert--${variant}">`;
  if (title) {
    html += `<strong>${escapeHtml(title)}</strong> `;
  }
  html += escapeHtml(message);
  html += '</div>';
  return html;
}

function renderModal(props: Record<string, any>): string {
  const id = props.id || 'modal';
  const title = props.title || '';
  const content = props.content || '';

  return `<div class="mdui-modal" id="${escapeHtml(id)}" style="display:none;">
  <div class="mdui-modal__backdrop"></div>
  <div class="mdui-modal__dialog">
    <div class="mdui-modal__header">
      <h3>${escapeHtml(title)}</h3>
      <button class="mdui-modal__close" data-close-modal="${escapeHtml(id)}">&times;</button>
    </div>
    <div class="mdui-modal__body">${escapeHtml(content)}</div>
  </div>
</div>`;
}

function renderTabs(props: Record<string, any>): string {
  const tabs = props.tabs || [];
  let html = '<div class="mdui-tabs">';
  html += '<div class="mdui-tabs__nav">';
  tabs.forEach((tab: any, i: number) => {
    const active = i === 0 ? ' mdui-tabs__tab--active' : '';
    html += `<button class="mdui-tabs__tab${active}" data-tab="${i}">${escapeHtml(tab.label)}</button>`;
  });
  html += '</div>';
  tabs.forEach((tab: any, i: number) => {
    const active = i === 0 ? '' : ' style="display:none;"';
    html += `<div class="mdui-tabs__panel" data-tab-panel="${i}"${active}>${escapeHtml(tab.content || '')}</div>`;
  });
  html += '</div>';
  return html;
}

function renderNav(props: Record<string, any>): string {
  const brand = props.brand || '';
  const items = props.items || [];

  let html = '<nav class="mdui-nav">';
  if (brand) {
    html += `<a href="/" class="mdui-nav__brand">${escapeHtml(brand)}</a>`;
  }
  html += '<div class="mdui-nav__items">';
  for (const item of items) {
    html += `<a href="${escapeHtml(item.href || '#')}" class="mdui-nav__link">${escapeHtml(item.label)}</a>`;
  }
  html += '</div></nav>';
  return html;
}

function renderImage(props: Record<string, any>): string {
  const src = props.src || '';
  const alt = props.alt || '';
  return `<img class="mdui-image" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />`;
}

function renderBadge(props: Record<string, any>): string {
  const variant = props.variant || 'default';
  const label = props.label || '';
  return `<span class="mdui-badge mdui-badge--${variant}">${escapeHtml(label)}</span>`;
}

function renderList(props: Record<string, any>): string {
  const items = props.items || [];
  const ordered = props.ordered || false;

  const tag = ordered ? 'ol' : 'ul';
  let html = `<${tag} class="mdui-list">`;
  for (const item of items) {
    html += `<li>${escapeHtml(typeof item === 'string' ? item : item.label || '')}</li>`;
  }
  html += `</${tag}>`;
  return html;
}

function renderHero(props: Record<string, any>): string {
  const title = props.title || '';
  const subtitle = props.subtitle || '';
  const cta = props.cta;
  let html = `<section class="mdui-hero">`;
  html += `<h1 class="mdui-hero__title">${escapeHtml(title)}</h1>`;
  if (subtitle) {
    html += `<p class="mdui-hero__subtitle">${escapeHtml(subtitle)}</p>`;
  }
  if (cta) {
    const ctaVariant = cta.variant || 'primary';
    html += `<a href="${escapeHtml(cta.href || '#')}" class="mdui-btn mdui-btn--${ctaVariant}">${escapeHtml(cta.label || 'Learn More')}</a>`;
  }
  html += `</section>`;
  return html;
}

function renderDivider(props: Record<string, any>): string {
  const label = props.label || '';
  if (label) {
    return `<div class="mdui-divider"><span class="mdui-divider__label">${escapeHtml(label)}</span></div>`;
  }
  return `<hr class="mdui-divider__line" />`;
}

function renderCodeBlock(props: Record<string, any>): string {
  const language = props.language || '';
  const code = props.code || props.content || '';
  const title = props.title || '';
  let html = `<div class="mdui-code">`;
  if (title) {
    html += `<div class="mdui-code__title">${escapeHtml(title)}</div>`;
  }
  html += `<pre><code${language ? ` class="language-${escapeHtml(language)}"` : ''}>${escapeHtml(code)}</code></pre>`;
  html += `</div>`;
  return html;
}

// ── Utilities ────────────────────────────────────────────────────────

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Base Styles (no user CSS authoring — all from theme tokens) ──────

const BASE_STYLES = `
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  font-family: var(--mdui-font);
  color: var(--mdui-text);
  background: var(--mdui-bg);
  line-height: 1.6;
}
.mdui-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 2rem 1.5rem;
}
h1, h2, h3, h4 { margin: 1.5rem 0 0.75rem; font-weight: 700; }
h1 { font-size: 2.25rem; }
h2 { font-size: 1.75rem; }
h3 { font-size: 1.35rem; }
p { margin: 0.5rem 0; }
a { color: var(--mdui-primary); text-decoration: none; }
a:hover { text-decoration: underline; }
hr { border: none; border-top: 1px solid #e2e8f0; margin: 2rem 0; }
blockquote {
  border-left: 4px solid var(--mdui-primary);
  padding: 0.75rem 1rem;
  margin: 1rem 0;
  color: var(--mdui-text-light);
  background: var(--mdui-surface);
  border-radius: var(--mdui-radius);
}
img { max-width: 100%; border-radius: var(--mdui-radius); }
ul, ol { margin: 0.5rem 0 0.5rem 1.5rem; }
li { margin: 0.25rem 0; }
code {
  background: var(--mdui-surface);
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  font-size: 0.85em;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  border: 1px solid #e2e8f0;
}
pre {
  background: #1e293b;
  color: #e2e8f0;
  padding: 1.25rem;
  border-radius: var(--mdui-radius);
  overflow-x: auto;
  margin: 1rem 0;
  font-size: 0.85rem;
  line-height: 1.7;
}
pre code {
  background: none;
  border: none;
  padding: 0;
  color: inherit;
  font-size: inherit;
}
strong { font-weight: 700; }
em { font-style: italic; }

/* Button */
.mdui-btn {
  display: inline-block;
  padding: 0.6rem 1.5rem;
  border: none;
  border-radius: var(--mdui-radius);
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  text-align: center;
  text-decoration: none;
  transition: opacity 0.15s, transform 0.1s;
  margin: 0.25rem 0.25rem 0.25rem 0;
}
.mdui-btn:hover { opacity: 0.9; }
.mdui-btn:active { transform: scale(0.98); }
.mdui-btn--primary { background: var(--mdui-primary); color: #fff; }
.mdui-btn--secondary { background: var(--mdui-secondary); color: #fff; }
.mdui-btn--success { background: var(--mdui-success); color: #fff; }
.mdui-btn--danger { background: var(--mdui-danger); color: #fff; }
.mdui-btn--warning { background: var(--mdui-warning); color: #fff; }
.mdui-btn--outline {
  background: transparent;
  border: 2px solid var(--mdui-primary);
  color: var(--mdui-primary);
}

/* Card */
.mdui-card {
  background: var(--mdui-surface);
  border: 1px solid #e2e8f0;
  border-radius: var(--mdui-radius);
  overflow: hidden;
  margin: 0.75rem 0;
  transition: box-shadow 0.2s;
}
.mdui-card:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
.mdui-card__image { width: 100%; height: 200px; object-fit: cover; }
.mdui-card__body { padding: 1.25rem; }
.mdui-card__title { font-size: 1.15rem; margin: 0 0 0.5rem; }
.mdui-card__desc { color: var(--mdui-text-light); font-size: 0.9rem; margin: 0 0 1rem; }

/* Form */
.mdui-form { margin: 1.5rem 0; }
.mdui-form__field { margin-bottom: 1rem; }
.mdui-form__label {
  display: block;
  font-weight: 600;
  margin-bottom: 0.35rem;
  font-size: 0.9rem;
}
.mdui-form__input {
  width: 100%;
  padding: 0.6rem 0.8rem;
  border: 1px solid #cbd5e1;
  border-radius: var(--mdui-radius);
  font-size: 0.95rem;
  font-family: var(--mdui-font);
  transition: border-color 0.15s;
}
.mdui-form__input:focus {
  outline: none;
  border-color: var(--mdui-primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}
textarea.mdui-form__input { min-height: 100px; resize: vertical; }

/* Table */
.mdui-table-wrapper { overflow-x: auto; margin: 1rem 0; }
.mdui-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}
.mdui-table th, .mdui-table td {
  padding: 0.75rem 1rem;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
}
.mdui-table th {
  background: var(--mdui-surface);
  font-weight: 600;
  color: var(--mdui-text-light);
}
.mdui-table tr:hover { background: var(--mdui-surface); }

/* Alert */
.mdui-alert {
  padding: 1rem 1.25rem;
  border-radius: var(--mdui-radius);
  margin: 1rem 0;
  font-size: 0.9rem;
}
.mdui-alert--info { background: #eff6ff; color: #1e40af; border-left: 4px solid var(--mdui-primary); }
.mdui-alert--success { background: #f0fdf4; color: #166534; border-left: 4px solid var(--mdui-success); }
.mdui-alert--warning { background: #fffbeb; color: #92400e; border-left: 4px solid var(--mdui-warning); }
.mdui-alert--danger { background: #fef2f2; color: #991b1b; border-left: 4px solid var(--mdui-danger); }

/* Badge */
.mdui-badge {
  display: inline-block;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--mdui-primary);
  color: #fff;
}
.mdui-badge--success { background: var(--mdui-success); }
.mdui-badge--danger { background: var(--mdui-danger); }
.mdui-badge--warning { background: var(--mdui-warning); color: #000; }
.mdui-badge--default { background: var(--mdui-secondary); }

/* Nav */
.mdui-nav {
  display: flex;
  align-items: center;
  padding: 1rem 0;
  border-bottom: 1px solid #e2e8f0;
  margin-bottom: 2rem;
}
.mdui-nav__brand { font-weight: 700; font-size: 1.2rem; margin-right: 2rem; color: var(--mdui-text); }
.mdui-nav__items { display: flex; gap: 1.5rem; }
.mdui-nav__link { color: var(--mdui-text-light); font-size: 0.9rem; font-weight: 500; }
.mdui-nav__link:hover { color: var(--mdui-primary); }

/* Modal */
.mdui-modal__backdrop {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4);
}
.mdui-modal__dialog {
  position: fixed; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  background: var(--mdui-bg);
  border-radius: var(--mdui-radius);
  padding: 1.5rem;
  min-width: 400px;
  max-width: 90vw;
  box-shadow: 0 20px 60px rgba(0,0,0,0.15);
}
.mdui-modal__header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
.mdui-modal__close { background: none; border: none; font-size: 1.5rem; cursor: pointer; }

/* Tabs */
.mdui-tabs { margin: 1rem 0; }
.mdui-tabs__nav { display: flex; gap: 0; border-bottom: 2px solid #e2e8f0; }
.mdui-tabs__tab {
  padding: 0.75rem 1.25rem;
  background: none;
  border: none;
  cursor: pointer;
  font-weight: 500;
  color: var(--mdui-text-light);
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
}
.mdui-tabs__tab--active { color: var(--mdui-primary); border-bottom-color: var(--mdui-primary); }
.mdui-tabs__panel { padding: 1rem 0; }

/* Image */
.mdui-image { max-width: 100%; border-radius: var(--mdui-radius); margin: 1rem 0; }

/* List */
.mdui-list { padding-left: 1.5rem; margin: 0.5rem 0; }
.mdui-list li { margin: 0.3rem 0; }

/* Hero */
.mdui-hero {
  text-align: center;
  padding: 4rem 2rem;
  margin: 2rem -1.5rem;
  background: linear-gradient(135deg, var(--mdui-surface) 0%, var(--mdui-bg) 100%);
  border-radius: var(--mdui-radius);
}
.mdui-hero__title { font-size: 3rem; margin-bottom: 1rem; }
.mdui-hero__subtitle { font-size: 1.25rem; color: var(--mdui-text-light); margin-bottom: 2rem; max-width: 600px; margin-left: auto; margin-right: auto; }

/* Divider */
.mdui-divider { display: flex; align-items: center; margin: 2rem 0; }
.mdui-divider__label {
  padding: 0 1rem;
  color: var(--mdui-text-light);
  font-size: 0.85rem;
  font-weight: 500;
  white-space: nowrap;
}
.mdui-divider::before, .mdui-divider::after { content: ''; flex: 1; border-top: 1px solid #e2e8f0; }
.mdui-divider__line { border: none; border-top: 1px solid #e2e8f0; margin: 2rem 0; }

/* Code block component */
.mdui-code { margin: 1rem 0; border-radius: var(--mdui-radius); overflow: hidden; }
.mdui-code__title {
  background: #334155;
  color: #94a3b8;
  padding: 0.5rem 1.25rem;
  font-size: 0.8rem;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
}
.mdui-code pre { margin: 0; border-radius: 0; }

/* Toast notification */
.mdui-toast {
  position: fixed; bottom: 2rem; right: 2rem;
  padding: 0.75rem 1.5rem;
  border-radius: var(--mdui-radius);
  color: #fff;
  font-size: 0.9rem;
  z-index: 9999;
  animation: mdui-toast-in 0.3s ease;
}
.mdui-toast--success { background: var(--mdui-success); }
.mdui-toast--error { background: var(--mdui-danger); }
.mdui-toast--info { background: var(--mdui-primary); }
@keyframes mdui-toast-in {
  from { transform: translateY(1rem); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

/* Responsive cards grid */
@media (min-width: 640px) {
  .mdui-page > .mdui-card { display: inline-block; width: calc(50% - 0.75rem); vertical-align: top; margin-right: 0.75rem; }
}
@media (min-width: 960px) {
  .mdui-page > .mdui-card { width: calc(33.33% - 0.75rem); }
}
`;

// ── Minimal Client JS (form handling, tabs, modals, toasts) ──────────

const CLIENT_SCRIPT = `
(function() {
  // Form submission — routes through /api/proxy so the server handles REST/MCP
  document.querySelectorAll('.mdui-form').forEach(function(form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var action = form.dataset.action;
      var method = form.dataset.method || 'POST';
      var onSuccess = form.dataset.onSuccess || '';
      var onError = form.dataset.onError || '';

      var formData = {};
      new FormData(form).forEach(function(value, key) { formData[key] = value; });

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending...'; }

      fetch('/api/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': localStorage.getItem('mdui_token') ? 'Bearer ' + localStorage.getItem('mdui_token') : ''
        },
        body: JSON.stringify({ action: action, method: method, data: formData })
      })
      .then(function(res) { return res.json().then(function(d) { return { ok: res.ok, data: d }; }); })
      .then(function(result) {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = form.dataset.submitLabel || submitBtn.dataset.originalLabel || 'Submit'; }
        if (result.ok) {
          if (onSuccess) { handleAction(onSuccess, result.data); }
          else { showToast('Submitted successfully', 'success'); }
        } else {
          if (onError) { handleAction(onError, result.data); }
          else { showToast(result.data.error || 'Request failed', 'error'); }
        }
      })
      .catch(function(err) {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = form.dataset.submitLabel || 'Submit'; }
        if (onError) { handleAction(onError, { error: err.message }); }
        else { showToast(err.message || 'Network error', 'error'); }
      });
    });
  });

  // Button action handler — also proxied through the server
  document.querySelectorAll('button[data-action]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var action = btn.dataset.action;
      var confirmMsg = btn.dataset.confirm;
      if (confirmMsg && !confirm(confirmMsg)) return;

      fetch('/api/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': localStorage.getItem('mdui_token') ? 'Bearer ' + localStorage.getItem('mdui_token') : ''
        },
        body: JSON.stringify({ action: action, method: 'POST', data: {} })
      })
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (btn.dataset.onSuccess) handleAction(btn.dataset.onSuccess, data);
      })
      .catch(function(err) {
        if (btn.dataset.onError) handleAction(btn.dataset.onError, { error: err.message });
        else showToast(err.message || 'Action failed', 'error');
      });
    });
  });

  // Tabs
  document.querySelectorAll('.mdui-tabs__tab').forEach(function(tab) {
    tab.addEventListener('click', function() {
      var parent = tab.closest('.mdui-tabs');
      parent.querySelectorAll('.mdui-tabs__tab').forEach(function(t) { t.classList.remove('mdui-tabs__tab--active'); });
      parent.querySelectorAll('.mdui-tabs__panel').forEach(function(p) { p.style.display = 'none'; });
      tab.classList.add('mdui-tabs__tab--active');
      parent.querySelector('[data-tab-panel="' + tab.dataset.tab + '"]').style.display = 'block';
    });
  });

  // Modal open
  document.querySelectorAll('[data-open-modal]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var modal = document.getElementById(btn.dataset.openModal);
      if (modal) modal.style.display = 'block';
    });
  });

  // Modal close
  document.querySelectorAll('[data-close-modal]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.getElementById(btn.dataset.closeModal).style.display = 'none';
    });
  });
  document.querySelectorAll('.mdui-modal__backdrop').forEach(function(backdrop) {
    backdrop.addEventListener('click', function() {
      backdrop.closest('.mdui-modal').style.display = 'none';
    });
  });

  // Action handler
  function handleAction(actionStr, data) {
    var parts = actionStr.split('+').map(function(s) { return s.trim(); });
    parts.forEach(function(part) {
      if (part.startsWith('redirect:')) {
        window.location.href = part.slice(9);
      } else if (part === 'set-token' && data && data.token) {
        localStorage.setItem('mdui_token', data.token);
      } else if (part.startsWith('show:toast(')) {
        var msg = part.match(/show:toast\\("(.+)"\\)/);
        if (msg) showToast(msg[1], 'info');
      } else if (part === 'show:error') {
        showToast(data.error || 'An error occurred', 'error');
      } else if (part === 'reset-form') {
        document.querySelectorAll('.mdui-form').forEach(function(f) { f.reset(); });
      }
    });
  }

  function showToast(message, type) {
    var toast = document.createElement('div');
    toast.className = 'mdui-toast mdui-toast--' + (type || 'info');
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(function() { toast.remove(); }, 4000);
  }
})();
`;

// ── Hot Reload Script (injected only in dev mode) ───────────────────

const HOT_RELOAD_SCRIPT = `
<script>
(function() {
  var ws = new WebSocket('ws://' + location.host);
  ws.onmessage = function(e) {
    if (e.data === 'reload') location.reload();
  };
  ws.onclose = function() {
    // Retry connection every 2s if server restarts
    setTimeout(function() {
      var retry = new WebSocket('ws://' + location.host);
      retry.onmessage = function(ev) { if (ev.data === 'reload') location.reload(); };
      retry.onopen = function() { location.reload(); };
    }, 2000);
  };
})();
</script>
`;

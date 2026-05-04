/**
 * MDUI Server — Express-based HTTP server that:
 * 1. Routes requests to .md page files
 * 2. Resolves data (REST / MCP)
 * 3. Parses and renders pages to HTML
 * 4. Serves the LLM API for programmatic page read/write
 * 5. Handles token-based auth
 */

import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import type { MduiConfig } from './types.js';
import { loadConfig } from './config.js';
import { parsePage } from './parser.js';
import { renderPage, renderNodes } from './renderer.js';
import { resolvePageData } from './data.js';
import { buildRouteTable, matchRoute, loadComponents } from './router.js';
import { extractToken, checkPageAuth, agentAuthMiddleware } from './auth.js';
import { bindData } from './template.js';

export interface ServerOptions {
  projectDir: string;
  watch?: boolean;
}

export function createServer(options: ServerOptions) {
  const { projectDir } = options;
  const config = loadConfig(projectDir);
  const pagesDir = path.join(projectDir, 'pages');
  const componentsDir = path.join(projectDir, 'components');

  let routes = buildRouteTable(pagesDir);
  let components = loadComponents(componentsDir);

  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  // WebSocket for hot reload
  let wss: WebSocketServer | null = null;
  if (options.watch) {
    wss = new WebSocketServer({ server: httpServer });
  }

  function notifyReload() {
    if (!wss) return;
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send('reload');
      }
    }
  }

  // ── LLM Agent API ────────────────────────────────────────────────

  const apiRouter = express.Router();

  // Optionally protect API with agent auth
  if (config.auth?.secret) {
    apiRouter.use(agentAuthMiddleware(config.auth));
  }

  // List all pages
  apiRouter.get('/pages', (_req, res) => {
    const pages = routes.map((r) => ({
      route: r.route,
      title: r.frontmatter.title,
      auth: r.frontmatter.auth || 'public',
      file: path.relative(projectDir, r.filePath),
    }));
    res.json({ pages });
  });

  // Read a page's raw .md content
  apiRouter.get('/pages/*', (req, res) => {
    const pagePath = '/' + (req.params as any)[0];
    const entry = routes.find((r) => r.route === pagePath);
    if (!entry) {
      return res.status(404).json({ error: 'Page not found' });
    }
    const content = fs.readFileSync(entry.filePath, 'utf-8');
    res.json({
      route: entry.route,
      title: entry.frontmatter.title,
      content,
    });
  });

  // Overwrite a page
  apiRouter.put('/pages/*', (req, res) => {
    const pagePath = '/' + (req.params as any)[0];
    const { content } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'content field required' });
    }

    // Find existing or create new
    let entry = routes.find((r) => r.route === pagePath);
    let filePath: string;
    if (entry) {
      filePath = entry.filePath;
    } else {
      // Create new page file
      const fileName =
        pagePath === '/'
          ? 'index.md'
          : pagePath.slice(1).replace(/\//g, path.sep) + '.md';
      filePath = path.join(pagesDir, fileName);
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }

    fs.writeFileSync(filePath, content, 'utf-8');

    // Rebuild routes
    routes = buildRouteTable(pagesDir);

    res.json({ success: true, route: pagePath });
  });

  // Delete a page
  apiRouter.delete('/pages/*', (req, res) => {
    const pagePath = '/' + (req.params as any)[0];
    const entry = routes.find((r) => r.route === pagePath);
    if (!entry) {
      return res.status(404).json({ error: 'Page not found' });
    }

    fs.unlinkSync(entry.filePath);
    routes = buildRouteTable(pagesDir);
    res.json({ success: true, deleted: pagePath });
  });

  // Read config
  apiRouter.get('/config', (_req, res) => {
    // Return config without secrets
    const safeConfig = { ...config };
    if (safeConfig.auth) {
      safeConfig.auth = { ...safeConfig.auth, secret: '[REDACTED]' };
    }
    res.json(safeConfig);
  });

  // List components
  apiRouter.get('/components', (_req, res) => {
    const list = Array.from(components.keys());
    res.json({ components: list });
  });

  app.use('/api/mdui', apiRouter);

  // ── Form submission proxy ────────────────────────────────────────
  // Forward form submissions to the configured API or MCP

  app.post('/api/proxy', async (req, res) => {
    const { action, method, data: formData } = req.body;
    if (!action) {
      return res.status(400).json({ error: 'action required' });
    }

    try {
      // MCP action
      if (action.startsWith('mcp://')) {
        const { callMcpTool } = await import('./mcp-client.js');
        const mcpMatch = action.match(/^mcp:\/\/(\w+)\/([\w-]+)$/);
        if (!mcpMatch) {
          return res.status(400).json({ error: 'Invalid MCP action' });
        }
        const serverConfig = config.mcp?.[mcpMatch[1]];
        if (!serverConfig) {
          return res
            .status(400)
            .json({ error: `MCP server "${mcpMatch[1]}" not configured` });
        }
        const result = await callMcpTool(
          serverConfig,
          mcpMatch[2],
          formData || {}
        );
        return res.json(result);
      }

      // REST action
      const baseUrl = config.api?.base || '';
      const url = action.startsWith('http') ? action : `${baseUrl}${action}`;
      const token = extractToken(req, config.auth);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(config.api?.headers || {}),
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(url, {
        method: method || 'POST',
        headers,
        body: JSON.stringify(formData),
      });

      const result = await response.json();
      res.status(response.status).json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── Page rendering ───────────────────────────────────────────────

  app.get('*', async (req, res) => {
    const urlPath = req.path;

    // Skip non-page requests
    if (urlPath.startsWith('/api/')) return;

    const matched = matchRoute(urlPath, routes);
    if (!matched) {
      return res.status(404).send(render404(config));
    }

    const { entry, params } = matched;

    // Auth check
    const token = extractToken(req, config.auth);
    const authResult = checkPageAuth(entry.frontmatter, token, config.auth);
    if (!authResult.authorized) {
      const loginRedirect = config.auth?.login_redirect || '/login';
      if (urlPath !== loginRedirect) {
        return res.redirect(loginRedirect);
      }
      return res.status(401).send(render401(config, authResult.reason));
    }

    try {
      // Read the .md file
      let rawContent = fs.readFileSync(entry.filePath, 'utf-8');

      // Resolve {% include %} before parsing
      rawContent = resolveIncludes(rawContent, components);

      // Parse the page
      const parsed = parsePage(rawContent, entry.filePath);

      // Resolve data
      const data = await resolvePageData(
        parsed.frontmatter.data,
        config,
        params,
        token || undefined
      );

      // Add route params to data context
      const fullData = { ...data, route: params };

      // Render
      const html = renderPage(
        parsed.ast,
        fullData,
        config.theme,
        parsed.frontmatter.title || config.name,
        { hotReload: !!options.watch }
      );

      res.type('html').send(html);
    } catch (err: any) {
      console.error(`Error rendering ${urlPath}:`, err);
      res.status(500).send(render500(config, err.message));
    }
  });

  return { app, httpServer, config, reload };

  // Reload routes and components (for file watcher)
  function reload() {
    routes = buildRouteTable(pagesDir);
    components = loadComponents(componentsDir);
    console.log(`[mdui] Reloaded: ${routes.length} routes, ${components.size} components`);
    notifyReload();
  }
}

/**
 * Resolve {% include componentName %} directives in raw content.
 */
function resolveIncludes(
  content: string,
  components: Map<string, string>
): string {
  return content.replace(
    /\{%\s*include\s+(\w+)\s*%\}/g,
    (_match, name: string) => {
      const component = components.get(name);
      if (!component) {
        return `<!-- include "${name}" not found -->`;
      }
      // Strip frontmatter from included components
      const bodyMatch = component.match(/^---[\s\S]*?---\s*([\s\S]*)$/);
      return bodyMatch ? bodyMatch[1] : component;
    }
  );
}

// ── Error pages ────────────────────────────────────────────────────

function render404(config: MduiConfig): string {
  return `<!DOCTYPE html><html><head><title>Not Found</title>
<style>body{font-family:${config.theme.font};display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:${config.theme.background};color:${config.theme.text};}
.box{text-align:center;} h1{font-size:4rem;color:${config.theme.primary};margin:0;} p{color:${config.theme['text-light']};}</style>
</head><body><div class="box"><h1>404</h1><p>Page not found</p><a href="/" style="color:${config.theme.primary}">Go home</a></div></body></html>`;
}

function render401(config: MduiConfig, reason?: string): string {
  return `<!DOCTYPE html><html><head><title>Unauthorized</title>
<style>body{font-family:${config.theme.font};display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:${config.theme.background};color:${config.theme.text};}
.box{text-align:center;} h1{font-size:4rem;color:${config.theme.danger};margin:0;} p{color:${config.theme['text-light']};}</style>
</head><body><div class="box"><h1>401</h1><p>${reason || 'Authentication required'}</p></div></body></html>`;
}

function render500(config: MduiConfig, error?: string): string {
  return `<!DOCTYPE html><html><head><title>Server Error</title>
<style>body{font-family:${config.theme.font};display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:${config.theme.background};color:${config.theme.text};}
.box{text-align:center;} h1{font-size:4rem;color:${config.theme.danger};margin:0;} p{color:${config.theme['text-light']};} code{background:#f1f5f9;padding:2px 8px;border-radius:4px;}</style>
</head><body><div class="box"><h1>500</h1><p>Server error</p><code>${error || 'Unknown error'}</code></div></body></html>`;
}

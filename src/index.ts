/**
 * MDUI Framework — public API exports.
 */

export { createServer } from './server.js';
export { parsePage, parseDataSource } from './parser.js';
export { renderPage, renderNodes } from './renderer.js';
export { bindData, resolvePath, evaluateCondition } from './template.js';
export { loadConfig, generateThemeCSS } from './config.js';
export { buildRouteTable, matchRoute, loadComponents } from './router.js';
export { resolvePageData } from './data.js';
export { callMcpTool, closeAllClients } from './mcp-client.js';
export {
  extractToken,
  verifyToken,
  checkPageAuth,
  agentAuthMiddleware,
  generateToken,
} from './auth.js';

export type {
  MduiConfig,
  ThemeConfig,
  ApiConfig,
  McpServerConfig,
  AuthConfig,
  PageFrontmatter,
  ParsedPage,
  MduiNode,
  MarkdownNode,
  ComponentNode,
  ConditionalNode,
  LoopNode,
  IncludeNode,
  DataSource,
  ResolvedData,
  RouteEntry,
} from './types.js';

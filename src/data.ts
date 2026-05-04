/**
 * Data resolution layer — fetches data from REST APIs and MCP servers
 * before a page is rendered.
 */

import type { MduiConfig, DataSource, ResolvedData } from './types.js';
import { parseDataSource } from './parser.js';
import { callMcpTool } from './mcp-client.js';
import { bindData } from './template.js';

/**
 * Resolve all data sources declared in a page's frontmatter.
 * Returns a key-value map of variable name → fetched data.
 */
export async function resolvePageData(
  dataMap: Record<string, string> | undefined,
  config: MduiConfig,
  routeParams: Record<string, string>,
  token?: string
): Promise<ResolvedData> {
  if (!dataMap) return {};

  const resolved: ResolvedData = {};
  const routeData = { route: routeParams };

  const entries = Object.entries(dataMap);
  const results = await Promise.allSettled(
    entries.map(async ([key, rawSource]) => {
      // Bind route params into the source string
      const boundSource = bindData(rawSource, routeData);
      const source = parseDataSource(boundSource);
      const result = await fetchDataSource(source, config, token);
      return { key, result };
    })
  );

  for (const result of results) {
    if (result.status === 'fulfilled') {
      resolved[result.value.key] = result.value.result;
    } else {
      console.error(`Data fetch failed:`, result.reason);
    }
  }

  return resolved;
}

/**
 * Fetch a single data source.
 */
async function fetchDataSource(
  source: DataSource,
  config: MduiConfig,
  token?: string
): Promise<any> {
  if (source.type === 'rest') {
    return fetchRestData(source, config, token);
  } else if (source.type === 'mcp') {
    return fetchMcpData(source, config);
  }
  return null;
}

/**
 * Fetch data from a REST API.
 */
async function fetchRestData(
  source: DataSource,
  config: MduiConfig,
  token?: string
): Promise<any> {
  const baseUrl = config.api?.base || '';
  const url = source.url?.startsWith('http')
    ? source.url
    : `${baseUrl}${source.url}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(config.api?.headers || {}),
  };

  // Forward user token to backend
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions: RequestInit = {
    method: source.method || 'GET',
    headers,
  };

  // Add body for POST/PUT/PATCH
  if (
    source.params &&
    Object.keys(source.params).length > 0 &&
    source.method !== 'GET'
  ) {
    fetchOptions.body = JSON.stringify(source.params);
  }

  try {
    const response = await fetch(url, fetchOptions);
    if (!response.ok) {
      console.error(`REST fetch failed: ${response.status} ${url}`);
      return null;
    }
    return await response.json();
  } catch (err) {
    console.error(`REST fetch error for ${url}:`, err);
    return null;
  }
}

/**
 * Fetch data via MCP tool call.
 */
async function fetchMcpData(
  source: DataSource,
  config: MduiConfig
): Promise<any> {
  if (!source.mcpServer || !source.mcpTool) return null;

  const serverConfig = config.mcp?.[source.mcpServer];
  if (!serverConfig) {
    console.error(`MCP server "${source.mcpServer}" not found in config`);
    return null;
  }

  try {
    return await callMcpTool(
      serverConfig,
      source.mcpTool,
      source.params || {}
    );
  } catch (err) {
    console.error(
      `MCP call failed: ${source.mcpServer}/${source.mcpTool}`,
      err
    );
    return null;
  }
}

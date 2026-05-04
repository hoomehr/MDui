/**
 * MCP Client — connects to MCP servers to make tool calls for data fetching.
 * Supports stdio and SSE transports.
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
// SSE transport import — will use fetch-based approach for SSE servers
import type { McpServerConfig } from './types.js';

// Cache connected clients to avoid reconnecting on every request
const clientCache = new Map<string, Client>();

/**
 * Get or create an MCP client for a given server config.
 */
async function getClient(
  serverConfig: McpServerConfig,
  serverName: string
): Promise<Client> {
  const cacheKey = serverName;
  if (clientCache.has(cacheKey)) {
    return clientCache.get(cacheKey)!;
  }

  const client = new Client(
    { name: 'mdui-framework', version: '0.1.0' },
    { capabilities: {} }
  );

  if (serverConfig.transport === 'stdio' && serverConfig.command) {
    const args = serverConfig.args || [];
    const transport = new StdioClientTransport({
      command: serverConfig.command,
      args,
    });
    await client.connect(transport);
  } else if (serverConfig.transport === 'sse' && serverConfig.url) {
    // For SSE transport, we use a direct HTTP approach
    // The MCP SDK SSE transport may need different setup
    console.warn(
      `SSE transport for MCP server "${serverName}" — using HTTP fallback`
    );
    // Store a placeholder; SSE calls will go through fetchSseTool
    clientCache.set(cacheKey, client);
    return client;
  } else {
    throw new Error(
      `Invalid MCP server config for "${serverName}": need stdio command or sse url`
    );
  }

  clientCache.set(cacheKey, client);
  return client;
}

/**
 * Call a tool on an MCP server and return the result.
 */
export async function callMcpTool(
  serverConfig: McpServerConfig,
  toolName: string,
  params: Record<string, any>,
  serverName?: string
): Promise<any> {
  const name = serverName || 'default';

  // SSE transport: use direct HTTP
  if (serverConfig.transport === 'sse' && serverConfig.url) {
    return fetchSseTool(serverConfig.url, toolName, params);
  }

  // Stdio transport: use MCP SDK client
  try {
    const client = await getClient(serverConfig, name);
    const result = await client.callTool({
      name: toolName,
      arguments: params,
    });

    // Extract text content from MCP response
    if (result.content && Array.isArray(result.content)) {
      const textContent = result.content.find(
        (c: any) => c.type === 'text'
      );
      if (textContent) {
        try {
          return JSON.parse(textContent.text);
        } catch {
          return textContent.text;
        }
      }
    }

    return result;
  } catch (err) {
    console.error(`MCP tool call failed: ${name}/${toolName}`, err);
    throw err;
  }
}

/**
 * Direct HTTP call to an SSE-based MCP server.
 */
async function fetchSseTool(
  baseUrl: string,
  toolName: string,
  params: Record<string, any>
): Promise<any> {
  const url = `${baseUrl}/tools/${toolName}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      throw new Error(`MCP SSE call failed: ${response.status}`);
    }

    return await response.json();
  } catch (err) {
    console.error(`MCP SSE fetch error for ${toolName}:`, err);
    throw err;
  }
}

/**
 * Close all cached MCP clients (for cleanup).
 */
export async function closeAllClients(): Promise<void> {
  for (const [name, client] of clientCache) {
    try {
      await client.close();
    } catch {
      // ignore close errors
    }
  }
  clientCache.clear();
}

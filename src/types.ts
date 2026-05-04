export interface MduiConfig {
  name: string;
  port: number;
  theme: ThemeConfig;
  api?: ApiConfig;
  mcp?: Record<string, McpServerConfig>;
  auth?: AuthConfig;
}

export interface ThemeConfig {
  primary: string;
  secondary: string;
  success: string;
  danger: string;
  warning: string;
  background: string;
  surface: string;
  text: string;
  'text-light': string;
  font: string;
  radius: string;
}

export interface ApiConfig {
  base: string;
  headers?: Record<string, string>;
}

export interface McpServerConfig {
  transport: 'stdio' | 'sse';
  command?: string;
  args?: string[];
  url?: string;
}

export interface AuthConfig {
  secret: string;
  issuer?: string;
  token_header?: string;
  login_redirect?: string;
}

export interface PageFrontmatter {
  route: string;
  title: string;
  auth?: 'public' | 'token' | string;
  data?: Record<string, string>;
  layout?: string;
}

export interface ParsedPage {
  frontmatter: PageFrontmatter;
  ast: MduiNode[];
  raw: string;
  filePath: string;
}

export type MduiNode =
  | MarkdownNode
  | ComponentNode
  | ConditionalNode
  | LoopNode
  | IncludeNode;

export interface MarkdownNode {
  type: 'markdown';
  content: string;
}

export interface ComponentNode {
  type: 'component';
  tag: string;
  props: Record<string, any>;
  repeat?: { collection: string };
}

export interface ConditionalNode {
  type: 'conditional';
  condition: string;
  trueBranch: MduiNode[];
  falseBranch: MduiNode[];
}

export interface LoopNode {
  type: 'loop';
  variable: string;
  collection: string;
  body: MduiNode[];
}

export interface IncludeNode {
  type: 'include';
  component: string;
}

export interface DataSource {
  type: 'rest' | 'mcp';
  method?: string;
  url?: string;
  mcpServer?: string;
  mcpTool?: string;
  params?: Record<string, string>;
}

export interface ResolvedData {
  [key: string]: any;
}

export interface RouteEntry {
  route: string;
  pattern: RegExp;
  paramNames: string[];
  filePath: string;
  frontmatter: PageFrontmatter;
}

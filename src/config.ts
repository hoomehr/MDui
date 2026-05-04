import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import type { MduiConfig, ThemeConfig } from './types.js';

const DEFAULT_THEME: ThemeConfig = {
  primary: '#2563eb',
  secondary: '#64748b',
  success: '#10b981',
  danger: '#ef4444',
  warning: '#f59e0b',
  background: '#ffffff',
  surface: '#f8fafc',
  text: '#0f172a',
  'text-light': '#64748b',
  font: 'Inter, system-ui, sans-serif',
  radius: '8px',
};

const DEFAULT_CONFIG: MduiConfig = {
  name: 'MDUI App',
  port: 3000,
  theme: DEFAULT_THEME,
};

export function loadConfig(projectDir: string): MduiConfig {
  const configPath = path.join(projectDir, 'mdui.config.yaml');
  if (!fs.existsSync(configPath)) {
    return DEFAULT_CONFIG;
  }

  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = yaml.load(raw) as Partial<MduiConfig>;

  const config: MduiConfig = {
    ...DEFAULT_CONFIG,
    ...parsed,
    theme: { ...DEFAULT_THEME, ...(parsed.theme || {}) },
  };

  // Resolve env: references in auth secret
  if (config.auth?.secret?.startsWith('env:')) {
    const envVar = config.auth.secret.slice(4);
    config.auth.secret = process.env[envVar] || '';
  }

  // Resolve env: references in API headers
  if (config.api?.headers) {
    for (const [key, value] of Object.entries(config.api.headers)) {
      if (typeof value === 'string' && value.includes('{{ env.')) {
        const envMatch = value.match(/\{\{\s*env\.(\w+)\s*\}\}/);
        if (envMatch) {
          config.api.headers[key] = value.replace(
            envMatch[0],
            process.env[envMatch[1]] || ''
          );
        }
      }
    }
  }

  return config;
}

export function generateThemeCSS(theme: ThemeConfig): string {
  return `:root {
  --mdui-primary: ${theme.primary};
  --mdui-secondary: ${theme.secondary};
  --mdui-success: ${theme.success};
  --mdui-danger: ${theme.danger};
  --mdui-warning: ${theme.warning};
  --mdui-bg: ${theme.background};
  --mdui-surface: ${theme.surface};
  --mdui-text: ${theme.text};
  --mdui-text-light: ${theme['text-light']};
  --mdui-font: ${theme.font};
  --mdui-radius: ${theme.radius};
}`;
}

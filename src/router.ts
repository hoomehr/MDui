/**
 * MDUI Router — maps URL paths to .md page files.
 * Supports static routes and dynamic segments like /blog/[slug].
 */

import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import type { RouteEntry, PageFrontmatter } from './types.js';

/**
 * Scan the pages directory and build a route table.
 */
export function buildRouteTable(pagesDir: string): RouteEntry[] {
  const routes: RouteEntry[] = [];

  if (!fs.existsSync(pagesDir)) {
    return routes;
  }

  scanDir(pagesDir, pagesDir, routes);

  // Sort: static routes before dynamic ones
  routes.sort((a, b) => {
    const aDynamic = a.route.includes('[');
    const bDynamic = b.route.includes('[');
    if (aDynamic && !bDynamic) return 1;
    if (!aDynamic && bDynamic) return -1;
    return 0;
  });

  return routes;
}

function scanDir(
  dir: string,
  pagesDir: string,
  routes: RouteEntry[]
): void {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      scanDir(fullPath, pagesDir, routes);
    } else if (entry.name.endsWith('.md')) {
      const raw = fs.readFileSync(fullPath, 'utf-8');
      const { data } = matter(raw);
      const frontmatter = data as PageFrontmatter;

      // Derive route from frontmatter or file path
      let route = frontmatter.route;
      if (!route) {
        route = filePathToRoute(fullPath, pagesDir);
      }

      const { pattern, paramNames } = routeToRegex(route);

      routes.push({
        route,
        pattern,
        paramNames,
        filePath: fullPath,
        frontmatter,
      });
    }
  }
}

/**
 * Convert a file path to a route.
 * pages/home.md -> /home
 * pages/blog/[slug].md -> /blog/[slug]
 * pages/index.md -> /
 */
function filePathToRoute(filePath: string, pagesDir: string): string {
  let relative = path.relative(pagesDir, filePath);
  relative = relative.replace(/\\/g, '/');
  relative = relative.replace(/\.md$/, '');

  if (relative === 'index') return '/';
  if (relative.endsWith('/index')) {
    return '/' + relative.slice(0, -6);
  }

  return '/' + relative;
}

/**
 * Convert a route pattern to a regex for matching.
 * /blog/[slug] -> /^\/blog\/([^/]+)$/
 */
function routeToRegex(route: string): {
  pattern: RegExp;
  paramNames: string[];
} {
  const paramNames: string[] = [];
  const regexStr = route.replace(
    /\[(\w+)\]/g,
    (_match, paramName: string) => {
      paramNames.push(paramName);
      return '([^/]+)';
    }
  );

  const pattern = new RegExp(`^${regexStr}$`);
  return { pattern, paramNames };
}

/**
 * Match a URL path against the route table.
 * Returns the matched route and extracted parameters.
 */
export function matchRoute(
  urlPath: string,
  routes: RouteEntry[]
): { entry: RouteEntry; params: Record<string, string> } | null {
  // Normalize path
  let normalized = urlPath;
  if (normalized !== '/' && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }

  for (const entry of routes) {
    const match = normalized.match(entry.pattern);
    if (match) {
      const params: Record<string, string> = {};
      entry.paramNames.forEach((name, i) => {
        params[name] = match[i + 1];
      });
      return { entry, params };
    }
  }

  return null;
}

/**
 * Load and parse the components directory for {% include %} resolution.
 */
export function loadComponents(
  componentsDir: string
): Map<string, string> {
  const components = new Map<string, string>();

  if (!fs.existsSync(componentsDir)) {
    return components;
  }

  const entries = fs.readdirSync(componentsDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.endsWith('.md')) {
      const name = entry.name.replace(/\.md$/, '');
      const content = fs.readFileSync(
        path.join(componentsDir, entry.name),
        'utf-8'
      );
      components.set(name, content);
    }
  }

  return components;
}

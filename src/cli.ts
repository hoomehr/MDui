#!/usr/bin/env node

/**
 * MDUI CLI — command-line interface for creating and running MDUI projects.
 */

import { Command } from 'commander';
import path from 'path';
import fs from 'fs';
import { createServer } from './server.js';
import { parsePage } from './parser.js';

const program = new Command();

program
  .name('mdui')
  .description('MDUI — Markdown UI framework for LLM-driven applications')
  .version('0.1.0');

// ── mdui dev ───────────────────────────────────────────────────────

program
  .command('dev')
  .description('Start the MDUI dev server with hot reload')
  .option('-p, --port <port>', 'Port number')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .action(async (opts) => {
    const projectDir = path.resolve(opts.dir);

    if (!fs.existsSync(path.join(projectDir, 'pages'))) {
      console.error(
        `[mdui] Error: No "pages" directory found in ${projectDir}`
      );
      console.error(`[mdui] Run "mdui init" to create a new project.`);
      process.exit(1);
    }

    const { httpServer, config, reload } = createServer({
      projectDir,
      watch: true,
    });

    const port = opts.port || config.port || 3000;

    // File watcher for hot reload
    try {
      const { watch } = await import('chokidar');
      const watcher = watch(
        [
          path.join(projectDir, 'pages'),
          path.join(projectDir, 'components'),
          path.join(projectDir, 'mdui.config.yaml'),
        ],
        {
          ignoreInitial: true,
          awaitWriteFinish: { stabilityThreshold: 100 },
        }
      );

      watcher.on('all', (event: string, filePath: string) => {
        console.log(`[mdui] ${event}: ${path.relative(projectDir, filePath)}`);
        reload();
      });
    } catch {
      console.warn('[mdui] chokidar not available, hot reload disabled');
    }

    httpServer.listen(port, () => {
      console.log('');
      console.log(`  ╔══════════════════════════════════════╗`);
      console.log(`  ║         MDUI Dev Server              ║`);
      console.log(`  ╠══════════════════════════════════════╣`);
      console.log(`  ║  Local:   http://localhost:${port}      ║`);
      console.log(`  ║  API:     http://localhost:${port}/api/mdui  ║`);
      console.log(`  ╚══════════════════════════════════════╝`);
      console.log('');
    });
  });

// ── mdui init ──────────────────────────────────────────────────────

program
  .command('init [name]')
  .description('Create a new MDUI project')
  .action((name) => {
    const projectName = name || 'my-mdui-site';
    const projectDir = path.resolve(projectName);

    if (fs.existsSync(projectDir) && fs.readdirSync(projectDir).length > 0) {
      console.error(`[mdui] Directory "${projectName}" already exists and is not empty.`);
      process.exit(1);
    }

    // Create directory structure
    const dirs = [
      projectDir,
      path.join(projectDir, 'pages'),
      path.join(projectDir, 'components'),
    ];
    for (const dir of dirs) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Write config
    const configContent = `name: ${projectName}
port: 3000

theme:
  primary: "#2563eb"
  secondary: "#64748b"
  success: "#10b981"
  danger: "#ef4444"
  warning: "#f59e0b"
  background: "#ffffff"
  surface: "#f8fafc"
  text: "#0f172a"
  text-light: "#64748b"
  font: Inter, system-ui, sans-serif
  radius: 8px

# api:
#   base: https://api.example.com

# mcp:
#   myapp:
#     transport: stdio
#     command: node mcp-server.js

# auth:
#   secret: env:JWT_SECRET
#   login_redirect: /login
`;
    fs.writeFileSync(path.join(projectDir, 'mdui.config.yaml'), configContent);

    // Write home page
    const homePage = `---
route: /
title: Welcome
auth: public
---

# Welcome to ${projectName}

This is your MDUI site. Edit this file at \`pages/home.md\`.

\`\`\`@button
label: Get Started
href: /about
\`\`\`

\`\`\`@button
label: Documentation
href: https://github.com/your-org/mdui
variant: outline
\`\`\`

---

## Features

\`\`\`@card
title: Markdown-First
description: Every page is a .md file. LLMs read and write them instantly.
\`\`\`

\`\`\`@card
title: No CSS Required
description: Styling is just a few color tokens in the config file.
\`\`\`

\`\`\`@card
title: MCP + REST
description: Fetch data from REST APIs or MCP servers — declared in frontmatter.
\`\`\`
`;
    fs.writeFileSync(path.join(projectDir, 'pages', 'home.md'), homePage);

    // Write about page
    const aboutPage = `---
route: /about
title: About
auth: public
---

# About

This project was built with **MDUI** — a Markdown UI framework designed for LLM-driven development.

\`\`\`@button
label: Back to Home
href: /
variant: outline
\`\`\`
`;
    fs.writeFileSync(path.join(projectDir, 'pages', 'about.md'), aboutPage);

    // Write navbar component
    const navbar = `\`\`\`@nav
brand: ${projectName}
items:
  - label: Home
    href: /
  - label: About
    href: /about
\`\`\`
`;
    fs.writeFileSync(path.join(projectDir, 'components', 'navbar.md'), navbar);

    // Write footer component
    const footer = `---

*Built with [MDUI](https://github.com/your-org/mdui) — Markdown UI for LLM-driven apps.*
`;
    fs.writeFileSync(path.join(projectDir, 'components', 'footer.md'), footer);

    console.log('');
    console.log(`  ✓ Created MDUI project: ${projectName}/`);
    console.log('');
    console.log(`    ${projectName}/`);
    console.log(`    ├── mdui.config.yaml`);
    console.log(`    ├── pages/`);
    console.log(`    │   ├── home.md`);
    console.log(`    │   └── about.md`);
    console.log(`    └── components/`);
    console.log(`        ├── navbar.md`);
    console.log(`        └── footer.md`);
    console.log('');
    console.log(`  To start:`);
    console.log(`    cd ${projectName}`);
    console.log(`    npx mdui dev`);
    console.log('');
  });

// ── mdui validate ──────────────────────────────────────────────────

program
  .command('validate')
  .description('Validate all .md pages for syntax errors')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .action((opts) => {
    const projectDir = path.resolve(opts.dir);
    const pagesDir = path.join(projectDir, 'pages');

    if (!fs.existsSync(pagesDir)) {
      console.error(`[mdui] No pages directory found in ${projectDir}`);
      process.exit(1);
    }

    let errors = 0;
    let total = 0;

    function validateDir(dir: string) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          validateDir(fullPath);
        } else if (entry.name.endsWith('.md')) {
          total++;
          try {
            const content = fs.readFileSync(fullPath, 'utf-8');
            parsePage(content, fullPath);
            console.log(`  ✓ ${path.relative(projectDir, fullPath)}`);
          } catch (err: any) {
            errors++;
            console.log(
              `  ✗ ${path.relative(projectDir, fullPath)}: ${err.message}`
            );
          }
        }
      }
    }

    console.log(`[mdui] Validating pages...\n`);
    validateDir(pagesDir);
    console.log(`\n  ${total} pages checked, ${errors} errors.`);

    if (errors > 0) process.exit(1);
  });

// ── mdui build ─────────────────────────────────────────────────────

program
  .command('build')
  .description('Build static HTML output')
  .option('-d, --dir <dir>', 'Project directory', '.')
  .option('-o, --out <out>', 'Output directory', 'dist')
  .action(async (opts) => {
    const projectDir = path.resolve(opts.dir);
    const outDir = path.resolve(opts.out);

    if (!fs.existsSync(path.join(projectDir, 'pages'))) {
      console.error(`[mdui] No pages directory found`);
      process.exit(1);
    }

    const { loadConfig } = await import('./config.js');
    const { buildRouteTable, loadComponents } = await import('./router.js');
    const { parsePage: parse } = await import('./parser.js');
    const { renderPage: render } = await import('./renderer.js');

    const config = loadConfig(projectDir);
    const routes = buildRouteTable(path.join(projectDir, 'pages'));
    const components = loadComponents(path.join(projectDir, 'components'));

    fs.mkdirSync(outDir, { recursive: true });

    console.log(`[mdui] Building ${routes.length} pages...\n`);

    for (const route of routes) {
      let content = fs.readFileSync(route.filePath, 'utf-8');

      // Resolve includes
      content = content.replace(
        /\{%\s*include\s+(\w+)\s*%\}/g,
        (_m: string, name: string) => {
          const comp = components.get(name);
          if (!comp) return '';
          const bodyMatch = comp.match(/^---[\s\S]*?---\s*([\s\S]*)$/);
          return bodyMatch ? bodyMatch[1] : comp;
        }
      );

      const parsed = parse(content, route.filePath);
      const html = render(
        parsed.ast,
        {},
        config.theme,
        parsed.frontmatter.title || config.name
      );

      // Write output
      const outPath =
        route.route === '/'
          ? path.join(outDir, 'index.html')
          : path.join(outDir, route.route.slice(1), 'index.html');

      const outFileDir = path.dirname(outPath);
      fs.mkdirSync(outFileDir, { recursive: true });
      fs.writeFileSync(outPath, html);
      console.log(`  ✓ ${route.route} → ${path.relative('.', outPath)}`);
    }

    console.log(`\n  Build complete: ${outDir}/`);
  });

program.parse();

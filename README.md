# MDUI — Markdown UI for LLM-Driven Applications

> Pages are `.md` files. No CSS. No JS. No HTML to write.
> An LLM reads a page, understands it instantly, edits it, and serves it to users.

---

## Vision

MDUI is a **UI framework where every page is a `.md` file** — designed so that AI agents (LLMs) are the primary developers. An agent reads a `.md` file, understands the full page, edits it, and the server renders it for end users in the browser.

**There is no CSS, no JavaScript, no HTML to author.** Styling is reduced to a handful of color/font tokens in one config file. The framework handles all rendering. The LLM only thinks in Markdown + simple YAML blocks.

**The interaction model:** Users interact with the app through an LLM agent. The agent reads data from backends (via REST APIs or MCP tools), writes/updates `.md` pages, and the MDUI server renders them. Login, payments, data entry — all mediated by the agent, secured by tokens.

```
User ←→ LLM Agent ←→ MDUI Server ←→ Backend (REST API or MCP)
                         ↓
                    .md files (the UI)
                         ↓
                    Rendered HTML → Browser
```

---

## Project Structure

```
site/
  pages/
    home.md              ← homepage
    about.md             ← about page
    dashboard.md         ← authenticated page
    blog/[slug].md       ← dynamic route
  components/
    navbar.md            ← reusable fragment
    footer.md
  mdui.config.yaml       ← project config (theme, auth, backends)
```

No `node_modules` to reason about. No build step. One `.md` file = one page.

---

## Core Principles

1. **One file = one page** — An LLM reads one file to understand an entire page.
2. **No CSS** — Styling is a few color/font tokens in config. Components are pre-designed.
3. **No JS to write** — Interactivity is declared in YAML. The runtime handles it.
4. **LLM is the developer** — The syntax is optimized for agents to read/write, not humans with IDEs.
5. **Token-secured** — All agent ↔ server communication uses JWT/API-key auth. Supports login, payments, sensitive data.
6. **Backend-agnostic** — Fetch data via REST APIs **or** MCP tool calls. The page declares what it needs; the server resolves it.

---

## Syntax

### Page Frontmatter

```yaml
---
route: /home
title: Welcome
auth: public
data:
  products: GET /api/products
  user: mcp://myapp/get-current-user
---
```

- **`route`** — URL path. Dynamic segments: `/blog/[slug]`
- **`title`** — Page title
- **`auth`** — `public` | `token` | `role:admin`
- **`data`** — Key-value map. Value is either a REST call (`GET /api/...`) or an MCP tool call (`mcp://server/tool-name`). Data is fetched server-side before rendering.

### Content

Standard Markdown. Renders as content.

```md
# Welcome to Acme

We build tools that make work easier.
```

### Data Binding

Reference fetched data with `{{ }}`:

```md
# Hello, {{ user.name }}

You have {{ user.notifications }} new notifications.
```

### Components

Interactive elements use fenced blocks with `@` tags. The body is simple YAML.

~~~md
```@button
label: Get Started
href: /signup
```

```@button
label: Learn More
href: /about
variant: outline
```
~~~

**Cards with repeat:**

~~~md
```@card { repeat: products }
title: {{ item.name }}
description: {{ item.summary }}
image: {{ item.thumbnail }}
link: /products/{{ item.id }}
```
~~~

**Forms:**

~~~md
```@form
action: POST /api/contact
fields:
  - name: email
    type: email
    label: Your Email
  - name: message
    type: textarea
    label: Message
submit: Send Message
```
~~~

**Tables:**

~~~md
```@table { data: products }
columns:
  - field: name
    label: Product
  - field: price
    label: Price
  - field: stock
    label: In Stock
```
~~~

That's it. No `className`, no `onClick` handlers, no imports, no state management.

### Conditions & Loops

```md
{% if user.isAdmin %}
## Admin Section
Go to the [dashboard](/admin).
{% endif %}

{% for post in posts %}
### {{ post.title }}
{{ post.excerpt }}
{% endfor %}
```

### Includes

```md
{% include navbar %}

# Page Content

{% include footer %}
```

---

## Backend: REST API + MCP

MDUI pages declare data needs in frontmatter. The server resolves them before rendering.

### REST API

```yaml
data:
  products: GET /api/products
  order: POST /api/orders { body: cart }
```

The base URL is set in `mdui.config.yaml`. Headers (including auth tokens) are injected automatically.

### MCP Tool Calls

Pages can also fetch data via [Model Context Protocol](https://modelcontextprotocol.io/) — the same protocol LLMs already use for tool calls:

```yaml
data:
  user: mcp://myapp/get-user { id: "{{ route.userId }}" }
  analytics: mcp://myapp/get-dashboard-stats
```

In config, you register MCP servers:

```yaml
# mdui.config.yaml
mcp:
  myapp:
    transport: stdio
    command: node server.js
  payments:
    transport: sse
    url: https://payments.acme.com/mcp
```

This means your backend can be a **single MCP server** — the same one your LLM agent already talks to. No need to build a separate REST API layer if you don't want one.

### Form Actions

Forms can submit to REST or MCP:

~~~md
```@form
action: POST /api/contact
fields:
  - name: email
    type: email
    label: Email
submit: Send
```

```@form
action: mcp://myapp/submit-contact
fields:
  - name: email
    type: email
    label: Email
submit: Send
```
~~~

---

## Security: Token-Based Auth

Since MDUI apps may handle login, payments, and sensitive data — and since LLM agents are the intermediary — security is critical.

### How It Works

1. **Agent authenticates** with the MDUI server using a **JWT or API key** via the `Authorization` header.
2. **The MDUI server validates the token** on every request (page render, data fetch, form submit).
3. **Page-level access control** — each page declares its auth requirement:
   ```yaml
   auth: public          # anyone
   auth: token           # valid token required
   auth: role:admin      # token + role claim
   ```
4. **Backend calls carry the token** — when the server fetches data (REST or MCP), it forwards the user's token so the backend can enforce its own auth.

### Token Flow

```
LLM Agent                    MDUI Server                 Backend
   │                              │                          │
   │── GET /dashboard ───────────→│                          │
   │   Authorization: Bearer xxx  │                          │
   │                              │── verify JWT ──→ valid   │
   │                              │── GET /api/data ────────→│
   │                              │   Authorization: Bearer  │
   │                              │←── { data } ────────────│
   │←── rendered HTML ───────────│                          │
```

### Config

```yaml
# mdui.config.yaml
auth:
  secret: env:JWT_SECRET
  issuer: acme-app
  token_header: Authorization
  login_redirect: /login
```

### Login Page Example

```md
---
route: /login
title: Sign In
auth: public
---

# Sign In

```@form
action: POST /api/auth/login
fields:
  - name: email
    type: email
    label: Email
  - name: password
    type: password
    label: Password
submit: Sign In
on_success: set-token + redirect:/dashboard
on_error: show:error
```
```

The `set-token` action stores the JWT returned by `/api/auth/login` and uses it for subsequent requests.

---

## Configuration

**`mdui.config.yaml`**

```yaml
name: My App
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

api:
  base: https://api.acme.com

mcp:
  myapp:
    transport: stdio
    command: node mcp-server.js

auth:
  secret: env:JWT_SECRET
  login_redirect: /login
```

That's the entire styling system. `primary`, `background`, `font`, `radius` — the framework applies these tokens to all components automatically. No CSS files. No utility classes. The LLM never thinks about styling.

---

## Built-in Components

| Tag | Purpose |
|-----|---------|
| `@button` | Actions and links |
| `@card` | Content container |
| `@form` | Data input |
| `@table` | Tabular data |
| `@alert` | Status messages |
| `@modal` | Dialogs |
| `@tabs` | Tabbed content |
| `@nav` | Navigation |
| `@list` | Styled lists |
| `@image` | Images |
| `@badge` | Labels/indicators |

All components are pre-styled using the theme tokens. No per-component styling needed.

---

## LLM API

The MDUI server exposes an API for agents to read/write the site programmatically:

```
GET    /api/mdui/pages              → list all pages
GET    /api/mdui/pages/home         → read home.md
PUT    /api/mdui/pages/home         → overwrite home.md
PATCH  /api/mdui/pages/home         → partial update
DELETE /api/mdui/pages/home         → delete page
GET    /api/mdui/config             → read config
```

All endpoints require a valid agent token (`Authorization: Bearer <agent-token>`).

---

## Architecture

```
┌──────────────────────────────────────────────────────┐
│                    MDUI Server                        │
│                                                      │
│  Request → Router → Auth Check → Load .md            │
│                                    │                 │
│                              Parse frontmatter       │
│                                    │                 │
│                         Resolve data (REST / MCP)    │
│                                    │                 │
│                              Parse Markdown + blocks │
│                                    │                 │
│                              Bind {{ data }}         │
│                                    │                 │
│                              Evaluate {% logic %}    │
│                                    │                 │
│                              Render → HTML           │
│                                    │                 │
│                              Apply theme tokens      │
│                                    │                 │
│                              Respond to browser      │
└──────────────────────────────────────────────────────┘
```

---

## CLI

```bash
npx mdui init my-site        # scaffold a new project
npx mdui dev                  # start dev server with hot reload
npx mdui build                # generate static HTML
npx mdui validate             # lint .md pages for errors
```

---

## Example: Full Page

**`pages/home.md`**

```md
---
route: /
title: Acme — Home
auth: public
data:
  featured: GET /api/featured-products
  testimonials: mcp://myapp/get-testimonials
---

{% include navbar %}

# Welcome to Acme

We build incredible products that solve real problems.

```@button
label: Get Started Free
href: /signup
```

```@button
label: Learn More
href: /about
variant: outline
```

---

## Featured Products

```@card { repeat: featured }
title: {{ item.name }}
description: {{ item.tagline }}
image: {{ item.image }}
link: /products/{{ item.slug }}
```

---

## What Customers Say

{% for t in testimonials %}
> "{{ t.quote }}"
> — **{{ t.author }}**, {{ t.company }}

{% endfor %}

---

```@form
action: POST /api/newsletter
fields:
  - name: email
    type: email
    label: Get updates in your inbox
submit: Subscribe
```

{% include footer %}
```

One file. An LLM reads it, understands everything, edits anything. No build step. No CSS. No JS.

---

## Why This Wins

| | React/Next.js | MDUI |
|--|---------------|------|
| **Files per page** | 5-15+ | **1** |
| **Tokens to represent** | 2,000-10,000+ | **200-500** |
| **Syntax** | JSX + JS + CSS + APIs | **Markdown + YAML** |
| **Styling** | CSS modules, Tailwind, etc. | **6 color tokens in config** |
| **Backend integration** | Custom fetch logic, hooks | **Declare in frontmatter** |
| **LLM learning curve** | Hooks, TS, routing, state | **Markdown + `@` blocks** |
| **Security model** | Framework-specific | **JWT tokens, page-level auth** |
| **MCP support** | None | **Native** |

---

## Roadmap

- [x] Define syntax specification
- [x] Define architecture
- [x] Define security model
- [x] Define MCP integration
- [ ] Build MDUI parser (Markdown + `@` blocks → AST)
- [ ] Build template engine (`{{ }}` bindings, `{% %}` logic)
- [ ] Build server-side renderer (AST → HTML)
- [ ] Build HTTP server with routing + token auth
- [ ] Build MCP client for backend calls
- [ ] Build REST data fetcher
- [ ] Implement built-in components (button, card, form, table, etc.)
- [ ] Build CLI (`init`, `dev`, `build`)
- [ ] Build LLM API endpoints
- [ ] Build example site
- [ ] Publish to npm

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Parser** | `unified` / `remark` + custom `@component` plugin |
| **Template** | Custom engine for `{{ }}` and `{% %}` |
| **Server** | Node.js + Express |
| **MCP Client** | `@modelcontextprotocol/sdk` |
| **Auth** | `jsonwebtoken` (JWT) |
| **CLI** | `commander` + `chokidar` |

---

## License

MIT

---

*If an LLM can't read and edit your frontend in one glance, your framework is too complex.*

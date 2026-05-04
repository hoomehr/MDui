---
route: /
title: MDUI Example — Home
auth: public
---

{% include navbar %}

```@hero
title: MDUI
subtitle: A Markdown UI framework built for LLM-driven applications. No CSS. No JS. No HTML. Just .md files.
cta:
  label: Get Started
  href: /about
```

```@divider
label: How It Works
```

```@card
title: Write Markdown
description: Every page is a single .md file with YAML frontmatter. LLMs read and write them instantly.
```

```@card
title: Declare Data
description: Need backend data? Declare it in frontmatter — REST APIs or MCP tool calls.
```

```@card
title: Ship It
description: The MDUI server renders your .md pages into beautiful HTML. No build step.
```

```@divider
label: Quick Example
```

A page is just a `.md` file:

```@code
title: pages/dashboard.md
language: markdown
code: |
  ---
  route: /dashboard
  title: Dashboard
  auth: token
  data:
    stats: GET /api/stats
    user: mcp://myapp/get-user
  ---

  # Hello, {{ user.name }}

  You have {{ stats.notifications }} notifications.
```

---

```@button
label: View All Components
href: /components
```

```@button
label: About MDUI
href: /about
variant: outline
```

---

```@alert
variant: info
message: This example site is running on the MDUI dev server. Edit any .md file and the page reloads automatically.
```

{% include footer %}

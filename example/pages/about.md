---
route: /about
title: About MDUI
auth: public
---

{% include navbar %}

# About MDUI

MDUI is a **Markdown-Driven UI Framework** designed for a world where AI agents build and maintain web applications.

## Why MDUI?

Traditional web frameworks require hundreds of files — components, stylesheets, hooks, type definitions, build configs. An LLM must parse thousands of tokens just to understand one page.

**MDUI reduces a page to a single `.md` file.** An agent reads it, understands it, edits it. Done.

---

## Key Design Decisions

```@card
title: No CSS
description: Styling is 10 color tokens in a config file. The framework pre-styles all components. LLMs never think about CSS.
```

```@card
title: No JavaScript to Write
description: Interactive elements (forms, buttons, tabs) are YAML blocks. The runtime handles client behavior.
```

```@card
title: MCP-Native
description: Backend data can come from MCP tool calls — the same protocol LLMs already use. Or REST APIs. Your choice.
```

```@card
title: Token-Secured
description: JWT-based auth on every request. Pages declare their access level. Login, payments, sensitive data — all secured.
```

---

```@button
label: Back to Home
href: /
variant: outline
```

{% include footer %}

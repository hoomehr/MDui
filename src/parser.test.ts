import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parsePage, parseDataSource } from './parser.js';

describe('parsePage', () => {
  it('should parse frontmatter', () => {
    const content = `---
route: /test
title: Test Page
auth: public
---

# Hello World
`;
    const result = parsePage(content, 'test.md');
    assert.strictEqual(result.frontmatter.route, '/test');
    assert.strictEqual(result.frontmatter.title, 'Test Page');
    assert.strictEqual(result.frontmatter.auth, 'public');
  });

  it('should parse markdown content', () => {
    const content = `---
title: Test
---

# Hello

Some paragraph text.
`;
    const result = parsePage(content, 'test.md');
    assert.ok(result.ast.length > 0);
    assert.strictEqual(result.ast[0].type, 'markdown');
  });

  it('should parse component blocks', () => {
    const content = `---
title: Test
---

\`\`\`@button
label: Click Me
href: /action
variant: primary
\`\`\`
`;
    const result = parsePage(content, 'test.md');
    const componentNode = result.ast.find((n) => n.type === 'component');
    assert.ok(componentNode);
    if (componentNode?.type === 'component') {
      assert.strictEqual(componentNode.tag, 'button');
      assert.strictEqual(componentNode.props.label, 'Click Me');
      assert.strictEqual(componentNode.props.href, '/action');
      assert.strictEqual(componentNode.props.variant, 'primary');
    }
  });

  it('should parse multiple components', () => {
    const content = `---
title: Test
---

\`\`\`@card
title: Card One
description: First card
\`\`\`

\`\`\`@card
title: Card Two
description: Second card
\`\`\`
`;
    const result = parsePage(content, 'test.md');
    const components = result.ast.filter((n) => n.type === 'component');
    assert.strictEqual(components.length, 2);
  });

  it('should parse conditional blocks', () => {
    const content = `---
title: Test
---

{% if user.loggedIn %}
# Welcome back
{% else %}
# Please log in
{% endif %}
`;
    const result = parsePage(content, 'test.md');
    const conditional = result.ast.find((n) => n.type === 'conditional');
    assert.ok(conditional);
    if (conditional?.type === 'conditional') {
      assert.strictEqual(conditional.condition, 'user.loggedIn');
      assert.ok(conditional.trueBranch.length > 0);
      assert.ok(conditional.falseBranch.length > 0);
    }
  });

  it('should parse loop blocks', () => {
    const content = `---
title: Test
---

{% for item in products %}
- {{ item.name }}
{% endfor %}
`;
    const result = parsePage(content, 'test.md');
    const loop = result.ast.find((n) => n.type === 'loop');
    assert.ok(loop);
    if (loop?.type === 'loop') {
      assert.strictEqual(loop.variable, 'item');
      assert.strictEqual(loop.collection, 'products');
      assert.ok(loop.body.length > 0);
    }
  });

  it('should parse include blocks', () => {
    const content = `---
title: Test
---

{% include navbar %}

# Content
`;
    const result = parsePage(content, 'test.md');
    const include = result.ast.find((n) => n.type === 'include');
    assert.ok(include);
    if (include?.type === 'include') {
      assert.strictEqual(include.component, 'navbar');
    }
  });

  it('should parse component modifiers', () => {
    const content = `---
title: Test
---

\`\`\`@table { data: products }
columns:
  - field: name
    label: Name
\`\`\`
`;
    const result = parsePage(content, 'test.md');
    const component = result.ast.find((n) => n.type === 'component');
    assert.ok(component);
    if (component?.type === 'component') {
      assert.strictEqual(component.tag, 'table');
      assert.strictEqual(component.props._dataSource, 'products');
    }
  });
});

describe('parseDataSource', () => {
  it('should parse GET REST source', () => {
    const source = parseDataSource('GET /api/products');
    assert.strictEqual(source.type, 'rest');
    assert.strictEqual(source.method, 'GET');
    assert.strictEqual(source.url, '/api/products');
  });

  it('should parse POST REST source', () => {
    const source = parseDataSource('POST /api/orders');
    assert.strictEqual(source.type, 'rest');
    assert.strictEqual(source.method, 'POST');
    assert.strictEqual(source.url, '/api/orders');
  });

  it('should parse MCP source', () => {
    const source = parseDataSource('mcp://myapp/get-user');
    assert.strictEqual(source.type, 'mcp');
    assert.strictEqual(source.mcpServer, 'myapp');
    assert.strictEqual(source.mcpTool, 'get-user');
  });

  it('should default to GET for bare URLs', () => {
    const source = parseDataSource('/api/data');
    assert.strictEqual(source.type, 'rest');
    assert.strictEqual(source.method, 'GET');
    assert.strictEqual(source.url, '/api/data');
  });
});

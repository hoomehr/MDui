import matter from 'gray-matter';
import type {
  PageFrontmatter,
  ParsedPage,
  MduiNode,
  MarkdownNode,
  ComponentNode,
  ConditionalNode,
  LoopNode,
  IncludeNode,
} from './types.js';
import yaml from 'js-yaml';

/**
 * Parse a .md file into a structured AST with frontmatter, markdown, components, logic.
 */
export function parsePage(content: string, filePath: string): ParsedPage {
  const { data, content: body } = matter(content);
  const frontmatter = data as PageFrontmatter;
  const ast = parseBody(body);

  return { frontmatter, ast, raw: content, filePath };
}

/**
 * Parse the body of a page (after frontmatter) into an array of AST nodes.
 */
function parseBody(body: string): MduiNode[] {
  const nodes: MduiNode[] = [];
  let remaining = body;

  while (remaining.length > 0) {
    // Try to match {% if ... %}
    const ifMatch = remaining.match(
      /^([\s\S]*?)\{%\s*if\s+([\s\S]*?)\s*%\}/
    );

    // Try to match {% for ... in ... %}
    const forMatch = remaining.match(
      /^([\s\S]*?)\{%\s*for\s+(\w+)\s+in\s+(\w[\w.]*)\s*%\}/
    );

    // Try to match {% include ... %}
    const includeMatch = remaining.match(
      /^([\s\S]*?)\{%\s*include\s+(\w+)\s*%\}/
    );

    // Try to match ```@component blocks
    const componentMatch = remaining.match(
      /^([\s\S]*?)```@(\w+)(?:\s*\{([^}]*)\})?\s*\n([\s\S]*?)```/
    );

    // Find the earliest match
    type MatchInfo = { index: number; type: string; match: RegExpMatchArray };
    const candidates: MatchInfo[] = [];

    if (ifMatch && ifMatch[1] !== undefined) {
      candidates.push({
        index: ifMatch[1].length,
        type: 'if',
        match: ifMatch,
      });
    }
    if (forMatch && forMatch[1] !== undefined) {
      candidates.push({
        index: forMatch[1].length,
        type: 'for',
        match: forMatch,
      });
    }
    if (includeMatch && includeMatch[1] !== undefined) {
      candidates.push({
        index: includeMatch[1].length,
        type: 'include',
        match: includeMatch,
      });
    }
    if (componentMatch && componentMatch[1] !== undefined) {
      candidates.push({
        index: componentMatch[1].length,
        type: 'component',
        match: componentMatch,
      });
    }

    if (candidates.length === 0) {
      // No more special blocks, rest is markdown
      const trimmed = remaining.trim();
      if (trimmed) {
        nodes.push({ type: 'markdown', content: trimmed });
      }
      break;
    }

    // Pick the earliest match
    candidates.sort((a, b) => a.index - b.index);
    const earliest = candidates[0];

    // Push any leading markdown
    const leading = earliest.match[1]!.trim();
    if (leading) {
      nodes.push({ type: 'markdown', content: leading });
    }

    if (earliest.type === 'component') {
      const [fullMatch, , tag, modifiers, propsRaw] = earliest.match;
      const node = parseComponentBlock(tag!, modifiers || '', propsRaw || '');
      nodes.push(node);
      remaining = remaining.slice(
        earliest.index + fullMatch!.length - earliest.match[1]!.length
      );
    } else if (earliest.type === 'if') {
      const condition = earliest.match[2]!;
      const afterOpen = remaining.slice(
        earliest.index + earliest.match[0]!.length - earliest.match[1]!.length
      );
      const { trueBranch, falseBranch, consumed } =
        parseConditionalBody(afterOpen);
      const node: ConditionalNode = {
        type: 'conditional',
        condition,
        trueBranch,
        falseBranch,
      };
      nodes.push(node);
      remaining = afterOpen.slice(consumed);
    } else if (earliest.type === 'for') {
      const variable = earliest.match[2]!;
      const collection = earliest.match[3]!;
      const afterOpen = remaining.slice(
        earliest.index + earliest.match[0]!.length - earliest.match[1]!.length
      );
      const { body: loopBody, consumed } = parseLoopBody(afterOpen);
      const node: LoopNode = {
        type: 'loop',
        variable,
        collection,
        body: loopBody,
      };
      nodes.push(node);
      remaining = afterOpen.slice(consumed);
    } else if (earliest.type === 'include') {
      const component = earliest.match[2]!;
      const node: IncludeNode = { type: 'include', component };
      nodes.push(node);
      remaining = remaining.slice(
        earliest.index + earliest.match[0]!.length - earliest.match[1]!.length
      );
    }
  }

  return nodes;
}

/**
 * Parse a ```@component block's YAML props.
 */
function parseComponentBlock(
  tag: string,
  modifiers: string,
  propsRaw: string
): ComponentNode {
  let props: Record<string, any> = {};
  try {
    props = (yaml.load(propsRaw) as Record<string, any>) || {};
  } catch {
    // If YAML parsing fails, store raw content
    props = { _raw: propsRaw };
  }

  const node: ComponentNode = { type: 'component', tag, props };

  // Parse modifiers like { repeat: products } or { data: products }
  if (modifiers) {
    const repeatMatch = modifiers.match(/repeat:\s*(\w[\w.]*)/);
    const dataMatch = modifiers.match(/data:\s*(\w[\w.]*)/);
    if (repeatMatch) {
      node.repeat = { collection: repeatMatch[1] };
    }
    if (dataMatch) {
      node.props._dataSource = dataMatch[1];
    }
  }

  return node;
}

/**
 * Parse the body of an {% if %} block, finding {% else %} and {% endif %}.
 */
function parseConditionalBody(content: string): {
  trueBranch: MduiNode[];
  falseBranch: MduiNode[];
  consumed: number;
} {
  let depth = 1;
  let i = 0;
  let elseIndex = -1;
  let endIndex = -1;

  while (i < content.length && depth > 0) {
    const ifOpen = content.indexOf('{%', i);
    if (ifOpen === -1) break;

    const tagEnd = content.indexOf('%}', ifOpen);
    if (tagEnd === -1) break;

    const tagContent = content.slice(ifOpen + 2, tagEnd).trim();

    if (tagContent.startsWith('if ')) {
      depth++;
    } else if (tagContent === 'endif') {
      depth--;
      if (depth === 0) {
        endIndex = tagEnd + 2;
        break;
      }
    } else if (tagContent === 'else' && depth === 1) {
      elseIndex = ifOpen;
    }

    i = tagEnd + 2;
  }

  if (endIndex === -1) {
    // Malformed: treat rest as true branch
    return {
      trueBranch: parseBody(content),
      falseBranch: [],
      consumed: content.length,
    };
  }

  let truePart: string;
  let falsePart: string;

  if (elseIndex !== -1) {
    truePart = content.slice(0, elseIndex);
    const elseTagEnd = content.indexOf('%}', elseIndex) + 2;
    falsePart = content.slice(elseTagEnd, endIndex - '{%endif%}'.length);
    // Find the actual endif tag start
    const endifTagStart = content.lastIndexOf('{%', endIndex);
    falsePart = content.slice(elseTagEnd, endifTagStart);
  } else {
    const endifTagStart = content.lastIndexOf('{%', endIndex);
    truePart = content.slice(0, endifTagStart);
    falsePart = '';
  }

  return {
    trueBranch: parseBody(truePart),
    falseBranch: falsePart ? parseBody(falsePart) : [],
    consumed: endIndex,
  };
}

/**
 * Parse the body of a {% for %} block, finding {% endfor %}.
 */
function parseLoopBody(content: string): {
  body: MduiNode[];
  consumed: number;
} {
  let depth = 1;
  let i = 0;
  let endIndex = -1;

  while (i < content.length && depth > 0) {
    const tagOpen = content.indexOf('{%', i);
    if (tagOpen === -1) break;

    const tagEnd = content.indexOf('%}', tagOpen);
    if (tagEnd === -1) break;

    const tagContent = content.slice(tagOpen + 2, tagEnd).trim();

    if (tagContent.startsWith('for ')) {
      depth++;
    } else if (tagContent === 'endfor') {
      depth--;
      if (depth === 0) {
        endIndex = tagEnd + 2;
        break;
      }
    }

    i = tagEnd + 2;
  }

  if (endIndex === -1) {
    return { body: parseBody(content), consumed: content.length };
  }

  const endforTagStart = content.lastIndexOf('{%', endIndex);
  const bodyContent = content.slice(0, endforTagStart);

  return {
    body: parseBody(bodyContent),
    consumed: endIndex,
  };
}

/**
 * Parse a data source string from frontmatter into a structured DataSource.
 * Formats:
 *   "GET /api/products"
 *   "POST /api/orders { body: cart }"
 *   "mcp://server/tool-name"
 *   "mcp://server/tool-name { id: \"123\" }"
 */
export function parseDataSource(
  value: string
): import('./types.js').DataSource {
  // MCP format: mcp://server/tool
  const mcpMatch = value.match(
    /^mcp:\/\/(\w+)\/([\w-]+)(?:\s*\{(.*)\})?$/
  );
  if (mcpMatch) {
    let params: Record<string, string> = {};
    if (mcpMatch[3]) {
      try {
        params = yaml.load(`{${mcpMatch[3]}}`) as Record<string, string>;
      } catch {
        // ignore parse errors
      }
    }
    return {
      type: 'mcp',
      mcpServer: mcpMatch[1],
      mcpTool: mcpMatch[2],
      params,
    };
  }

  // REST format: METHOD /path
  const restMatch = value.match(
    /^(GET|POST|PUT|PATCH|DELETE)\s+(\/\S+)(?:\s*\{(.*)\})?$/
  );
  if (restMatch) {
    let params: Record<string, string> = {};
    if (restMatch[3]) {
      try {
        params = yaml.load(`{${restMatch[3]}}`) as Record<string, string>;
      } catch {
        // ignore
      }
    }
    return {
      type: 'rest',
      method: restMatch[1],
      url: restMatch[2],
      params,
    };
  }

  // Default: GET request
  return { type: 'rest', method: 'GET', url: value };
}

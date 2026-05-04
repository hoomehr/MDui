/**
 * Template engine for MDUI.
 * Handles {{ variable }} data binding and {% if/for/include %} logic.
 */

/**
 * Resolve {{ variable.path }} expressions in a string against a data context.
 */
export function bindData(template: string, data: Record<string, any>): string {
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_match, path: string) => {
    const value = resolvePath(data, path);
    if (value === undefined || value === null) return '';
    return String(value);
  });
}

/**
 * Resolve a dotted path like "user.name" against a data object.
 */
export function resolvePath(data: Record<string, any>, path: string): any {
  const parts = path.split('.');
  let current: any = data;
  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }
  return current;
}

/**
 * Evaluate a simple condition string against data.
 * Supports: variable, variable.path, variable == "value", variable != "value",
 * variable.length == 0, !variable
 */
export function evaluateCondition(
  condition: string,
  data: Record<string, any>
): boolean {
  const trimmed = condition.trim();

  // Compound: condition && condition
  const andIndex = trimmed.indexOf(' && ');
  if (andIndex !== -1) {
    const left = trimmed.slice(0, andIndex);
    const right = trimmed.slice(andIndex + 4);
    return evaluateCondition(left, data) && evaluateCondition(right, data);
  }

  // Compound: condition || condition
  const orIndex = trimmed.indexOf(' || ');
  if (orIndex !== -1) {
    const left = trimmed.slice(0, orIndex);
    const right = trimmed.slice(orIndex + 4);
    return evaluateCondition(left, data) || evaluateCondition(right, data);
  }

  // Negation: !variable
  if (trimmed.startsWith('!')) {
    const inner = trimmed.slice(1).trim();
    return !evaluateCondition(inner, data);
  }

  // Greater than or equal: variable >= value
  const gteMatch = trimmed.match(/^([\w.]+)\s*>=\s*(.+)$/);
  if (gteMatch) {
    const left = resolvePath(data, gteMatch[1]);
    const right = parseValue(gteMatch[2]);
    return left >= right;
  }

  // Less than or equal: variable <= value
  const lteMatch = trimmed.match(/^([\w.]+)\s*<=\s*(.+)$/);
  if (lteMatch) {
    const left = resolvePath(data, lteMatch[1]);
    const right = parseValue(lteMatch[2]);
    return left <= right;
  }

  // Equality: variable == value
  const eqMatch = trimmed.match(/^([\w.]+)\s*==\s*(.+)$/);
  if (eqMatch) {
    const left = resolvePath(data, eqMatch[1]);
    const right = parseValue(eqMatch[2]);
    return left == right;
  }

  // Inequality: variable != value
  const neqMatch = trimmed.match(/^([\w.]+)\s*!=\s*(.+)$/);
  if (neqMatch) {
    const left = resolvePath(data, neqMatch[1]);
    const right = parseValue(neqMatch[2]);
    return left != right;
  }

  // Greater than: variable > value
  const gtMatch = trimmed.match(/^([\w.]+)\s*>\s*(.+)$/);
  if (gtMatch) {
    const left = resolvePath(data, gtMatch[1]);
    const right = parseValue(gtMatch[2]);
    return left > right;
  }

  // Less than: variable < value
  const ltMatch = trimmed.match(/^([\w.]+)\s*<\s*(.+)$/);
  if (ltMatch) {
    const left = resolvePath(data, ltMatch[1]);
    const right = parseValue(ltMatch[2]);
    return left < right;
  }

  // Truthy check: variable
  const value = resolvePath(data, trimmed);
  return !!value;
}

/**
 * Parse a raw value from a condition (number, string, boolean).
 */
function parseValue(raw: string): any {
  const trimmed = raw.trim();

  // Quoted string
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  // Number
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }

  // Boolean
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;

  return trimmed;
}

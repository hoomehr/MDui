import { describe, it } from 'node:test';
import assert from 'node:assert';
import { bindData, resolvePath, evaluateCondition } from './template.js';

describe('bindData', () => {
  it('should replace simple variables', () => {
    const result = bindData('Hello {{ name }}!', { name: 'World' });
    assert.strictEqual(result, 'Hello World!');
  });

  it('should replace nested variables', () => {
    const result = bindData('Hi {{ user.name }}', {
      user: { name: 'Alice' },
    });
    assert.strictEqual(result, 'Hi Alice');
  });

  it('should replace missing variables with empty string', () => {
    const result = bindData('Hello {{ missing }}!', {});
    assert.strictEqual(result, 'Hello !');
  });

  it('should handle multiple variables', () => {
    const result = bindData('{{ first }} {{ last }}', {
      first: 'John',
      last: 'Doe',
    });
    assert.strictEqual(result, 'John Doe');
  });

  it('should handle number values', () => {
    const result = bindData('Count: {{ count }}', { count: 42 });
    assert.strictEqual(result, 'Count: 42');
  });
});

describe('resolvePath', () => {
  it('should resolve simple keys', () => {
    assert.strictEqual(resolvePath({ name: 'test' }, 'name'), 'test');
  });

  it('should resolve nested keys', () => {
    const data = { user: { profile: { name: 'Alice' } } };
    assert.strictEqual(resolvePath(data, 'user.profile.name'), 'Alice');
  });

  it('should return undefined for missing paths', () => {
    assert.strictEqual(resolvePath({}, 'missing.path'), undefined);
  });
});

describe('evaluateCondition', () => {
  it('should evaluate truthy values', () => {
    assert.strictEqual(evaluateCondition('name', { name: 'Alice' }), true);
  });

  it('should evaluate falsy values', () => {
    assert.strictEqual(evaluateCondition('name', { name: '' }), false);
    assert.strictEqual(evaluateCondition('name', {}), false);
  });

  it('should evaluate negation', () => {
    assert.strictEqual(evaluateCondition('!name', {}), true);
    assert.strictEqual(evaluateCondition('!name', { name: 'Alice' }), false);
  });

  it('should evaluate equality', () => {
    assert.strictEqual(
      evaluateCondition('role == "admin"', { role: 'admin' }),
      true
    );
    assert.strictEqual(
      evaluateCondition('role == "admin"', { role: 'user' }),
      false
    );
  });

  it('should evaluate inequality', () => {
    assert.strictEqual(
      evaluateCondition('role != "admin"', { role: 'user' }),
      true
    );
  });

  it('should evaluate greater than', () => {
    assert.strictEqual(evaluateCondition('count > 5', { count: 10 }), true);
    assert.strictEqual(evaluateCondition('count > 5', { count: 3 }), false);
  });

  it('should evaluate less than', () => {
    assert.strictEqual(evaluateCondition('count < 5', { count: 3 }), true);
    assert.strictEqual(evaluateCondition('count < 5', { count: 10 }), false);
  });

  it('should evaluate greater than or equal', () => {
    assert.strictEqual(evaluateCondition('count >= 5', { count: 5 }), true);
    assert.strictEqual(evaluateCondition('count >= 5', { count: 4 }), false);
  });

  it('should evaluate less than or equal', () => {
    assert.strictEqual(evaluateCondition('count <= 5', { count: 5 }), true);
    assert.strictEqual(evaluateCondition('count <= 5', { count: 6 }), false);
  });

  it('should evaluate compound AND', () => {
    assert.strictEqual(
      evaluateCondition('loggedIn && isAdmin', {
        loggedIn: true,
        isAdmin: true,
      }),
      true
    );
    assert.strictEqual(
      evaluateCondition('loggedIn && isAdmin', {
        loggedIn: true,
        isAdmin: false,
      }),
      false
    );
  });

  it('should evaluate compound OR', () => {
    assert.strictEqual(
      evaluateCondition('isAdmin || isMod', {
        isAdmin: false,
        isMod: true,
      }),
      true
    );
    assert.strictEqual(
      evaluateCondition('isAdmin || isMod', {
        isAdmin: false,
        isMod: false,
      }),
      false
    );
  });

  it('should handle nested paths', () => {
    assert.strictEqual(
      evaluateCondition('user.role == "admin"', {
        user: { role: 'admin' },
      }),
      true
    );
  });
});

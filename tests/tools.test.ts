import { describe, it, expect } from 'vitest';
import { ToolRegistry } from '../src/tools/registry.js';

describe('ToolRegistry', () => {
  it('should register and list tools', () => {
    const registry = new ToolRegistry();
    registry.register('test_tool', 'A test tool', { type: 'object' }, () => 'result');

    expect(registry.listTools()).toContain('test_tool');
  });

  it('should execute tool', async () => {
    const registry = new ToolRegistry();
    registry.register('add', 'Add two numbers', {
      type: 'object',
      properties: { a: { type: 'number' }, b: { type: 'number' } },
    }, (args) => (args.a as number) + (args.b as number));

    const result = await registry.execute('add', { a: 1, b: 2 });
    expect(result).toBe(3);
  });

  it('should throw error for unknown tool', async () => {
    const registry = new ToolRegistry();
    await expect(registry.execute('unknown', {})).rejects.toThrow('Unknown tool');
  });

  it('should get tool definitions', () => {
    const registry = new ToolRegistry();
    registry.register('tool1', 'Tool 1', { type: 'object' }, () => {}, true);
    registry.register('tool2', 'Tool 2', { type: 'object' }, () => {});

    const defs = registry.getDefinitions();
    expect(defs).toHaveLength(2);
    expect(defs[0].isConcurrencySafe).toBe(true);
    expect(defs[1].isConcurrencySafe).toBe(false);
  });
});

import { describe, it, expect } from 'vitest';
import { getDefaultConfig } from '../src/config/loader.js';

describe('Config', () => {
  it('should return default config', () => {
    const config = getDefaultConfig();

    expect(config).toHaveProperty('llm');
    expect(config).toHaveProperty('agent');
    expect(config).toHaveProperty('web');
    expect(config).toHaveProperty('tools');
    expect(config).toHaveProperty('permissions');
    expect(config).toHaveProperty('memory');
    expect(config).toHaveProperty('logging');
  });

  it('should have default LLM config', () => {
    const config = getDefaultConfig();

    expect(config.llm.provider).toBeDefined();
    expect(config.llm.model).toBeDefined();
    expect(config.llm.maxTokens).toBeGreaterThan(0);
    expect(config.llm.temperature).toBeGreaterThanOrEqual(0);
    expect(config.llm.temperature).toBeLessThanOrEqual(2);
  });

  it('should have default web config', () => {
    const config = getDefaultConfig();

    expect(config.web.port).toBeGreaterThan(0);
    expect(config.web.host).toBeDefined();
  });
});

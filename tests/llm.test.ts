import { describe, it, expect, vi } from 'vitest';
import { createLLMClient } from '../src/llm/factory.js';
import { DeepSeekClient } from '../src/llm/providers/deepseek.js';
import { OpenAIClient } from '../src/llm/providers/openai.js';
import { AnthropicClient } from '../src/llm/providers/anthropic.js';
import { LocalClient } from '../src/llm/providers/local.js';

describe('LLM Factory', () => {
  it('should create DeepSeek client', () => {
    const client = createLLMClient({
      provider: 'deepseek',
      model: 'deepseek-chat',
      apiKey: 'test-key',
    });
    expect(client).toBeInstanceOf(DeepSeekClient);
  });

  it('should create OpenAI client', () => {
    const client = createLLMClient({
      provider: 'openai',
      model: 'gpt-4o',
      apiKey: 'test-key',
    });
    expect(client).toBeInstanceOf(OpenAIClient);
  });

  it('should create Anthropic client', () => {
    const client = createLLMClient({
      provider: 'anthropic',
      model: 'claude-sonnet-4-20250514',
      apiKey: 'test-key',
    });
    expect(client).toBeInstanceOf(AnthropicClient);
  });

  it('should create Local client', () => {
    const client = createLLMClient({
      provider: 'local',
      model: 'llama2',
      apiKey: 'test-key',
      baseUrl: 'http://localhost:11434',
    });
    expect(client).toBeInstanceOf(LocalClient);
  });

  it('should throw error for unknown provider', () => {
    expect(() =>
      createLLMClient({
        provider: 'unknown',
        model: 'test',
        apiKey: 'test',
      })
    ).toThrow('Unknown provider');
  });
});

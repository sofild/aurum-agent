import { LLMClient } from './client.js';
import { AnthropicClient } from './providers/anthropic.js';
import { OpenAIClient } from './providers/openai.js';
import { DeepSeekClient } from './providers/deepseek.js';
import { LocalClient } from './providers/local.js';
import type { AgentConfig } from '../types/index.js';

export function createLLMClient(config: AgentConfig): LLMClient {
  const provider = (config.provider || 'deepseek').toLowerCase();

  const providers: Record<string, new (config: AgentConfig) => LLMClient> = {
    anthropic: AnthropicClient,
    openai: OpenAIClient,
    azure: OpenAIClient,
    deepseek: DeepSeekClient,
    local: LocalClient,
  };

  const ClientClass = providers[provider];
  if (!ClientClass) {
    throw new Error(
      `Unknown provider: ${provider}. Supported: ${Object.keys(providers).join(', ')}`
    );
  }

  const client = new ClientClass(config);

  if (!client.validateConfig()) {
    throw new Error(`Invalid configuration for provider: ${provider}`);
  }

  return client;
}

import type { Message, LLMResponse, ToolDefinition } from '../types/index.js';

export abstract class LLMClient {
  protected config: {
    model: string;
    apiKey: string;
    baseUrl?: string;
    maxTokens?: number;
    temperature?: number;
  };

  constructor(config: {
    model: string;
    apiKey: string;
    baseUrl?: string;
    maxTokens?: number;
    temperature?: number;
  }) {
    this.config = config;
  }

  abstract chat(messages: Message[], tools?: ToolDefinition[]): Promise<LLMResponse>;
  abstract chatStream(messages: Message[], tools?: ToolDefinition[]): AsyncGenerator<LLMResponse, void, unknown>;

  validateConfig(): boolean {
    return !!this.config.apiKey;
  }
}

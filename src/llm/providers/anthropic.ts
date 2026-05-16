import Anthropic from '@anthropic-ai/sdk';
import { LLMClient } from '../client.js';
import type { Message, LLMResponse, ToolDefinition } from '../../types/index.js';

export class AnthropicClient extends LLMClient {
  private client: Anthropic;

  constructor(config: {
    model: string;
    apiKey: string;
    baseUrl?: string;
    maxTokens?: number;
    temperature?: number;
  }) {
    super(config);
    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
    });
  }

  async chat(messages: Message[], tools?: ToolDefinition[]): Promise<LLMResponse> {
    const systemMessage = messages.find(m => m.role === 'system');
    const chatMessages = messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));

    const response = await this.client.messages.create({
      model: this.config.model,
      max_tokens: this.config.maxTokens || 4096,
      temperature: this.config.temperature,
      system: systemMessage?.content,
      messages: chatMessages,
      tools: tools?.map(t => ({
        name: t.name,
        description: t.description,
        input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
      })),
    });

    const content = response.content
      .filter(c => c.type === 'text')
      .map(c => (c as Anthropic.TextBlock).text)
      .join('');

    const toolCalls = response.content
      .filter(c => c.type === 'tool_use')
      .map(c => ({
        id: (c as Anthropic.ToolUseBlock).id,
        name: (c as Anthropic.ToolUseBlock).name,
        arguments: (c as Anthropic.ToolUseBlock).input as Record<string, unknown>,
      }));

    return {
      content,
      toolCalls,
      usage: {
        promptTokens: response.usage?.input_tokens,
        completionTokens: response.usage?.output_tokens,
        totalTokens: (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0),
      },
      model: response.model,
    };
  }

  async *chatStream(messages: Message[], tools?: ToolDefinition[]): AsyncGenerator<LLMResponse, void, unknown> {
    const systemMessage = messages.find(m => m.role === 'system');
    const chatMessages = messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));

    const stream = await this.client.messages.create({
      model: this.config.model,
      max_tokens: this.config.maxTokens || 4096,
      temperature: this.config.temperature,
      system: systemMessage?.content,
      messages: chatMessages,
      tools: tools?.map(t => ({
        name: t.name,
        description: t.description,
        input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
      })),
      stream: true,
    });

    let content = '';
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        content += event.delta.text;
        yield {
          content,
          toolCalls: [],
          model: '',
        };
      }
    }

    yield {
      content,
      toolCalls: [],
      model: '',
    };
  }
}

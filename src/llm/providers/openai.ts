import OpenAI from 'openai';
import { LLMClient } from '../client.js';
import type { Message, LLMResponse, ToolDefinition } from '../../types/index.js';

export class OpenAIClient extends LLMClient {
  private client: OpenAI;

  constructor(config: {
    model: string;
    apiKey: string;
    baseUrl?: string;
    maxTokens?: number;
    temperature?: number;
  }) {
    super(config);
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
    });
  }

  async chat(messages: Message[], tools?: ToolDefinition[]): Promise<LLMResponse> {
    const response = await this.client.chat.completions.create({
      model: this.config.model,
      messages: messages.map(m => ({
        role: m.role,
        content: m.content,
      })) as OpenAI.ChatCompletionMessageParam[],
      tools: tools?.map(t => ({
        type: 'function' as const,
        function: {
          name: t.name,
          description: t.description,
          parameters: t.inputSchema as OpenAI.FunctionParameters,
        },
      })),
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
    });

    const choice = response.choices[0];
    const message = choice.message;

    return {
      content: message.content || '',
      toolCalls: message.tool_calls?.map(tc => ({
        id: tc.id,
        name: tc.function.name,
        arguments: JSON.parse(tc.function.arguments),
      })) || [],
      usage: {
        promptTokens: response.usage?.prompt_tokens,
        completionTokens: response.usage?.completion_tokens,
        totalTokens: response.usage?.total_tokens,
      },
      model: response.model,
    };
  }

  async *chatStream(messages: Message[], tools?: ToolDefinition[]): AsyncGenerator<LLMResponse, void, unknown> {
    const stream = await this.client.chat.completions.create({
      model: this.config.model,
      messages: messages.map(m => ({
        role: m.role,
        content: m.content,
      })) as OpenAI.ChatCompletionMessageParam[],
      tools: tools?.map(t => ({
        type: 'function' as const,
        function: {
          name: t.name,
          description: t.description,
          parameters: t.inputSchema as OpenAI.FunctionParameters,
        },
      })),
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
      stream: true,
    });

    let content = '';
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (delta?.content) {
        content += delta.content;
        yield {
          content,
          toolCalls: [],
          model: chunk.model,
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

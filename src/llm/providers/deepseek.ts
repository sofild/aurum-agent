import OpenAI from 'openai';
import { LLMClient } from '../client.js';
import type { Message, LLMResponse, ToolDefinition } from '../../types/index.js';

export class DeepSeekClient extends LLMClient {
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
      baseURL: config.baseUrl || 'https://api.deepseek.com',
    });
  }

  async chat(messages: Message[], tools?: ToolDefinition[]): Promise<LLMResponse> {
    const response = await this.client.chat.completions.create({
      model: this.config.model,
      messages: messages.map(m => {
        if (m.role === 'tool') {
          return {
            role: 'tool' as const,
            content: m.content,
            tool_call_id: m.toolCallId || '',
          };
        }
        if (m.role === 'assistant' && m.toolCalls && m.toolCalls.length > 0) {
          const msg = {
            role: 'assistant' as const,
            content: m.content,
            tool_calls: m.toolCalls.map(tc => ({
              id: tc.id,
              type: 'function' as const,
              function: {
                name: tc.name,
                arguments: JSON.stringify(tc.arguments),
              },
            })),
          };
          if (m.reasoningContent) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (msg as any).reasoning_content = m.reasoningContent;
          }
          return msg as OpenAI.ChatCompletionMessageParam;
        }
        if (m.role === 'assistant' && m.reasoningContent) {
          const msg = {
            role: 'assistant' as const,
            content: m.content,
          };
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (msg as any).reasoning_content = m.reasoningContent;
          return msg as OpenAI.ChatCompletionMessageParam;
        }
        return {
          role: m.role,
          content: m.content,
        };
      }) as OpenAI.ChatCompletionMessageParam[],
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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const reasoningContent = (message as any).reasoning_content as string | undefined;

    return {
      content: message.content || '',
      toolCalls: message.tool_calls?.map(tc => {
        let args: Record<string, unknown>;
        try {
          args = JSON.parse(tc.function.arguments);
        } catch {
          console.error(`[DeepSeek] Failed to parse tool arguments for ${tc.function.name}:`, tc.function.arguments);
          args = {};
        }
        return {
          id: tc.id,
          name: tc.function.name,
          arguments: args,
        };
      }) || [],
      usage: {
        promptTokens: response.usage?.prompt_tokens,
        completionTokens: response.usage?.completion_tokens,
        totalTokens: response.usage?.total_tokens,
      },
      model: response.model,
      reasoningContent,
    };
  }

  async *chatStream(messages: Message[], tools?: ToolDefinition[]): AsyncGenerator<LLMResponse, void, unknown> {
    const stream = await this.client.chat.completions.create({
      model: this.config.model,
      messages: messages.map(m => {
        if (m.role === 'tool') {
          return {
            role: 'tool' as const,
            content: m.content,
            tool_call_id: m.toolCallId || '',
          };
        }
        if (m.role === 'assistant' && m.toolCalls && m.toolCalls.length > 0) {
          const msg = {
            role: 'assistant' as const,
            content: m.content,
            tool_calls: m.toolCalls.map(tc => ({
              id: tc.id,
              type: 'function' as const,
              function: {
                name: tc.name,
                arguments: JSON.stringify(tc.arguments),
              },
            })),
          };
          if (m.reasoningContent) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (msg as any).reasoning_content = m.reasoningContent;
          }
          return msg as OpenAI.ChatCompletionMessageParam;
        }
        if (m.role === 'assistant' && m.reasoningContent) {
          const msg = {
            role: 'assistant' as const,
            content: m.content,
          };
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (msg as any).reasoning_content = m.reasoningContent;
          return msg as OpenAI.ChatCompletionMessageParam;
        }
        return {
          role: m.role,
          content: m.content,
        };
      }) as OpenAI.ChatCompletionMessageParam[],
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
    let toolCalls: Array<{
      id: string;
      name: string;
      arguments: Record<string, unknown>;
    }> = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let reasoningContent: any;

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;

      if (delta?.content) {
        content += delta.content;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const deltaReasoning = (delta as any)?.reasoning_content;
      if (deltaReasoning) {
        reasoningContent = deltaReasoning;
      }

      if (delta?.tool_calls) {
        for (const tc of delta.tool_calls) {
          const index = tc.index || 0;
          if (!toolCalls[index]) {
            toolCalls[index] = {
              id: tc.id || '',
              name: tc.function?.name || '',
              arguments: {},
            };
          }
          if (tc.id) toolCalls[index].id = tc.id;
          if (tc.function?.name) toolCalls[index].name = tc.function.name;
          if (tc.function?.arguments) {
            try {
              const parsed = JSON.parse(tc.function.arguments);
              toolCalls[index].arguments = { ...toolCalls[index].arguments, ...parsed };
            } catch {
              // Partial JSON, ignore
            }
          }
        }
      }

      yield {
        content,
        toolCalls: [],
        model: chunk.model,
        reasoningContent,
      };
    }

    // Final yield with complete tool calls
    yield {
      content,
      toolCalls: toolCalls.filter(tc => tc.id && tc.name),
      model: '',
      reasoningContent,
    };
  }
}

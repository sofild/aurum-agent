import { EventEmitter } from 'events';
import { createLLMClient } from '../llm/factory.js';
import { ToolRegistry } from '../tools/registry.js';
import * as fileTools from '../tools/file-tools.js';
import * as networkTools from '../tools/network-tools.js';
import * as commandTools from '../tools/command-tools.js';
import { buildSkillsContext } from '../skills/index.js';
import type {
  AgentConfig,
  AgentState,
  Message,
  ToolCall,
  ToolResult,
  AgentEvent,
  TerminationReason,
  SkillDefinition,
} from '../types/index.js';

export class AgentCore extends EventEmitter {
  private llmClient;
  private tools: ToolRegistry;
  private state: AgentState;
  private config: AgentConfig;
  private skills: Map<string, SkillDefinition>;

  constructor(config: AgentConfig, skills?: Map<string, SkillDefinition>) {
    super();
    this.config = config;
    this.llmClient = createLLMClient(config);
    this.tools = new ToolRegistry();
    this.skills = skills || new Map();
    this.state = {
      messages: [],
      turnCount: 0,
      maxTurns: config.maxTurns || 50,
      stopped: false,
    };
    this._registerDefaultTools();
    this._registerSkillTools();
  }

  getSkills(): Map<string, SkillDefinition> {
    return this.skills;
  }

  private _buildSystemPrompt(): string {
    if (this.skills.size === 0) return '';

    return buildSkillsContext(this.skills);
  }

  private _registerSkillTools(): void {
    if (this.skills.size === 0) return;

    this.tools.register(
      'use_skill',
      '加载并读取指定 skill 的完整内容。当需要使用某个已安装 skill 的详细指令时调用此工具。',
      {
        type: 'object',
        properties: {
          name: { type: 'string', description: '要加载的 skill 名称' },
        },
        required: ['name'],
      },
      async (input: Record<string, unknown>) => {
        const skillName = input.name as string;
        const skill = this.skills.get(skillName);
        if (!skill) {
          return `Skill "${skillName}" not found. Available skills: ${Array.from(this.skills.keys()).join(', ')}`;
        }
        let output = `# Skill: ${skill.meta.name}\n\n`;
        output += `**Description**: ${skill.meta.description}\n`;
        output += `**Source**: ${skill.meta.source}\n\n`;
        output += `---\n\n${skill.content}`;
        if (skill.scripts.length > 0) {
          output += `\n\n## Available Scripts\n`;
          for (const script of skill.scripts) {
            output += `- \`${script.name}\` (${script.type}): ${script.path}\n`;
          }
        }
        return output;
      },
      true
    );
  }

  private _registerDefaultTools(): void {
    this.tools.register(
      'read_file',
      '读取文件内容。支持指定行范围(offset/limit)',
      {
        type: 'object',
        properties: {
          path: { type: 'string', description: '文件路径' },
          offset: { type: 'number', description: '起始行号' },
          limit: { type: 'number', description: '读取行数' },
        },
        required: ['path'],
      },
      fileTools.readFileTool,
      true
    );

    this.tools.register(
      'write_file',
      '写入文件内容',
      {
        type: 'object',
        properties: {
          path: { type: 'string', description: '文件路径' },
          content: { type: 'string', description: '文件内容' },
        },
        required: ['path', 'content'],
      },
      fileTools.writeFileTool
    );

    this.tools.register(
      'list_files',
      '列出目录中的文件',
      {
        type: 'object',
        properties: {
          path: { type: 'string', description: '目录路径' },
          recursive: { type: 'boolean', description: '是否递归' },
        },
      },
      fileTools.listFilesTool,
      true
    );

    this.tools.register(
      'file_exists',
      '检查文件是否存在',
      {
        type: 'object',
        properties: {
          path: { type: 'string', description: '文件路径' },
        },
        required: ['path'],
      },
      fileTools.fileExistsTool,
      true
    );

    this.tools.register(
      'file_info',
      '获取文件信息',
      {
        type: 'object',
        properties: {
          path: { type: 'string', description: '文件路径' },
        },
        required: ['path'],
      },
      fileTools.getFileInfoTool,
      true
    );

    this.tools.register(
      'web_fetch',
      '获取网页内容',
      {
        type: 'object',
        properties: {
          url: { type: 'string', description: '网页URL' },
          selector: { type: 'string', description: 'CSS选择器' },
        },
        required: ['url'],
      },
      networkTools.webFetchTool,
      true
    );

    this.tools.register(
      'http_request',
      '发送HTTP请求',
      {
        type: 'object',
        properties: {
          method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE'] },
          url: { type: 'string' },
          headers: { type: 'object' },
          body: { type: 'string', description: 'JSON字符串' },
        },
        required: ['url'],
      },
      networkTools.httpRequestTool,
      true
    );

    this.tools.register(
      'bash',
      '执行命令行命令',
      {
        type: 'object',
        properties: {
          command: { type: 'string', description: '要执行的命令' },
          cwd: { type: 'string', description: '工作目录' },
          timeout: { type: 'number', description: '超时时间(秒)' },
        },
        required: ['command'],
      },
      commandTools.bashTool
    );
  }

  async run(userInput: string): Promise<{ content: string; terminationReason: TerminationReason }> {
    const systemPrompt = this._buildSystemPrompt();
    const messages: Message[] = [];

    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }

    messages.push(...this.state.messages);
    messages.push({ role: 'user', content: userInput });

    this.state.messages.push({ role: 'user', content: userInput });
    this.state.turnCount++;

    if (this.state.turnCount > this.state.maxTurns) {
      return { content: 'Error: Maximum turns reached', terminationReason: 'max_turns' };
    }

    try {
      let currentResponse = await this.llmClient.chat(
        messages,
        this.tools.getDefinitions()
      );

      this.emit('llm_response', currentResponse);

      while (currentResponse.toolCalls && currentResponse.toolCalls.length > 0) {
        const toolResults: ToolResult[] = [];

        for (const toolCall of currentResponse.toolCalls) {
          this.emit('tool_call', toolCall);

          try {
            const result = await this.tools.execute(toolCall.name, toolCall.arguments);
            const toolResult: ToolResult = {
              toolCallId: toolCall.id,
              content: String(result),
            };
            toolResults.push(toolResult);
            this.emit('tool_result', toolResult);
          } catch (error) {
            const toolResult: ToolResult = {
              toolCallId: toolCall.id,
              content: `Error: ${(error as Error).message}`,
              isError: true,
            };
            toolResults.push(toolResult);
            this.emit('tool_result', toolResult);
          }
        }

        this.state.messages.push({
          role: 'assistant',
          content: currentResponse.content,
          toolCalls: currentResponse.toolCalls,
          reasoningContent: currentResponse.reasoningContent,
        });

        for (const toolResult of toolResults) {
          this.state.messages.push({
            role: 'tool',
            content: toolResult.content,
            toolCallId: toolResult.toolCallId,
          });
        }

        this.state.turnCount++;
        if (this.state.turnCount > this.state.maxTurns) {
          return { content: 'Error: Maximum turns reached', terminationReason: 'max_turns' };
        }

        const nextMessages = this._buildMessagesForLLM();

        currentResponse = await this.llmClient.chat(
          nextMessages,
          this.tools.getDefinitions()
        );

        this.emit('llm_response', currentResponse);
      }

      this.state.messages.push({
        role: 'assistant',
        content: currentResponse.content,
        reasoningContent: currentResponse.reasoningContent,
      });

      return { content: currentResponse.content, terminationReason: 'completed' };
    } catch (error) {
      const errorMessage = `Error: ${(error as Error).message}`;
      this.emit('error', error);
      return { content: errorMessage, terminationReason: 'model_error' };
    }
  }

  private _buildMessagesForLLM(): Message[] {
    const systemPrompt = this._buildSystemPrompt();
    const messages: Message[] = [];

    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }

    messages.push(...this.state.messages);
    return messages;
  }

  async *runStream(userInput: string): AsyncGenerator<AgentEvent, void, unknown> {
    const messages = this._buildMessagesForLLM();
    messages.push({ role: 'user', content: userInput });

    this.state.messages.push({ role: 'user', content: userInput });
    this.state.turnCount++;

    if (this.state.turnCount > this.state.maxTurns) {
      yield {
        type: 'error',
        data: 'Maximum turns reached',
        timestamp: new Date(),
      };
      return;
    }

    try {
      let hasMoreToolCalls = true;

      while (hasMoreToolCalls) {
        hasMoreToolCalls = false;
        const streamMessages = this._buildMessagesForLLM();
        const stream = this.llmClient.chatStream(
          streamMessages,
          this.tools.getDefinitions()
        );

        let fullContent = '';
        let currentToolCalls: ToolCall[] = [];
        let currentReasoningContent: string | undefined;

        for await (const chunk of stream) {
          if (chunk.toolCalls && chunk.toolCalls.length > 0) {
            currentToolCalls = chunk.toolCalls;
          }

          if (chunk.content) {
            fullContent = chunk.content;
            yield {
              type: 'stream_chunk',
              data: chunk.content,
              timestamp: new Date(),
            };
          }

          if (chunk.reasoningContent) {
            currentReasoningContent = chunk.reasoningContent;
          }
        }

        if (currentToolCalls.length > 0) {
          hasMoreToolCalls = true;
          const toolResults: ToolResult[] = [];

          for (const toolCall of currentToolCalls) {
            yield {
              type: 'tool_call',
              data: toolCall,
              timestamp: new Date(),
            };

            try {
              const result = await this.tools.execute(toolCall.name, toolCall.arguments);
              const toolResult: ToolResult = {
                toolCallId: toolCall.id,
                content: String(result),
              };
              toolResults.push(toolResult);
              yield {
                type: 'tool_result',
                data: toolResult,
                timestamp: new Date(),
              };
            } catch (error) {
              const toolResult: ToolResult = {
                toolCallId: toolCall.id,
                content: `Error: ${(error as Error).message}`,
                isError: true,
              };
              toolResults.push(toolResult);
              yield {
                type: 'tool_result',
                data: toolResult,
                timestamp: new Date(),
              };
            }
          }

          this.state.messages.push({
            role: 'assistant',
            content: fullContent,
            toolCalls: currentToolCalls,
            reasoningContent: currentReasoningContent,
          });

          for (const toolResult of toolResults) {
            this.state.messages.push({
              role: 'tool',
              content: toolResult.content,
              toolCallId: toolResult.toolCallId,
            });
          }

          this.state.turnCount++;
          if (this.state.turnCount > this.state.maxTurns) {
            yield {
              type: 'error',
              data: 'Maximum turns reached',
              timestamp: new Date(),
            };
            return;
          }
        } else {
          this.state.messages.push({
            role: 'assistant',
            content: fullContent,
            reasoningContent: currentReasoningContent,
          });

          yield {
            type: 'complete',
            data: { content: fullContent, terminationReason: 'completed' },
            timestamp: new Date(),
          };
        }
      }
    } catch (error) {
      yield {
        type: 'error',
        data: (error as Error).message,
        timestamp: new Date(),
      };
    }
  }

  reset(): void {
    this.state = {
      messages: [],
      turnCount: 0,
      maxTurns: this.config.maxTurns || 50,
      stopped: false,
    };
    this.emit('reset');
  }

  getState(): AgentState {
    return { ...this.state };
  }

  getMessages(): Message[] {
    return [...this.state.messages];
  }
}

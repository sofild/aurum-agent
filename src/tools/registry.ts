import type { ToolDefinition, ToolResult } from '../types/index.js';

export interface ToolHandler {
  (input: Record<string, unknown>): Promise<unknown> | unknown;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyToolHandler = (input: any) => Promise<unknown> | unknown;

export interface RegisteredTool extends ToolDefinition {
  handler: ToolHandler;
}

export class ToolRegistry {
  private tools = new Map<string, RegisteredTool>();

  register(name: string, description: string, inputSchema: object, handler: ToolHandler | AnyToolHandler, isConcurrencySafe = false): void {
    this.tools.set(name, {
      name,
      description,
      inputSchema,
      handler,
      isConcurrencySafe,
    });
  }

  getDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values()).map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      isConcurrencySafe: tool.isConcurrencySafe,
    }));
  }

  async execute(name: string, inputData: Record<string, unknown>): Promise<unknown> {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`Unknown tool: ${name}`);
    }

    return await tool.handler(inputData);
  }

  listTools(): string[] {
    return Array.from(this.tools.keys());
  }

  getToolInfo(name: string): Omit<RegisteredTool, 'handler'> | undefined {
    const tool = this.tools.get(name);
    if (!tool) return undefined;
    const { handler, ...info } = tool;
    return info;
  }
}

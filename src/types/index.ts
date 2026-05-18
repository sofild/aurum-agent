export interface Message {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  reasoningContent?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  content: string;
  isError?: boolean;
}

export interface LLMResponse {
  content: string;
  toolCalls: ToolCall[];
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  model: string;
  reasoningContent?: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: object;
  isConcurrencySafe?: boolean;
}

export interface AgentConfig {
  provider: string;
  model: string;
  apiKey: string;
  baseUrl?: string;
  maxTokens?: number;
  temperature?: number;
  maxTurns?: number;
  contextWindow?: number;
}

export interface AgentState {
  messages: Message[];
  turnCount: number;
  maxTurns: number;
  stopped: boolean;
  transition?: string;
}

export interface Session {
  id: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}

export type TerminationReason =
  | 'completed'
  | 'max_turns'
  | 'stop_hook_prevented'
  | 'prompt_too_long'
  | 'model_error'
  | 'aborted_streaming'
  | 'aborted_tools';

export interface AgentEvent {
  type: 'message' | 'tool_call' | 'tool_result' | 'error' | 'complete' | 'stream_chunk';
  data: unknown;
  timestamp: Date;
}

export interface SkillMeta {
  name: string;
  description: string;
  path: string;
  source: string;
}

export interface SkillDefinition {
  meta: SkillMeta;
  content: string;
  scripts: SkillScript[];
  hooks: SkillHook[];
}

export interface SkillScript {
  name: string;
  path: string;
  type: 'bash' | 'node' | 'python';
}

export interface SkillHook {
  type: string;
  command: string;
}

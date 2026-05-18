import { readFile } from 'fs/promises';
import { resolve } from 'path';
import yaml from 'js-yaml';
import { config } from 'dotenv';

config();

export interface AppConfig {
  llm: {
    provider: string;
    model: string;
    apiKey: string;
    baseUrl?: string;
    maxTokens: number;
    temperature: number;
  };
  fallback?: {
    provider: string;
    model: string;
    apiKey: string;
  };
  agent: {
    name: string;
    maxTurns: number;
    contextWindow: number;
  };
  web: {
    port: number;
    host: string;
  };
  tools: {
    enabled: string[];
    disabled: string[];
  };
  permissions: {
    mode: 'allow' | 'deny' | 'ask';
    rules: Array<{ pattern: string; action: string }>;
  };
  memory: {
    enabled: boolean;
    storage: string;
    maxSize: string;
  };
  logging: {
    level: string;
    format: string;
  };
}

function interpolateEnv(value: unknown): unknown {
  if (typeof value !== 'string') return value;

  return value.replace(/\$\{([^}]+)\}/g, (_, name) => {
    const envValue = process.env[name];
    if (envValue === undefined) {
      console.warn(`Warning: Environment variable ${name} not found`);
      return '';
    }
    return envValue;
  });
}

function deepInterpolate(obj: unknown): unknown {
  if (typeof obj === 'string') {
    return interpolateEnv(obj);
  }
  if (Array.isArray(obj)) {
    return obj.map(deepInterpolate);
  }
  if (obj && typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = deepInterpolate(value);
    }
    return result;
  }
  return obj;
}

export async function loadConfig(configPath?: string): Promise<AppConfig> {
  const path = configPath || resolve(process.cwd(), 'config', 'settings.yaml');

  try {
    const content = await readFile(path, 'utf-8');
    const parsed = yaml.load(content) as Record<string, unknown>;
    const interpolated = deepInterpolate(parsed) as Record<string, unknown>;

    return {
      llm: {
        provider: (interpolated.llm as Record<string, unknown>)?.provider as string || 'deepseek',
        model: (interpolated.llm as Record<string, unknown>)?.model as string || 'deepseek-chat',
        apiKey: (interpolated.llm as Record<string, unknown>)?.api_key as string || '',
        baseUrl: (interpolated.llm as Record<string, unknown>)?.base_url as string || undefined,
        maxTokens: parseInt((interpolated.llm as Record<string, unknown>)?.max_tokens as string || '4096', 10),
        temperature: parseFloat((interpolated.llm as Record<string, unknown>)?.temperature as string || '0.7'),
      },
      fallback: interpolated.fallback ? {
        provider: (interpolated.fallback as Record<string, unknown>).provider as string,
        model: (interpolated.fallback as Record<string, unknown>).model as string,
        apiKey: (interpolated.fallback as Record<string, unknown>).api_key as string,
      } : undefined,
      agent: {
        name: (interpolated.agent as Record<string, unknown>)?.name as string || 'Aurum-Agent',
        maxTurns: parseInt((interpolated.agent as Record<string, unknown>)?.max_turns as string || '50', 10),
        contextWindow: parseInt((interpolated.agent as Record<string, unknown>)?.context_window as string || '128000', 10),
      },
      web: {
        port: parseInt((interpolated.web as Record<string, unknown>)?.port as string || '3000', 10),
        host: (interpolated.web as Record<string, unknown>)?.host as string || '0.0.0.0',
      },
      tools: {
        enabled: ((interpolated.tools as Record<string, unknown>)?.enabled as string[]) || [],
        disabled: ((interpolated.tools as Record<string, unknown>)?.disabled as string[]) || [],
      },
      permissions: {
        mode: ((interpolated.permissions as Record<string, unknown>)?.mode as 'allow' | 'deny' | 'ask') || 'ask',
        rules: ((interpolated.permissions as Record<string, unknown>)?.rules as Array<{ pattern: string; action: string }>) || [],
      },
      memory: {
        enabled: ((interpolated.memory as Record<string, unknown>)?.enabled as boolean) ?? true,
        storage: (interpolated.memory as Record<string, unknown>)?.storage as string || 'memory/',
        maxSize: (interpolated.memory as Record<string, unknown>)?.max_size as string || '100MB',
      },
      logging: {
        level: (interpolated.logging as Record<string, unknown>)?.level as string || 'info',
        format: (interpolated.logging as Record<string, unknown>)?.format as string || 'json',
      },
    };
  } catch (error) {
    console.warn(`Failed to load config from ${path}, using defaults`);
    return getDefaultConfig();
  }
}

export function getDefaultConfig(): AppConfig {
  return {
    llm: {
      provider: process.env.LLM_PROVIDER || 'deepseek',
      model: process.env.LLM_MODEL || 'deepseek-chat',
      apiKey: process.env.LLM_API_KEY || '',
      baseUrl: process.env.LLM_BASE_URL,
      maxTokens: parseInt(process.env.LLM_MAX_TOKENS || '4096', 10),
      temperature: parseFloat(process.env.LLM_TEMPERATURE || '0.7'),
    },
    agent: {
      name: process.env.AGENT_NAME || 'Aurum-Agent',
      maxTurns: parseInt(process.env.AGENT_MAX_TURNS || '50', 10),
      contextWindow: parseInt(process.env.AGENT_CONTEXT_WINDOW || '128000', 10),
    },
    web: {
      port: parseInt(process.env.WEB_PORT || '3000', 10),
      host: process.env.WEB_HOST || '0.0.0.0',
    },
    tools: {
      enabled: ['file_tools', 'network_tools', 'command_tools'],
      disabled: [],
    },
    permissions: {
      mode: 'ask',
      rules: [],
    },
    memory: {
      enabled: true,
      storage: 'memory/',
      maxSize: '100MB',
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info',
      format: 'json',
    },
  };
}

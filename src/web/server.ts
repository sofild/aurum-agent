import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { AgentCore } from '../agent/core.js';
import { loadConfig } from '../config/loader.js';
import { discoverSkills, loadAllSkills } from '../skills/index.js';
import type { AppConfig } from '../config/loader.js';
import type { SkillDefinition } from '../types/index.js';

let sharedSkills: Map<string, SkillDefinition> = new Map();

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolCalls?: Array<{
    name: string;
    arguments: Record<string, unknown>;
    result?: string;
  }>;
}

interface Session {
  id: string;
  agent: AgentCore;
  messages: ChatMessage[];
  createdAt: Date;
}

const sessions = new Map<string, Session>();

export async function startWebServer(config?: AppConfig) {
  const appConfig = config || await loadConfig();

  try {
    const metas = await discoverSkills();
    if (metas.length > 0) {
      sharedSkills = await loadAllSkills(metas);
      console.log(`已加载 ${sharedSkills.size} 个 skills: ${Array.from(sharedSkills.keys()).join(', ')}`);
    }
  } catch (error) {
    console.warn('Skills 加载失败:', (error as Error).message);
  }

  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      provider: appConfig.llm.provider,
      model: appConfig.llm.model,
      agentName: appConfig.agent.name,
    });
  });

  app.post('/api/sessions', (_req, res) => {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const agent = new AgentCore({
      provider: appConfig.llm.provider,
      model: appConfig.llm.model,
      apiKey: appConfig.llm.apiKey,
      baseUrl: appConfig.llm.baseUrl,
      maxTokens: appConfig.llm.maxTokens,
      temperature: appConfig.llm.temperature,
      maxTurns: appConfig.agent.maxTurns,
      contextWindow: appConfig.agent.contextWindow,
    }, sharedSkills);

    const session: Session = {
      id: sessionId,
      agent,
      messages: [],
      createdAt: new Date(),
    };

    sessions.set(sessionId, session);
    res.json({ sessionId, createdAt: session.createdAt, skillsCount: sharedSkills.size });
  });

  app.get('/api/sessions/:sessionId/messages', (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    res.json(session.messages);
  });

  app.get('/api/skills', (_req, res) => {
    const skillList = Array.from(sharedSkills.values()).map(skill => ({
      name: skill.meta.name,
      description: skill.meta.description,
      source: skill.meta.source,
      scriptsCount: skill.scripts.length,
      hooksCount: skill.hooks.length,
    }));
    res.json({ skills: skillList, count: skillList.length });
  });

  app.delete('/api/sessions/:sessionId', (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    sessions.delete(req.params.sessionId);
    res.json({ success: true });
  });

  app.post('/api/sessions/:sessionId/chat', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }

    const { message } = req.body;
    if (!message) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}_user`,
      role: 'user',
      content: message,
      timestamp: new Date(),
    };
    session.messages.push(userMessage);

    try {
      const result = await session.agent.run(message);

      const assistantMessage: ChatMessage = {
        id: `msg_${Date.now()}_assistant`,
        role: 'assistant',
        content: result.content,
        timestamp: new Date(),
      };
      session.messages.push(assistantMessage);

      res.json({
        message: assistantMessage,
        terminationReason: result.terminationReason,
      });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    let currentSession: Session | null = null;

    ws.on('message', async (data: string) => {
      try {
        const msg = JSON.parse(data);

        switch (msg.type) {
          case 'init': {
            const sessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const agent = new AgentCore({
              provider: appConfig.llm.provider,
              model: appConfig.llm.model,
              apiKey: appConfig.llm.apiKey,
              baseUrl: appConfig.llm.baseUrl,
              maxTokens: appConfig.llm.maxTokens,
              temperature: appConfig.llm.temperature,
              maxTurns: appConfig.agent.maxTurns,
              contextWindow: appConfig.agent.contextWindow,
            }, sharedSkills);

            currentSession = {
              id: sessionId,
              agent,
              messages: [],
              createdAt: new Date(),
            };
            sessions.set(sessionId, currentSession);

            ws.send(JSON.stringify({
              type: 'initialized',
              sessionId,
            }));
            break;
          }

          case 'chat': {
            if (!currentSession) {
              ws.send(JSON.stringify({
                type: 'error',
                error: 'Session not initialized',
              }));
              return;
            }

            const { message } = msg;
            const userMessage: ChatMessage = {
              id: `msg_${Date.now()}_user`,
              role: 'user',
              content: message,
              timestamp: new Date(),
            };
            currentSession.messages.push(userMessage);

            ws.send(JSON.stringify({
              type: 'user_message',
              message: userMessage,
            }));

            try {
              for await (const event of currentSession.agent.runStream(message)) {
                switch (event.type) {
                  case 'stream_chunk':
                    ws.send(JSON.stringify({
                      type: 'stream_chunk',
                      content: event.data,
                    }));
                    break;
                  case 'tool_call':
                    ws.send(JSON.stringify({
                      type: 'tool_call',
                      toolCall: event.data,
                    }));
                    break;
                  case 'tool_result':
                    ws.send(JSON.stringify({
                      type: 'tool_result',
                      result: event.data,
                    }));
                    break;
                  case 'complete': {
                    const completeData = event.data as { content: string; terminationReason: string };
                    const assistantMessage: ChatMessage = {
                      id: `msg_${Date.now()}_assistant`,
                      role: 'assistant',
                      content: completeData.content,
                      timestamp: new Date(),
                    };
                    currentSession.messages.push(assistantMessage);

                    ws.send(JSON.stringify({
                      type: 'complete',
                      message: assistantMessage,
                      terminationReason: completeData.terminationReason,
                    }));
                    break;
                  }
                  case 'error':
                    ws.send(JSON.stringify({
                      type: 'error',
                      error: event.data,
                    }));
                    break;
                }
              }
            } catch (error) {
              ws.send(JSON.stringify({
                type: 'error',
                error: (error as Error).message,
              }));
            }
            break;
          }

          case 'reset': {
            if (currentSession) {
              currentSession.agent.reset();
              currentSession.messages = [];
              ws.send(JSON.stringify({
                type: 'reset',
                success: true,
              }));
            }
            break;
          }

          default:
            ws.send(JSON.stringify({
              type: 'error',
              error: `Unknown message type: ${msg.type}`,
            }));
        }
      } catch (error) {
        ws.send(JSON.stringify({
          type: 'error',
          error: (error as Error).message,
        }));
      }
    });

    ws.on('close', () => {
      if (currentSession) {
        sessions.delete(currentSession.id);
      }
    });
  });

  const port = appConfig.web.port;
  const host = appConfig.web.host;

  server.listen(port, host, () => {
    console.log(`🚀 Web服务器运行在 http://${host}:${port}`);
    console.log(`📡 WebSocket 路径: ws://${host}:${port}`);
  });

  return server;
}

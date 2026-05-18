#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import readline from 'readline';
import { AgentCore } from './agent/core.js';
import { loadConfig } from './config/loader.js';
import { discoverSkills, loadAllSkills } from './skills/index.js';
import type { AppConfig } from './config/loader.js';
import type { SkillDefinition } from './types/index.js';

const program = new Command();

program
  .name('aurum-agent')
  .description('通用AI Agent系统 - CLI模式')
  .version('1.0.0');

program
  .command('chat')
  .description('启动交互式聊天')
  .option('-c, --config <path>', '配置文件路径')
  .action(async (options) => {
    const config = await loadConfig(options.config);
    const skills = await discoverAndLoadSkills();
    await startChat(config, skills);
  });

program
  .command('run')
  .description('执行单次任务')
  .argument('<prompt>', '用户输入')
  .option('-c, --config <path>', '配置文件路径')
  .option('-s, --stream', '流式输出')
  .action(async (prompt, options) => {
    const config = await loadConfig(options.config);
    const skills = await discoverAndLoadSkills();
    await runOnce(config, prompt, skills, options.stream);
  });

program
  .command('config')
  .description('查看当前配置')
  .option('-c, --config <path>', '配置文件路径')
  .action(async (options) => {
    const config = await loadConfig(options.config);
    console.log(JSON.stringify(config, null, 2));
  });

program
  .command('skills')
  .description('列出已安装的 skills')
  .option('-c, --config <path>', '配置文件路径')
  .action(async (options) => {
    await listSkills(options.config);
  });

async function startChat(appConfig: AppConfig, skills: Map<string, SkillDefinition>) {
  console.log(chalk.cyan('\n╔══════════════════════════════════════╗'));
  console.log(chalk.cyan('║      🤖 Aurum-Agent 交互式聊天          ║'));
  console.log(chalk.cyan('╚══════════════════════════════════════╝\n'));
  console.log(chalk.gray('输入 "/help" 查看命令，"/exit" 退出\n'));

  if (skills.size > 0) {
    console.log(chalk.magenta(`已加载 ${skills.size} 个 skills: ${Array.from(skills.keys()).join(', ')}\n`));
  }

  const agent = new AgentCore({
    provider: appConfig.llm.provider,
    model: appConfig.llm.model,
    apiKey: appConfig.llm.apiKey,
    baseUrl: appConfig.llm.baseUrl,
    maxTokens: appConfig.llm.maxTokens,
    temperature: appConfig.llm.temperature,
    maxTurns: appConfig.agent.maxTurns,
    contextWindow: appConfig.agent.contextWindow,
  }, skills);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const askQuestion = (): Promise<string> => {
    return new Promise((resolve) => {
      rl.question(chalk.green('\n> '), (answer) => {
        resolve(answer);
      });
    });
  };

  while (true) {
    let userInput: string;
    try {
      userInput = await askQuestion();
    } catch {
      console.log(chalk.yellow('\n输入中断，退出...'));
      break;
    }

    if (userInput.toLowerCase() === '/exit') {
      console.log(chalk.yellow('\n再见！'));
      break;
    }

    if (userInput.toLowerCase() === '/help') {
      showHelp();
      continue;
    }

    if (userInput.toLowerCase() === '/reset') {
      agent.reset();
      console.log(chalk.yellow('会话已重置'));
      continue;
    }

    if (userInput.toLowerCase() === '/history') {
      const messages = agent.getMessages();
      console.log(chalk.gray('\n--- 会话历史 ---'));
      messages.forEach((msg) => {
        const prefix = msg.role === 'user' ? chalk.green('用户') : chalk.blue('助手');
        console.log(`${prefix}: ${msg.content.slice(0, 100)}${msg.content.length > 100 ? '...' : ''}`);
      });
      continue;
    }

    if (userInput.toLowerCase().startsWith('/')) {
      console.log(chalk.red('未知命令，输入 /help 查看帮助'));
      continue;
    }

    console.log(chalk.gray('\n[思考中...]'));

    try {
      const result = await agent.run(userInput);

      console.log(chalk.blue('\n🤖 ') + result.content);
    } catch (error) {
      console.error(chalk.red('\n错误:'), (error as Error).message);
      console.log(chalk.gray('继续对话，或输入 /exit 退出'));
    }
  }

  rl.close();
  process.exit(0);
}

async function runOnce(appConfig: AppConfig, prompt: string, skills: Map<string, SkillDefinition>, stream = false) {
  const agent = new AgentCore({
    provider: appConfig.llm.provider,
    model: appConfig.llm.model,
    apiKey: appConfig.llm.apiKey,
    baseUrl: appConfig.llm.baseUrl,
    maxTokens: appConfig.llm.maxTokens,
    temperature: appConfig.llm.temperature,
    maxTurns: appConfig.agent.maxTurns,
    contextWindow: appConfig.agent.contextWindow,
  }, skills);

  if (stream) {
    for await (const event of agent.runStream(prompt)) {
      switch (event.type) {
        case 'stream_chunk':
          process.stdout.write(String(event.data));
          break;
        case 'tool_call':
          console.error(chalk.yellow(`\n[工具调用: ${(event.data as { name: string }).name}]`));
          break;
        case 'tool_result':
          console.error(chalk.gray(`[工具结果]`));
          break;
        case 'complete':
          console.log();
          break;
        case 'error':
          console.error(chalk.red(`\n错误: ${event.data}`));
          break;
      }
    }
  } else {
    console.log(chalk.gray('[思考中...]'));

    try {
      const result = await agent.run(prompt);
      console.log(result.content);
    } catch (error) {
      console.error(chalk.red('错误:'), (error as Error).message);
      process.exit(1);
    }
  }
}

function showHelp() {
  console.log(chalk.cyan('\n--- 可用命令 ---'));
  console.log('/help    - 显示帮助');
  console.log('/exit    - 退出程序');
  console.log('/reset   - 重置会话');
  console.log('/history - 查看会话历史');
  console.log();
}

async function discoverAndLoadSkills(): Promise<Map<string, SkillDefinition>> {
  try {
    const metas = await discoverSkills();
    if (metas.length === 0) return new Map();

    const skills = await loadAllSkills(metas);
    return skills;
  } catch (error) {
    console.error(chalk.red('Skills 加载失败:'), (error as Error).message);
    return new Map();
  }
}

async function listSkills(configPath?: string) {
  console.log(chalk.cyan('\n--- 已安装的 Skills ---\n'));

  const metas = await discoverSkills();

  if (metas.length === 0) {
    console.log(chalk.gray('未发现任何已安装的 skill'));
    console.log(chalk.gray('使用 `npx skills add <url> --skill <name>` 安装 skill\n'));
    return;
  }

  const skillsBySource = new Map<string, typeof metas>();

  for (const meta of metas) {
    const sourceSkills = skillsBySource.get(meta.source) || [];
    sourceSkills.push(meta);
    skillsBySource.set(meta.source, sourceSkills);
  }

  const skills = await loadAllSkills(metas);

  for (const [source, sourceMetas] of skillsBySource) {
    console.log(chalk.yellow(`[${source}]`));
    for (const meta of sourceMetas) {
      const skill = skills.get(meta.name);
      const scripts = skill?.scripts || [];
      const scriptInfo = scripts.length > 0 ? ` (${scripts.length} scripts)` : '';
      console.log(`  ${chalk.green('●')} ${meta.name}${scriptInfo}`);
      if (skill?.meta.description) {
        console.log(chalk.gray(`    ${skill.meta.description.slice(0, 80)}${skill.meta.description.length > 80 ? '...' : ''}`));
      }
    }
    console.log();
  }

  console.log(chalk.gray('Skills 搜索路径: .agent/skills, .agent, skills, .trae/skills\n'));
}

program.parse();

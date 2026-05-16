import { exec } from 'child_process';
import { promisify } from 'util';
import { platform } from 'os';

const execAsync = promisify(exec);

const DENY_LIST = [
  /rm\s+-rf\s+\//,
  /rm\s+-rf\s+\*/,
  /sudo/,
  /chmod\s+-R\s+777/,
  />\s*\/dev\/null/,
  /del\s+\/f\s+\/s\s+\/q/,
  /format\s+/,
  /rd\s+\/s\s+\/q/,
];

function validateCommand(command: string): void {
  for (const pattern of DENY_LIST) {
    if (pattern.test(command)) {
      throw new Error(`Command blocked for security: ${command}`);
    }
  }
}

export async function bashTool(args: { command: string; cwd?: string; timeout?: number }): Promise<string> {
  validateCommand(args.command);

  const isWindows = platform() === 'win32';
  const shell = isWindows ? 'cmd.exe' : '/bin/bash';
  const flag = isWindows ? '/c' : '-c';

  const { stdout, stderr } = await execAsync(
    `${shell} ${flag} "${args.command}"`,
    {
      cwd: args.cwd,
      timeout: (args.timeout || 30) * 1000,
      maxBuffer: 1024 * 1024,
    }
  );

  return stdout || stderr || '(no output)';
}

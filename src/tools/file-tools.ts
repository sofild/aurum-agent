import { readFile, writeFile, readdir, stat, access } from 'fs/promises';
import { join, resolve, relative } from 'path';
import { constants } from 'fs';

const WORKSPACE_ROOT = process.env.WORKSPACE_ROOT || process.cwd();

function safePath(inputPath: string): string {
  const resolved = resolve(WORKSPACE_ROOT, inputPath);
  const rel = relative(WORKSPACE_ROOT, resolved);
  if (rel.startsWith('..') || rel.startsWith('~')) {
    throw new Error(`Path '${inputPath}' is outside workspace`);
  }
  return resolved;
}

export async function readFileTool(args: { path: string; offset?: number; limit?: number }): Promise<string> {
  const filePath = safePath(args.path);
  const content = await readFile(filePath, 'utf-8');

  if (args.offset || args.limit) {
    const lines = content.split('\n');
    const start = (args.offset || 1) - 1;
    const end = args.limit ? start + args.limit : lines.length;
    return lines.slice(start, end).join('\n');
  }

  return content;
}

export async function writeFileTool(args: { path: string; content: string }): Promise<string> {
  const filePath = safePath(args.path);
  await writeFile(filePath, args.content, 'utf-8');
  return `File written: ${args.path}`;
}

export async function listFilesTool(args: { path?: string; recursive?: boolean }): Promise<string> {
  const dirPath = safePath(args.path || '.');

  async function listDir(dir: string, prefix = ''): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const results: string[] = [];

    for (const entry of entries) {
      const name = prefix + entry.name;
      results.push(name + (entry.isDirectory() ? '/' : ''));

      if (entry.isDirectory() && args.recursive) {
        const subResults = await listDir(join(dir, entry.name), name + '/');
        results.push(...subResults);
      }
    }

    return results;
  }

  const files = await listDir(dirPath);
  return files.join('\n') || '(empty directory)';
}

export async function fileExistsTool(args: { path: string }): Promise<boolean> {
  try {
    const filePath = safePath(args.path);
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function getFileInfoTool(args: { path: string }): Promise<string> {
  const filePath = safePath(args.path);
  const info = await stat(filePath);
  return JSON.stringify({
    size: info.size,
    isFile: info.isFile(),
    isDirectory: info.isDirectory(),
    createdAt: info.birthtime,
    modifiedAt: info.mtime,
  });
}

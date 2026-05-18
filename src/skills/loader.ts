import { readFile, readdir } from 'fs/promises';
import { join, dirname, basename } from 'path';
import yaml from 'js-yaml';
import type { SkillMeta, SkillDefinition, SkillScript, SkillHook } from '../types/index.js';

function parseFrontmatter(content: string): { meta: Record<string, unknown>; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: content };
  }

  try {
    const parsed = yaml.load(match[1]) as Record<string, unknown>;
    return { meta: parsed || {}, body: match[2] };
  } catch {
    return { meta: {}, body: content };
  }
}

async function discoverScripts(skillDir: string): Promise<SkillScript[]> {
  const scripts: SkillScript[] = [];
  const scriptsDir = join(skillDir, 'scripts');

  try {
    const entries = await readdir(scriptsDir);
    for (const entry of entries) {
      const ext = entry.split('.').pop()?.toLowerCase();
      let type: SkillScript['type'] | null = null;

      if (ext === 'sh' || ext === 'bash') {
        type = 'bash';
      } else if (ext === 'js' || ext === 'mjs' || ext === 'cjs') {
        type = 'node';
      } else if (ext === 'py') {
        type = 'python';
      }

      if (type) {
        scripts.push({
          name: entry,
          path: join(scriptsDir, entry),
          type,
        });
      }
    }
  } catch {
  }

  return scripts;
}

async function discoverHooks(skillDir: string): Promise<SkillHook[]> {
  const hooks: SkillHook[] = [];
  const hooksDir = join(skillDir, 'hooks');

  try {
    const entries = await readdir(hooksDir);
    for (const entry of entries) {
      if (entry.endsWith('.json') || entry.endsWith('.yaml') || entry.endsWith('.yml')) {
        try {
          const content = await readFile(join(hooksDir, entry), 'utf-8');
          const parsed = yaml.load(content) as Record<string, unknown>;
          if (parsed && typeof parsed === 'object') {
            for (const [type, command] of Object.entries(parsed)) {
              hooks.push({ type, command: String(command) });
            }
          }
        } catch {
        }
      }
    }
  } catch {
  }

  return hooks;
}

export async function loadSkill(meta: SkillMeta): Promise<SkillDefinition> {
  let rawContent: string;
  try {
    rawContent = await readFile(meta.path, 'utf-8');
  } catch {
    return {
      meta,
      content: '',
      scripts: [],
      hooks: [],
    };
  }

  const { meta: frontmatter, body } = parseFrontmatter(rawContent);
  const skillDir = dirname(meta.path);

  const name = (frontmatter.name as string) || basename(skillDir);
  const description = (frontmatter.description as string) || '';

  const resolvedMeta: SkillMeta = {
    name,
    description,
    path: meta.path,
    source: meta.source,
  };

  const scripts = await discoverScripts(skillDir);
  const hooks = await discoverHooks(skillDir);

  return {
    meta: resolvedMeta,
    content: body,
    scripts,
    hooks,
  };
}

export async function loadAllSkills(metas: SkillMeta[]): Promise<Map<string, SkillDefinition>> {
  const skills = new Map<string, SkillDefinition>();

  for (const meta of metas) {
    const skill = await loadSkill(meta);
    skills.set(skill.meta.name, skill);
  }

  return skills;
}

export function buildSkillsContext(skills: Map<string, SkillDefinition>): string {
  const parts: string[] = [];

  parts.push('## Available Skills');
  parts.push('');
  parts.push('The following skills are installed and available. When a task matches a skill\'s description, you should use the `use_skill` tool to load its full instructions.');
  parts.push('');

  for (const [name, skill] of skills) {
    parts.push(`### ${name}`);
    parts.push(`- **Source**: ${skill.meta.source}`);
    if (skill.meta.description) {
      parts.push(`- **Description**: ${skill.meta.description}`);
    }
    if (skill.scripts.length > 0) {
      parts.push(`- **Scripts**: ${skill.scripts.map(s => s.name).join(', ')}`);
    }
    parts.push('');
  }

  return parts.join('\n');
}
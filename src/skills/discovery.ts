import { readdir, stat, access } from 'fs/promises';
import { join, resolve, relative, basename } from 'path';
import type { SkillMeta } from '../types/index.js';

const SKILL_FILE = 'SKILL.md';

const SKILL_SEARCH_PATHS = [
  '.agent/skills',
  '.agent',
  'skills',
  '.trae/skills',
];

async function pathExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function isDirectory(p: string): Promise<boolean> {
  try {
    const s = await stat(p);
    return s.isDirectory();
  } catch {
    return false;
  }
}

async function isFile(p: string): Promise<boolean> {
  try {
    const s = await stat(p);
    return s.isFile();
  } catch {
    return false;
  }
}

async function findSkillsInDir(baseDir: string, source: string): Promise<SkillMeta[]> {
  const skills: SkillMeta[] = [];
  const fullPath = resolve(baseDir);

  if (!(await pathExists(fullPath)) || !(await isDirectory(fullPath))) {
    return skills;
  }

  let entries: string[];
  try {
    entries = await readdir(fullPath);
  } catch {
    return skills;
  }

  for (const entry of entries) {
    const entryPath = join(fullPath, entry);
    const skillMdPath = join(entryPath, SKILL_FILE);

    if (await isDirectory(entryPath)) {
      if (await isFile(skillMdPath)) {
        skills.push({
          name: basename(skillMdPath),
          description: '',
          path: skillMdPath,
          source,
        });
      }
    }
  }

  return skills;
}

async function findDirectSkillFiles(baseDir: string, source: string): Promise<SkillMeta[]> {
  const skills: SkillMeta[] = [];
  const fullPath = resolve(baseDir);

  if (!(await pathExists(fullPath)) || !(await isDirectory(fullPath))) {
    return skills;
  }

  let entries: string[];
  try {
    entries = await readdir(fullPath);
  } catch {
    return skills;
  }

  for (const entry of entries) {
    const entryPath = join(fullPath, entry);
    if (entry.endsWith('.md') && (await isFile(entryPath))) {
      skills.push({
        name: entry.replace(/\.md$/, ''),
        description: '',
        path: entryPath,
        source,
      });
    }
  }

  return skills;
}

export async function discoverSkills(workspaceRoot?: string): Promise<SkillMeta[]> {
  const root = workspaceRoot || process.cwd();
  const allSkills: SkillMeta[] = [];
  const discoveredPaths = new Set<string>();

  for (const searchPath of SKILL_SEARCH_PATHS) {
    const fullSearchPath = resolve(root, searchPath);
    let skills: SkillMeta[];

    if (searchPath.endsWith('skills')) {
      skills = await findSkillsInDir(fullSearchPath, searchPath);
    } else {
      skills = [...await findSkillsInDir(fullSearchPath, searchPath)];
      const directSkills = await findDirectSkillFiles(fullSearchPath, searchPath);
      for (const ds of directSkills) {
        if (!skills.some(s => s.name === ds.name)) {
          skills.push(ds);
        }
      }
    }

    for (const skill of skills) {
      const key = skill.path;
      if (!discoveredPaths.has(key)) {
        discoveredPaths.add(key);
        allSkills.push(skill);
      }
    }
  }

  return allSkills;
}
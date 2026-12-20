import {
  access,
  appendFile,
  chmod,
  constants,
  mkdir,
  readdir,
  readFile as nodeReadFile,
  rm,
  writeFile as nodeWriteFile,
} from 'node:fs/promises';
import { join, parse } from 'node:path';

import { verbose } from './verbose';

// The only module that touches the disk, so `--verbose` shows every file action.

export const DEFAULT_CONFIG_DIR = '.localess';

const size = (data: string) => `${Buffer.byteLength(data, 'utf8')} bytes`;

export async function fileExists(path: string) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function createDir(path: string): Promise<void> {
  const created = await mkdir(path, { recursive: true });
  if (created) verbose(`created folder ${path}`);
}

/**
 * Writes `data` to `filePath`, creating missing parent folders. With `mode`, the file ends up with exactly that mode,
 * even when it already existed with another one (Node applies `mode` only when it creates the file, minus the umask).
 */
export async function writeFile(filePath: string, data: string, option?: { mode?: number }) {
  const resolvedPath = parse(filePath).dir;
  // A bare file name (`de.json`) has no directory part: it goes in the current directory, which exists.
  if (resolvedPath) {
    await createDir(resolvedPath);
  }
  await nodeWriteFile(filePath, data, option);
  if (option?.mode !== undefined) await chmod(filePath, option.mode);
  verbose(`wrote ${filePath} (${size(data)})`);
}

export async function readFile(filePath: string): Promise<string> {
  const content = await nodeReadFile(filePath, 'utf-8');
  verbose(`read ${filePath} (${size(content)})`);
  return content;
}

/** The names of the entries of a folder. */
export async function listDir(path: string): Promise<string[]> {
  const names = await readdir(path);
  verbose(`listed ${path} (${names.length} entries)`);
  return names;
}

export async function deleteFile(path: string): Promise<void> {
  await rm(path);
  verbose(`deleted ${path}`);
}

/** Adds `entry` to the `.gitignore` of `cwd`, creating the file when there is none. Returns whether it changed it. */
export async function ensureGitignore(cwd: string, entry: string): Promise<boolean> {
  const gitignorePath = join(cwd, '.gitignore');
  let content = '';
  try {
    content = await nodeReadFile(gitignorePath, 'utf-8');
  } catch {
    // file does not exist yet
  }
  const lines = content.split('\n').map(l => l.trim());
  if (lines.includes(entry)) {
    verbose(`${gitignorePath} already has ${entry}`);
    return false;
  }
  const suffix = content.length > 0 && !content.endsWith('\n') ? '\n' : '';
  await appendFile(gitignorePath, `${suffix}${entry}\n`, 'utf-8');
  verbose(`appended to ${gitignorePath}: ${entry}`);
  return true;
}

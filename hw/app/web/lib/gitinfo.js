import fs from 'node:fs';
import { getConfig } from './config.js';

// Reads the short commit from a read-only mounted .git (compose mounts it at /repo-git),
// falling back to GIT_COMMIT or "nogit". No git binary needed.
export function shortCommit() {
  const cfg = getConfig();
  if (cfg.gitCommitEnv) return cfg.gitCommitEnv.slice(0, 7);
  const gitDir = process.env.GIT_DIR_PATH || '/repo-git';
  try {
    const head = fs.readFileSync(`${gitDir}/HEAD`, 'utf8').trim();
    if (!head.startsWith('ref:')) return head.slice(0, 7);
    const ref = head.slice(4).trim();
    try {
      return fs.readFileSync(`${gitDir}/${ref}`, 'utf8').trim().slice(0, 7);
    } catch {
      const packed = fs.readFileSync(`${gitDir}/packed-refs`, 'utf8').split('\n');
      const line = packed.find((l) => l.endsWith(` ${ref}`));
      if (line) return line.split(' ')[0].slice(0, 7);
    }
  } catch {
    /* no git metadata */
  }
  return 'nogit';
}

// Run commands on the rented machine (ssh) - or on a local fake home (REMOTE_MODE=local, rehearsal only).
// Env: REMOTE_HOST REMOTE_PORT REMOTE_USER SSH_KEY  (nothing is hardcoded, nothing is printed)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function makeRemote(env = process.env) {
  const mode = env.REMOTE_MODE === 'local' ? 'local' : 'ssh';
  const host = env.REMOTE_HOST || '';
  const port = env.REMOTE_PORT || '22';
  const user = env.REMOTE_USER || 'root';
  const key = env.SSH_KEY || '';
  const localHome = env.LOCAL_HOME || '';
  const sshOpts = [
    '-p', port, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', '-o', 'ServerAliveInterval=5',
    '-o', 'ServerAliveCountMax=2', '-o', `StrictHostKeyChecking=${env.SSH_STRICT || 'accept-new'}`,
  ];
  if (env.SSH_KNOWN_HOSTS) sshOpts.push('-o', `UserKnownHostsFile=${env.SSH_KNOWN_HOSTS}`);
  if (key) sshOpts.push('-i', key, '-o', 'IdentitiesOnly=yes');
  if (process.platform !== 'win32') {
    // Windows OpenSSH has no ControlMaster; elsewhere reuse one connection (much lower latency per call)
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-ssh-'));
    sshOpts.push('-o', 'ControlMaster=auto', '-o', `ControlPath=${dir}/%C`, '-o', 'ControlPersist=120');
  }

  /** run(cmd, {input: string|Buffer, inputFile, timeoutMs}) -> {code, stdout, stderr} ; never throws */
  function run(cmd, opts = {}) {
    const timeoutMs = opts.timeoutMs ?? 15000;
    return new Promise((resolve) => {
      let child;
      if (mode === 'local') {
        child = spawn('sh', ['-c', cmd], { env: { ...process.env, HOME: localHome || process.env.HOME } });
      } else {
        if (!host) return resolve({ code: 255, stdout: '', stderr: 'REMOTE_HOST is not set' });
        child = spawn('ssh', [...sshOpts, `${user}@${host}`, cmd]);
      }
      const out = []; const err = [];
      let done = false;
      const finish = (code, extra = '') => {
        if (done) return; done = true; clearTimeout(timer);
        resolve({ code, stdout: Buffer.concat(out).toString('utf8'), stderr: (Buffer.concat(err).toString('utf8') + extra).slice(0, 2000) });
      };
      const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} finish(124, ' [timeout]'); }, timeoutMs);
      child.stdout.on('data', (d) => out.push(d));
      child.stderr.on('data', (d) => err.push(d));
      child.on('error', (e) => finish(127, String(e.message)));
      child.on('close', (code) => finish(code ?? 1));
      child.stdin.on('error', () => {});
      if (opts.inputFile) fs.createReadStream(opts.inputFile).on('error', () => {}).pipe(child.stdin);
      else { if (opts.input != null) child.stdin.write(opts.input); child.stdin.end(); }
    });
  }

  /** Atomic upload: write under ~/.timelapse_incoming (outside evidence/ and results/ so the recorder never
   *  hashes a half file), then mv into place. One connection, no scp binary needed. */
  async function uploadFile(localPath, remoteDir, remoteName) {
    const q = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
    const rd = remoteDir.startsWith('~/') ? `"$HOME/${remoteDir.slice(2)}"` : q(remoteDir);
    const cmd = `mkdir -p ~/.timelapse_incoming ${rd} && cat > ~/.timelapse_incoming/${remoteName}.part && mv -f ~/.timelapse_incoming/${remoteName}.part ${rd}/${remoteName}`;
    return run(cmd, { inputFile: localPath, timeoutMs: 20000 });
  }
  return { mode, run, uploadFile, describe: () => (mode === 'local' ? `local(${localHome})` : `ssh ${user}@${host}:${port}`) };
}

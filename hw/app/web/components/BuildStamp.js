import { getConfig } from '../lib/config.js';
import { shortCommit } from '../lib/gitinfo.js';

export default function BuildStamp() {
  const cfg = getConfig();
  const parts = [cfg.studentTag, cfg.aiMode, shortCommit(), new Date().toISOString()];
  if (cfg.aiMode === 'gpu' && cfg.instanceId) parts.push(`instance=${cfg.instanceId}`);
  return (
    <footer className="stamp" data-testid="build-stamp">
      {parts.join(' · ')}
    </footer>
  );
}

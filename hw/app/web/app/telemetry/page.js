import { requirePageRole } from '../../lib/guard.js';
import TelemetryView from './TelemetryView.js';

export const dynamic = 'force-dynamic';

export default async function TelemetryPage() {
  await requirePageRole(['admin']);
  return (
    <div className="card">
      <h1>สถานะระบบ</h1>
      <TelemetryView />
    </div>
  );
}

import { requirePageRole } from '../../lib/guard.js';
import { todayBangkok } from '../../lib/repo.js';
import ReportView from './ReportView.js';

export const dynamic = 'force-dynamic';

export default async function ReportPage() {
  await requirePageRole(['reviewer']);
  return (
    <div className="card">
      <h1>รายงานรายวัน</h1>
      <ReportView today={todayBangkok()} />
    </div>
  );
}

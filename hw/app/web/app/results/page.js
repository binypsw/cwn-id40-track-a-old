import { requirePageRole } from '../../lib/guard.js';
import ResultsTable from './ResultsTable.js';

export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  const user = await requirePageRole(['staff', 'reviewer']);
  return (
    <div className="card">
      <h1>ผลตรวจ {user.role === 'staff' ? `(หน่วย ${user.unit})` : '(ทุกหน่วย)'}</h1>
      <ResultsTable canOverride={user.role === 'reviewer'} />
    </div>
  );
}

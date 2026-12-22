import { requireApiRole, json, fail } from '../../../lib/http.js';
import { dailyReport, todayBangkok } from '../../../lib/repo.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireApiRole(['reviewer']);
  if (auth.response) return auth.response;
  const date = new URL(request.url).searchParams.get('date') || todayBangkok();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return fail(400, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD');
  return json({ date, rows: await dailyReport(date) });
}

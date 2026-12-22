import { requireApiRole, fail } from '../../../../lib/http.js';
import { dailyReport, todayBangkok } from '../../../../lib/repo.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireApiRole(['reviewer']);
  if (auth.response) return auth.response;
  const date = new URL(request.url).searchParams.get('date') || todayBangkok();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return fail(400, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD');
  const rows = await dailyReport(date);
  const lines = ['date,unit,total,ok,warn,alert,invalid,error,ok_rate'];
  for (const r of rows) lines.push([r.date, r.unit, r.total, r.ok, r.warn, r.alert, r.invalid, r.error, r.ok_rate].join(','));
  return new Response(`${lines.join('\n')}\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="sitegate_report_${date}.csv"`,
    },
  });
}

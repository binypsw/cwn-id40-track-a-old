'use client';
import { useCallback, useEffect, useState } from 'react';

export default function ReportView({ today }) {
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState([]);

  const load = useCallback(async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    try {
      const res = await fetch(`/api/report?date=${date}`, { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        window.location.href = '/login';
        return;
      }
      const body = await res.json();
      setRows(body.rows || []);
    } catch {
      /* keep rows */
    }
  }, [date]);

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <>
      <label htmlFor="rdate">วันที่ (เวลา Asia/Bangkok)</label>
      <input id="rdate" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="report-date" />
      <a className="btn secondary" style={{ marginLeft: 12, background: '#fff', color: '#0b5cad', border: '1px solid #0b5cad' }} href={`/api/report/csv?date=${date}`} download data-testid="report-export-csv">
        ดาวน์โหลด CSV
      </a>
      <table style={{ marginTop: 16 }}>
        <thead>
          <tr><th>หน่วย</th><th>รวม</th><th>OK</th><th>WARN</th><th>ALERT</th><th>INVALID</th><th>ERROR</th><th>อัตราปกติ (%)</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.unit}
              data-testid="report-row"
              data-unit={r.unit}
              data-ok-rate={r.ok_rate}
              data-alert={r.red ? 'red' : 'none'}
              data-total={r.total}
              data-n-ok={r.ok}
              data-n-warn={r.warn}
              data-n-alert={r.alert}
              data-n-invalid={r.invalid}
              data-n-error={r.error}
            >
              <td>{r.unit}</td><td>{r.total}</td><td>{r.ok}</td><td>{r.warn}</td><td>{r.alert}</td><td>{r.invalid}</td><td>{r.error}</td>
              <td className={r.red ? 'red' : ''}>{r.ok_rate}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">อัตราปกติ = OK ÷ (OK+WARN+ALERT) × 100 ปัดครึ่งขึ้น 1 ตำแหน่ง · ไม่นับ INVALID/ERROR · แดงเมื่อต่ำกว่า 90.0</p>
    </>
  );
}

'use client';
import { useCallback, useEffect, useState } from 'react';

const STATUSES = ['OK', 'WARN', 'ALERT', 'INVALID'];

export default function ResultsTable({ canOverride }) {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [dlg, setDlg] = useState(null); // { id, item, status }
  const [reason, setReason] = useState('');
  const [newStatus, setNewStatus] = useState('OK');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/results', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        window.location.href = '/login';
        return;
      }
      const body = await res.json();
      setItems(body.items || []);
      setLoaded(true);
    } catch {
      /* keep the last list */
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 1000);
    return () => clearInterval(t);
  }, [load]);

  function openDialog(it) {
    setDlg(it);
    setReason('');
    setErr('');
    setNewStatus(STATUSES.includes(it.status) ? it.status : 'OK');
  }

  async function submitOverride() {
    setErr('');
    setBusy(true);
    try {
      const res = await fetch(`/api/items/${dlg.id}/override`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, reason }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(body.error || `แก้ผลไม่สำเร็จ (HTTP ${res.status})`);
      } else {
        setDlg(null);
        await load();
      }
    } catch {
      setErr('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    }
    setBusy(false);
  }

  return (
    <>
      <p className="muted">{loaded ? `${items.length} รายการ · ใหม่อยู่บนสุด · อัปเดตอัตโนมัติทุกวินาที` : 'กำลังโหลด...'}</p>
      <table>
        <thead>
          <tr>
            <th>ไฟล์</th><th>หน่วย</th><th>ด่วน</th><th>สถานะ</th><th>ผลจากโมเดล</th><th>seq</th><th>ลอง</th><th>upstream</th><th>request id</th>
            {canOverride && <th />}
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr
              key={it.id}
              data-testid="result-row"
              data-item={it.item}
              data-unit={it.unit}
              data-urgent={String(it.urgent)}
              data-status={it.status}
              data-original-status={it.original_status ?? ''}
              data-seq={it.seq ?? ''}
              data-attempts={it.attempts}
              data-upstream={it.upstream ?? ''}
              data-request-id={it.request_id ?? ''}
            >
              <td>{it.item}</td>
              <td>{it.unit}</td>
              <td>{it.urgent ? 'ด่วน' : 'ปกติ'}</td>
              <td><span className={`badge ${it.status}`}>{it.status}</span></td>
              <td>{it.original_status ?? ''}</td>
              <td>{it.seq ?? ''}</td>
              <td>{it.attempts}</td>
              <td className="mono">{it.upstream ?? ''}</td>
              <td className="mono">{it.request_id ?? ''}</td>
              {canOverride && (
                <td>
                  {it.state === 'DONE' && (
                    <button type="button" className="secondary" data-testid="override-open" onClick={() => openDialog(it)}>แก้ผล</button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {dlg && (
        <div className="dialog-bg">
          <div className="dialog" role="dialog" aria-modal="true" aria-label="แก้ผล">
            <h2 style={{ marginTop: 0 }}>แก้ผล: {dlg.item}</h2>
            <p className="muted">สถานะปัจจุบัน {dlg.status}</p>
            <label htmlFor="ov-status">สถานะใหม่</label>
            <select id="ov-status" data-testid="override-status" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <label htmlFor="ov-reason">เหตุผล (อย่างน้อย 10 ตัวอักษร)</label>
            <textarea id="ov-reason" rows={3} style={{ width: '100%' }} data-testid="override-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            {err && <div className="error" role="alert" data-testid="override-error">{err}</div>}
            <div className="row">
              <button type="button" disabled={busy} data-testid="override-submit" onClick={submitOverride}>บันทึก</button>
              <button type="button" className="secondary" onClick={() => setDlg(null)}>ยกเลิก</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

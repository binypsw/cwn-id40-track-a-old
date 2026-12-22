'use client';
import { useRef, useState } from 'react';

export default function SubmitForm() {
  const fileRef = useRef(null);
  const urgentRef = useRef(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSend(e) {
    e.preventDefault();
    setError('');
    setOk('');
    const files = Array.from(fileRef.current?.files || []);
    if (files.length === 0) {
      setError('ต้องเลือกไฟล์อย่างน้อย 1 ไฟล์');
      return;
    }
    const fd = new FormData();
    for (const f of files) fd.append('files', f, f.name);
    fd.append('urgent', urgentRef.current?.checked ? 'true' : 'false');
    setBusy(true);
    try {
      const res = await fetch('/api/batches', { method: 'POST', body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const retry = res.headers.get('Retry-After');
        setError(`${body.error || `ส่งไม่สำเร็จ (HTTP ${res.status})`}${retry ? ` (Retry-After: ${retry} วินาที)` : ''}`);
      } else {
        setOk(`รับแล้ว ${body.size} รายการ`);
        fileRef.current.value = '';
      }
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSend}>
      <label htmlFor="files">ไฟล์ภาพ</label>
      <input id="files" type="file" multiple data-testid="submit-files" ref={fileRef} />
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
        <input type="checkbox" data-testid="submit-urgent" ref={urgentRef} /> ด่วน (ภาพของทีมที่ยืนรออยู่หน้าประตู)
      </label>
      <div style={{ marginTop: 14 }}>
        <button type="submit" disabled={busy} data-testid="submit-send">ส่ง</button>
      </div>
      {error && <div className="error" role="alert" data-testid="submit-error">{error}</div>}
      {ok && (
        <div className="success" data-testid="submit-success">
          {ok} · <a href="/results">ดูผลตรวจ</a>
        </div>
      )}
    </form>
  );
}

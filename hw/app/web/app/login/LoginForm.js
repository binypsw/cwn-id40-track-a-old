'use client';
import { useState } from 'react';

export default function LoginForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: fd.get('username'), password: fd.get('password') }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || 'เข้าสู่ระบบไม่สำเร็จ');
        setBusy(false);
        return;
      }
      window.location.href = body.home || '/';
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="username">ชื่อผู้ใช้</label>
      <input id="username" name="username" type="text" autoComplete="username" data-testid="login-username" />
      <label htmlFor="password">รหัสผ่าน</label>
      <input id="password" name="password" type="password" autoComplete="current-password" data-testid="login-password" />
      <div style={{ marginTop: 14 }}>
        <button type="submit" disabled={busy} data-testid="login-submit">เข้าสู่ระบบ</button>
      </div>
      {error && <div className="error" role="alert" data-testid="login-error">{error}</div>}
    </form>
  );
}

'use client';

export default function LogoutButton() {
  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }
  return (
    <button type="button" className="secondary" onClick={logout} style={{ padding: '3px 10px', fontSize: 13, marginLeft: 8 }}>
      ออกจากระบบ
    </button>
  );
}

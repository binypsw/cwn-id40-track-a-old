import { currentUser } from '../lib/auth.js';
import LogoutButton from './LogoutButton.js';

const LINKS = {
  staff: [['/submit', 'ส่งงาน'], ['/results', 'ผลตรวจ']],
  reviewer: [['/results', 'ผลตรวจ'], ['/report', 'รายงาน']],
  admin: [['/telemetry', 'สถานะระบบ']],
};

export default async function NavBar() {
  let user = null;
  try {
    user = await currentUser();
  } catch {
    user = null;
  }
  return (
    <header className="top">
      <span className="brand">SiteGate</span>
      {user && LINKS[user.role].map(([href, label]) => (
        <a key={href} href={href}>{label}</a>
      ))}
      {user ? (
        <span className="who">
          {user.username} ({user.role}{user.unit ? ` · ${user.unit}` : ''}) <LogoutButton />
        </span>
      ) : (
        <a className="who" href="/login">เข้าสู่ระบบ</a>
      )}
    </header>
  );
}

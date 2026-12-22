import LoginForm from './LoginForm.js';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  return (
    <div className="card" style={{ maxWidth: 420 }}>
      <h1>เข้าสู่ระบบ</h1>
      <LoginForm />
    </div>
  );
}

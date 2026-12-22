import { redirect } from 'next/navigation';
import { currentUser } from '../lib/auth.js';

export const dynamic = 'force-dynamic';

const HOME = { staff: '/submit', reviewer: '/results', admin: '/telemetry' };

export default async function Home() {
  const user = await currentUser();
  redirect(user ? HOME[user.role] : '/login');
}

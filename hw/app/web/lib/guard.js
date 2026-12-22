import { redirect } from 'next/navigation';
import { currentUser } from './auth.js';

/** Server-side page guard: wrong or missing session goes back to /login (G12). */
export async function requirePageRole(roles) {
  const user = await currentUser();
  if (!user || !roles.includes(user.role)) redirect('/login');
  return user;
}

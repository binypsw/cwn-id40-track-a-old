import { requirePageRole } from '../../lib/guard.js';
import SubmitForm from './SubmitForm.js';

export const dynamic = 'force-dynamic';

export default async function SubmitPage() {
  const user = await requirePageRole(['staff']);
  return (
    <div className="card">
      <h1>ส่งภาพตรวจอุปกรณ์ความปลอดภัย (หน่วย {user.unit})</h1>
      <p className="muted">เลือกภาพ JPG/PNG ได้ 1-30 ไฟล์ ไฟล์ละไม่เกิน 5 MB · ชุดด่วนมีได้ไม่เกิน 5 ไฟล์</p>
      <SubmitForm />
    </div>
  );
}

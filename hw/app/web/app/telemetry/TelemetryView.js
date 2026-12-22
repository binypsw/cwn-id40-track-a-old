'use client';
import { useEffect, useState } from 'react';

export default function TelemetryView() {
  const [data, setData] = useState({ pending: null, upstreams: [] });

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const res = await fetch('/api/telemetry', { cache: 'no-store' });
        if (res.status === 401 || res.status === 403) {
          window.location.href = '/login';
          return;
        }
        const body = await res.json();
        if (!stop) setData(body);
      } catch {
        /* keep last */
      }
    }
    load();
    const t = setInterval(load, 1000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  return (
    <>
      <p>
        รายการปกติที่รอหรือกำลังประมวลผล: <strong data-testid="telemetry-pending">{data.pending ?? ''}</strong>
      </p>
      <table>
        <thead><tr><th>upstream</th><th>สถานะ</th><th>จำนวนคำตอบ</th></tr></thead>
        <tbody>
          {data.upstreams.map((u) => (
            <tr key={u.upstream} data-testid="upstream-row" data-upstream={u.upstream} data-state={u.state} data-count={u.count}>
              <td className="mono">{u.upstream}</td>
              <td>{u.state}</td>
              <td>{u.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

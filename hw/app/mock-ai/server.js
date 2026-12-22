// mock-ai: stand-in for the GPU /detect service (same API contract as docs/DESIGN.md section 7).
// No dependencies. Result comes from the uploaded filename:
//   p<P>_nh<NH>_nm<NM>_nv<NV>[_anything]  (default p3_nh0_nm0_nv0)
//   name contains "poison" -> always HTTP 500
//   name contains "fail2"  -> HTTP 500 for attempts 1 and 2, normal from attempt 3
// Attempt number: the dispatcher sends X-Attempt. Two replicas sit behind NGINX, so a per-process
// counter would be wrong; without the header we fall back to a per-process counter keyed by
// X-Item-Id (or filename + body hash).

import http from 'node:http';
import crypto from 'node:crypto';

const PORT = parseInt(process.env.PORT || '8000', 10);
const DELAY_MS = parseInt(process.env.MOCK_DELAY_MS || '200', 10);
const NAME = process.env.MOCK_NAME || 'mock-ai';
const fallbackCounts = new Map();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseName(fileName) {
  const base = String(fileName).split(/[\\/]/).pop();
  const m = /^p(\d{1,3})_nh(\d{1,3})_nm(\d{1,3})_nv(\d{1,3})(?!\d)/i.exec(base);
  if (!m) return { P: 3, NH: 0, NM: 0, NV: 0 };
  return { P: +m[1], NH: +m[2], NM: +m[3], NV: +m[4] };
}

function extractFilename(buf) {
  // First multipart part header is always near the start of the body.
  const head = buf.subarray(0, Math.min(buf.length, 4096)).toString('utf8');
  const star = /filename\*=UTF-8''([^;\r\n]+)/i.exec(head);
  if (star) {
    try {
      return decodeURIComponent(star[1]);
    } catch {
      /* fall through */
    }
  }
  const m = /filename="([^"]*)"/i.exec(head);
  return m ? m[1] : '';
}

function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'X-Mock': NAME });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { status: 'ok', name: NAME });
  if (req.method !== 'POST' || !req.url.startsWith('/detect')) return send(res, 404, { error: 'not found' });

  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('error', () => send(res, 400, { error: 'bad request' }));
  req.on('end', async () => {
    const body = Buffer.concat(chunks);
    const fileName = extractFilename(body);
    if (!fileName) return send(res, 400, { error: 'missing file part' });
    await sleep(DELAY_MS);
    const lower = fileName.toLowerCase();

    if (lower.includes('poison')) return send(res, 500, { error: 'poison item' });
    if (lower.includes('fail2')) {
      let attempt = parseInt(req.headers['x-attempt'] || '', 10);
      if (!Number.isInteger(attempt)) {
        const key = req.headers['x-item-id'] || `${fileName}:${crypto.createHash('sha1').update(body).digest('hex')}`;
        attempt = (fallbackCounts.get(key) || 0) + 1;
        fallbackCounts.set(key, attempt);
      }
      if (attempt <= 2) return send(res, 500, { error: `fail2: attempt ${attempt}` });
    }

    const answer = parseName(fileName);
    return send(res, 200, { boxes: [], conf_threshold: 0.25, imgsz: 640, answer });
  });
});

server.keepAliveTimeout = 65000;
server.listen(PORT, '0.0.0.0', () => console.log(`${NAME} listening on :${PORT} delay=${DELAY_MS}ms`));

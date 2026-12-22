// Tiny test-image generator (no dependencies).
// Library: import { makeImage } from './gen-images.mjs'
// CLI:     node hw/test/gen-images.mjs <outDir>   writes the TEST-DATA.md file set
// Images are minimal JPG/PNG byte streams: the mock only reads the filename; the web only checks
// extension + magic bytes + size. Exact sizes are reached by padding after the end marker.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const JPEG_1X1 = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const GIF_1X1 = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** kind: 'jpg' | 'png' | 'gif'. size: optional exact byte length (>= base length). */
export function makeImage(kind = 'jpg', size = 0) {
  const base = kind === 'png' ? PNG_1X1 : kind === 'gif' ? GIF_1X1 : JPEG_1X1;
  if (!size || size <= base.length) return Buffer.from(base);
  return Buffer.concat([base, Buffer.alloc(size - base.length, 0)]);
}

export const MB5 = 5 * 1024 * 1024;

export const RULE_FILES = [
  'p5_nh0_nm0_nv0', 'p5_nh1_nm0_nv0', 'p5_nh2_nm0_nv0', 'p5_nh0_nm1_nv0', 'p5_nh0_nm2_nv0', 'p5_nh0_nm3_nv0',
  'p4_nh0_nm0_nv1', 'p4_nh0_nm0_nv2', 'p4_nh0_nm0_nv3', 'p3_nh0_nm0_nv1', 'p3_nh0_nm0_nv2', 'p1_nh0_nm0_nv1',
  'p0_nh0_nm0_nv0', 'p1_nh0_nm0_nv0', 'p2_nh0_nm0_nv0', 'p15_nh0_nm0_nv0', 'p16_nh0_nm0_nv0', 'p17_nh0_nm0_nv0',
  'p16_nh1_nm0_nv0', 'p5_nh0_nm1_nv3', 'p0_nh1_nm0_nv0',
];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] || path.join(process.cwd(), 'test-images');
  fs.mkdirSync(out, { recursive: true });
  const w = (name, buf) => fs.writeFileSync(path.join(out, name), buf);
  for (const n of RULE_FILES) w(`${n}.jpg`, makeImage('jpg'));
  w('gate.jpg', makeImage('jpg'));
  w('p6_nh0_nm1_nv4_a.jpg', makeImage('jpg'));
  w('p5_nh0_nm0_nv0_exact5mb.jpg', makeImage('jpg', MB5));
  w('p5_nh0_nm0_nv0_over5mb.jpg', makeImage('jpg', MB5 + 1));
  w('p5_nh0_nm0_nv0.png', makeImage('png'));
  w('p5_nh0_nm0_nv0.gif', makeImage('gif'));
  w('p5_nh0_nm0_nv0_fakejpg.jpg', makeImage('gif'));
  w('p5_nh1_nm0_nv0_fail2.jpg', makeImage('jpg'));
  w('p5_nh1_nm0_nv0_poison.jpg', makeImage('jpg'));
  console.log(`wrote ${fs.readdirSync(out).length} files to ${out}`);
}

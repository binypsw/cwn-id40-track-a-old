import './globals.css';
import NavBar from '../components/NavBar.js';
import BuildStamp from '../components/BuildStamp.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'SiteGate', description: 'ตรวจอุปกรณ์ความปลอดภัยหน้าประตูไซต์' };

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>
        <NavBar />
        <main>{children}</main>
        <BuildStamp />
      </body>
    </html>
  );
}

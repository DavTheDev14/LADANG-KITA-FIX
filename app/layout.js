import './globals.css';
import Providers from './providers';
import ActivityTracker from '@/components/ActivityTracker';
import { SiteHeader, SiteFooter } from '@/components/ConditionalChrome';

export const metadata = {
  title: { default: 'Ladang Kita | Hasil Tani Segar', template: '%s | Ladang Kita' },
  description: 'Belanja hasil panen segar langsung dari petani lokal Indonesia.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>
        <Providers>
          <ActivityTracker />
          <SiteHeader />
          {children}
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}

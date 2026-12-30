import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import Header from '@/components/Header';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RasyonPro — Büyükbaş ve Küçükbaş Rasyon Hazırlama & Optimizasyon',
  description:
    'Büyükbaş (süt, besi, buzağı, düve, gebe, kuru dönem) ve küçükbaş (koyun, keçi, kuzu, oğlak) hayvanlar için NRC standartlarında günlük rasyon hesaplama ve en ekonomik yem optimizasyon aracı.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}>
      <body>
        <Header />
        <main className="main-content">{children}</main>
        <footer className="site-footer">
          <div className="container footer-inner">
            <p className="footer-note">
              <strong>RasyonPro</strong> — Hesaplamalar NRC (2001 süt sığırı, 2016 besi sığırı, 2007 küçükbaş) ve
              INRA yem bileşim referanslarına dayanır. Çiftliğinizdeki kaba yemlerin laboratuvar analiz sonuçlarını girerek
              hassasiyeti artırabilir, kritik sürü kararlarında veteriner hekiminize veya zooteknistinize danışabilirsiniz.
            </p>
            <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Tüm analizler KM bazlıdır · ₺/kg taze
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

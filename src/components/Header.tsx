'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpen, Calculator, LogOut, Sprout, Wheat } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Rasyon Hazırla', icon: Calculator },
  { href: '/yemler', label: 'Yem Kütüphanesi', icon: Wheat },
  { href: '/rehber', label: 'Besleme Rehberi', icon: BookOpen },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  if (pathname === '/giris') {
    return null;
  }

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setLoggingOut(false);
      router.replace('/giris');
      router.refresh();
    }
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Sprout size={21} strokeWidth={2.2} />
          </span>
          <span>
            <span className="brand-title" style={{ display: 'block' }}>
              RasyonPro
            </span>
            <span className="brand-sub" style={{ display: 'block' }}>
              Büyükbaş &amp; Küçükbaş Besleme
            </span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Ana navigasyon">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link key={href} href={href} className={`nav-link ${active ? 'active' : ''}`}>
                <Icon size={16} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="header-actions">
          <span className="header-meta-tag">NRC 2001 · 2007 · 2016</span>
          <button
            type="button"
            id="btn-logout"
            className="btn btn-secondary btn-sm btn-logout"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            title="Güvenli çıkış yap"
          >
            <LogOut size={14} />
            <span>Çıkış</span>
          </button>
        </div>
      </div>
    </header>
  );
}

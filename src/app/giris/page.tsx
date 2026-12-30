import { Suspense } from 'react';
import type { Metadata } from 'next';
import LoginForm from '@/components/LoginForm';

export const metadata: Metadata = {
  title: 'Giriş Yap — RasyonPro',
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="login-shell">
          <div className="login-card" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
            Yükleniyor...
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

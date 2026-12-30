'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { sanitizeNextPath } from '@/lib/auth';
import { Eye, EyeOff, Lock, ShieldCheck, Sprout } from 'lucide-react';

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get('next'));

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Lütfen giriş şifresini yazın.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password,
          rememberMe,
          next: nextPath,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Giriş yapılamadı. Lütfen tekrar deneyin.');
        return;
      }

      const target = sanitizeNextPath(data.redirectTo ?? nextPath);
      router.replace(target);
      router.refresh();
    } catch {
      setError('Bağlantı hatası oluştu. Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            <Sprout size={23} strokeWidth={2.2} />
          </span>
          <div>
            <h1 className="login-title">RasyonPro</h1>
            <p className="login-subtitle">Büyükbaş &amp; Küçükbaş Besleme Paneli</p>
          </div>
        </div>

        <p className="login-desc">
          Devam etmek için yetkili erişim şifresini girin. Oturumunuz imzalı ve güvenli çerez ile korunur.
        </p>

        {error && (
          <div id="login-error" className="login-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <label className="input-field">
            <span className="field-label">Erişim Şifresi</span>
            <div className="password-wrap">
              <Lock size={16} className="password-lead-icon" aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                id="input-login-password"
                className="input-control password-input"
                autoComplete="current-password"
                autoFocus
                placeholder="Şifrenizi girin"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
              />
              <button
                type="button"
                id="btn-toggle-password"
                className="password-toggle-btn"
                aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <label className="login-remember">
            <input
              type="checkbox"
              id="check-remember-me"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <span>Oturumu 7 gün açık tut</span>
          </label>

          <button
            type="submit"
            id="btn-login-submit"
            className="btn btn-primary login-submit"
            disabled={submitting}
          >
            <ShieldCheck size={17} />
            <span>{submitting ? 'Kontrol ediliyor...' : 'Giriş Yap'}</span>
          </button>
        </form>

        <div className="login-footnote">
          5 hatalı denemede brute-force koruması devreye girer ve giriş geçici olarak kilitlenir.
        </div>
      </div>
    </div>
  );
}

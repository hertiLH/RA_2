import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';

interface AdminAuthGateProps {
  onAuthenticated: (token: string, username: string) => void;
  onCancel: () => void;
}

interface StatusResponse {
  configured: boolean;
  usernameHint: string;
  authenticated: boolean;
  username?: string;
  source: 'env' | 'claimed' | 'unconfigured';
}

export function AdminAuthGate({ onAuthenticated, onCancel }: AdminAuthGateProps) {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [username, setUsername] = useState('herti');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: StatusResponse) => {
        if (!active) return;
        setConfigured(Boolean(data.configured));
        if (data.usernameHint) {
          setUsername(data.usernameHint);
        }
      })
      .catch(() => {
        if (!active) return;
        setError('Tidak dapat terhubung ke server autentikasi. Coba muat ulang halaman.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }

    if (!configured) {
      if (password.length < 6) {
        setError('Password minimal 6 karakter.');
        return;
      }
    }

    try {
      setSubmitting(true);
      const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
      });
      const data = (await res.json()) as { token?: string; username?: string; error?: string };

      if (!res.ok || !data.token) {
        setError(data.error || 'Autentikasi gagal. Periksa kembali data login.');
        return;
      }

      onAuthenticated(data.token, data.username || cleanUser);
    } catch {
      setError('Gagal menghubungi server autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-5 py-12">
      <div className="animate-fade-in rounded-2xl bg-white p-7 shadow-sm md:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#191C21] text-white">
            {configured ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#191C21]">
            {loading
              ? 'Memeriksa Akses Admin...'
              : configured
                ? 'Login Admin AR_2'
                : 'Aktivasi Akun Admin'}
          </h1>
          <p className="mt-1.5 text-sm text-[#191C21]/60">
            {loading
              ? 'Menghubungkan ke server autentikasi.'
              : configured
                ? 'Masukkan username dan password admin untuk mengelola toko secara real-time.'
                : 'Atur password admin pertama kali untuk mengunci panel pengelolaan AR_2.'}
          </p>
        </div>

        {!loading && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-user" className="mb-1.5 block text-xs font-semibold text-[#191C21]">
                Username
              </label>
              <input
                id="admin-user"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="herti"
                className="h-11 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3.5 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="mb-1.5 block text-xs font-semibold text-[#191C21]">
                {configured ? 'Password' : 'Buat Password Admin'}
              </label>
              <div className="relative">
                <input
                  id="admin-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={configured ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={configured ? 'Masukkan password' : 'Minimal 6 karakter'}
                  className="h-11 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] pl-3.5 pr-11 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#191C21]/55 hover:bg-[#ECEAE4] hover:text-[#191C21]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {!configured && (
              <p className="rounded-lg bg-[#F7F6F3] p-3 text-xs leading-relaxed text-[#191C21]/70">
                Password akan di-hash di server. Untuk penyimpanan permanen lintas restart, atur juga{' '}
                <code className="font-mono text-[#191C21]">ADMIN_USERNAME</code> dan{' '}
                <code className="font-mono text-[#191C21]">ADMIN_PASSWORD</code> pada panel Secrets.
              </p>
            )}

            {error && (
              <p className="rounded-lg bg-[#E0624F]/10 px-3.5 py-2.5 text-xs font-medium text-[#C84D3B]">
                {error}
              </p>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="h-11 rounded-lg border border-[#191C21]/20 bg-white px-4 text-sm font-semibold text-[#191C21] transition hover:bg-[#ECEAE4]"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 flex-1 rounded-lg bg-[#191C21] text-sm font-semibold text-white transition hover:bg-[#2A2F38] disabled:opacity-50"
              >
                {submitting
                  ? 'Memverifikasi...'
                  : configured
                    ? 'Masuk ke Admin'
                    : 'Aktifkan & Masuk'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

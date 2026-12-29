import { useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { auth, db } from '../lib/firebase';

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
  const [serverAvailable, setServerAvailable] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [username, setUsername] = useState('herti');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('static-host');
        }
        return (await res.json()) as StatusResponse;
      })
      .then((data) => {
        if (!active) return;
        setServerAvailable(true);
        setConfigured(Boolean(data.configured));
        if (data.usernameHint) {
          setUsername(data.usernameHint);
        }
      })
      .catch(() => {
        // Running on static hosting (Vercel / Netlify / Firebase Hosting) without server.ts
        if (!active) return;
        setServerAvailable(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setError('');
    try {
      setGoogleLoading(true);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;

      if (!user.emailVerified) {
        await signOut(auth);
        setError('Email akun Google belum terverifikasi.');
        return;
      }

      const ownerRef = doc(db, 'meta', 'admin_owner');
      const ownerSnap = await getDoc(ownerRef);
      const displayLabel = (user.displayName || user.email || 'Admin AR_2').slice(0, 120);

      if (!ownerSnap.exists()) {
        await setDoc(ownerRef, {
          uid: user.uid,
          displayName: displayLabel,
          claimedAt: new Date().toISOString(),
        });
      } else {
        const ownerData = ownerSnap.data() as { uid?: string };
        if (ownerData.uid !== user.uid) {
          await signOut(auth);
          setError('Akun Google ini bukan pemilik admin AR_2 yang terdaftar.');
          return;
        }
      }

      const idToken = await user.getIdToken();
      onAuthenticated(`firebase:${idToken}`, displayLabel);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setError(
          'Domain ini belum diizinkan di Firebase Console. Tambahkan domain Vercel/Netlify Anda di Authentication → Settings → Authorized domains.'
        );
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        setError('Login Google belum diaktifkan di Firebase Console (Authentication → Sign-in method).');
        return;
      }
      setError('Gagal masuk dengan akun Google. Silakan coba lagi.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }

    if (!configured && password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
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
      setError('Gagal menghubungi server autentikasi. Gunakan tombol Masuk dengan Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-5 py-12">
      <div className="animate-fade-in rounded-2xl bg-white p-7 shadow-sm md:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#191C21] text-white">
            {configured || !serverAvailable ? (
              <Lock className="h-5 w-5" />
            ) : (
              <ShieldCheck className="h-5 w-5" />
            )}
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#191C21]">
            {loading
              ? 'Memeriksa Akses Admin...'
              : serverAvailable && !configured
                ? 'Aktivasi Akun Admin'
                : 'Login Admin AR_2'}
          </h1>
          <p className="mt-1.5 text-sm text-[#191C21]/60">
            {loading
              ? 'Menyiapkan metode login.'
              : serverAvailable
                ? configured
                  ? 'Masuk dengan akun Google atau username dan password admin.'
                  : 'Atur password admin pertama kali atau langsung masuk dengan Google.'
                : 'Masuk dengan akun Google untuk mengelola toko secara real-time di Vercel, Netlify, atau Firebase Hosting.'}
          </p>
        </div>

        {!loading && (
          <div className="mt-6 space-y-4">
            <button
              type="button"
              disabled={googleLoading || submitting}
              onClick={handleGoogleSignIn}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[#191C21]/20 bg-white px-4 text-sm font-semibold text-[#191C21] transition hover:bg-[#F7F6F3] disabled:opacity-50"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.45c-.28 1.5-1.12 2.77-2.38 3.62v3h3.85c2.25-2.07 3.57-5.13 3.57-8.83z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.85-3c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.28v3.1C3.25 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.25 14.27A7.18 7.18 0 0 1 4.88 12c0-.79.14-1.56.37-2.27v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l3.97-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.7 1.28 6.63l3.97 3.1c.95-2.85 3.61-4.97 6.75-4.97z"
                />
              </svg>
              <span>{googleLoading ? 'Menghubungkan Google...' : 'Masuk dengan Google'}</span>
            </button>

            {!serverAvailable && (
              <p className="rounded-lg bg-[#F7F6F3] p-3 text-xs leading-relaxed text-[#191C21]/70">
                Akun Google pertama yang masuk akan otomatis menjadi pemilik admin AR_2 dan terkunci
                aman di Firebase.
              </p>
            )}

            {serverAvailable && (
              <>
                <div className="flex items-center gap-3 text-[11px] font-medium text-[#191C21]/45">
                  <span className="h-px flex-1 bg-[#191C21]/10" />
                  <span>atau gunakan username</span>
                  <span className="h-px flex-1 bg-[#191C21]/10" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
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
                      disabled={submitting || googleLoading}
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
              </>
            )}

            {!serverAvailable && error && (
              <p className="rounded-lg bg-[#E0624F]/10 px-3.5 py-2.5 text-xs font-medium text-[#C84D3B]">
                {error}
              </p>
            )}

            {!serverAvailable && (
              <button
                type="button"
                onClick={onCancel}
                className="h-10 w-full rounded-lg border border-[#191C21]/20 bg-white px-4 text-xs font-semibold text-[#191C21] transition hover:bg-[#ECEAE4]"
              >
                Kembali ke Toko
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

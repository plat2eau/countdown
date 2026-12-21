'use client';
import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
export default function LoginPage() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setError(error.message); return; }
      location.href = new URLSearchParams(location.search).get('next') || '/admin/';
    } catch { setError('Sign in failed. Please try again.'); }
    finally { setLoading(false); }
  }
  return <main className="login"><form onSubmit={submit} aria-busy={loading}><p className="pass-brand">BACKYARD <b>HQ</b></p><h1>Sign in</h1><label>Email address<input disabled={loading} required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} /></label><label>Password<input disabled={loading} required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} /></label><button disabled={loading}>{loading?'Signing in…':'Continue'}</button>{error&&<p role="alert">{error}</p>}</form></main>;
}

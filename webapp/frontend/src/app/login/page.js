'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const router = require('next/navigation').useRouter();

  const handleLogin = async (e) => {
    e.preventDefault(); setError('');
    try {
      const res = await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,password}) });
      const data = await res.json();
      if (!data.token) throw new Error(data.error);
      localStorage.setItem('lw_token', data.token);
      router.push('/dashboard');
      window.location.reload();
    } catch(err) { setError(err.message); }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-10 h-10 bg-lime rounded-xl mx-auto" />
          <h1 className="mt-3 font-display text-3xl">Welcome back</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in to your Lanework workspace</p>
        </div>
        <form onSubmit={handleLogin} className="bg-surface border border-hairline rounded-2xl p-8 space-y-5">
          {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
          <div><label className="text-sm font-medium">Email</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required className="w-full mt-1.5 px-4 py-3 rounded-xl bg-background border border-hairline text-foreground outline-none focus:border-lime/50" placeholder="you@company.com" /></div>
          <div><label className="text-sm font-medium">Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required className="w-full mt-1.5 px-4 py-3 rounded-xl bg-background border border-hairline text-foreground outline-none focus:border-lime/50" placeholder="••••••••" /></div>
          <button className="w-full py-3 rounded-xl bg-lime text-background font-semibold hover:brightness-110">Sign In</button>
          <p className="text-center text-sm text-muted-foreground">Don't have an account? <a href="/register" className="text-lime hover:underline">Register</a></p>
        </form>
      </div>
    </div>
  );
}
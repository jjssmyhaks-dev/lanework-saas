'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const [form, setForm] = useState({ name:'', company:'', email:'', password:'' });
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault(); setError('');
    try {
      const res = await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ name:form.name, email:form.email, password:form.password, companyName:form.company }) });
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
          <h1 className="mt-3 font-display text-3xl">Create your workspace</h1>
          <p className="mt-2 text-sm text-muted-foreground">Free to get started.</p>
        </div>
        <form onSubmit={handleSubmit} className="bg-surface border border-hairline rounded-2xl p-8 space-y-4">
          {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
          {['name','company','email','password'].map(f => (
            <div key={f}><label className="text-sm font-medium capitalize">{f==='company'?'Company Name':f}</label>
              <input type={f==='password'?'password':f==='email'?'email':'text'} value={form[f]} onChange={e=>setForm({...form,[f]:e.target.value})} required={f!=='company'} className="w-full mt-1.5 px-4 py-3 rounded-xl bg-background border border-hairline text-foreground outline-none focus:border-lime/50" placeholder={f==='password'?'Min 8 characters':''} />
            </div>
          ))}
          <button className="w-full py-3 rounded-xl bg-lime text-background font-semibold hover:brightness-110">Create Workspace</button>
          <p className="text-center text-sm text-muted-foreground">Already have an account? <a href="/login" className="text-lime hover:underline">Sign in</a></p>
        </form>
      </div>
    </div>
  );
}
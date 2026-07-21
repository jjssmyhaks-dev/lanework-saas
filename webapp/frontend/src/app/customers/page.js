'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    setLoading(true);
    try { const d = await api('/customers?search='+search); setCustomers(d.customers); } catch(e) {}
    setLoading(false);
  };
  useEffect(() => { load(); }, [search]);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try { await api('/customers', { method:'POST', body:JSON.stringify(Object.fromEntries(fd)) }); setShowForm(false); load(); } catch(err) { alert(err.message); }
  };

  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6"><div><h1 className="text-2xl font-display">Customers</h1></div><button onClick={()=>setShowForm(true)} className="px-3 py-2 rounded-lg bg-lime text-background text-sm font-semibold">+ Add</button></div>
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search..." className="px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm max-w-xs mb-6" />
      {showForm && (
        <div className="bg-surface border border-hairline rounded-2xl p-6 mb-6">
          <h2 className="font-display text-lg mb-4">New Customer</h2>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {['name','email','phone','whatsappPhone'].map(f => <div key={f}><label className="text-xs text-muted-foreground capitalize">{f==='whatsappPhone'?'WhatsApp':f}</label><input name={f} type={f==='email'?'email':'text'} className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" required={f==='name'} /></div>)}
            <div className="md:col-span-3 flex gap-2"><button className="px-4 py-2 rounded-lg bg-lime text-background text-sm font-semibold">Add</button><button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2 rounded-lg bg-surface border border-hairline text-sm">Cancel</button></div>
          </form>
        </div>
      )}
      {loading ? <p className="text-center py-10 text-muted-foreground">Loading...</p> : (
        <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <table className="w-full"><thead><tr className="border-b border-hairline text-left"><th className="p-3 text-xs text-muted-foreground uppercase">Name</th><th className="p-3 text-xs text-muted-foreground uppercase">Email</th><th className="p-3 text-xs text-muted-foreground uppercase">Phone</th><th className="p-3 text-xs text-muted-foreground uppercase">WhatsApp</th></tr></thead>
            <tbody>{customers.length===0 ? <tr><td colSpan={4} className="p-12 text-center text-muted-foreground">No customers.</td></tr>
            : customers.map(c => <tr key={c.id} className="border-b border-hairline hover:bg-surface2/50"><td className="p-3 text-sm font-medium">{c.name}</td><td className="p-3 text-sm">{c.email||'—'}</td><td className="p-3 text-sm">{c.phone||'—'}</td><td className="p-3 text-sm">{c.whatsapp_phone||'—'}</td></tr>)}</tbody></table>
        </div>
      )}
    </AppLayout>
  );
}
'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';

export default function ShipmentsPage() {
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ trackingNumber:'', carrier:'', customerName:'', customerPhone:'', status:'pending', estimatedDelivery:'', weightKg:'', packageCount:'1' });

  const load = async () => {
    setLoading(true);
    const p = new URLSearchParams();
    if (statusFilter) p.set('status', statusFilter);
    if (search) p.set('search', search);
    try { const d = await api('/shipments?'+p); setShipments(d.shipments); } catch(e) {}
    setLoading(false);
  };
  useEffect(() => { load(); }, [search, statusFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api('/shipments', { method:'POST', body:JSON.stringify({ ...form, weightKg:parseFloat(form.weightKg)||0, packageCount:parseInt(form.packageCount)||1 }) });
      setShowForm(false); load();
    } catch(err) { alert(err.message); }
  };

  const handleFileImport = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.csv,.xlsx,.xls';
    input.onchange = async () => {
      if (!input.files[0]) return;
      const fd = new FormData(); fd.append('file', input.files[0]);
      const t = localStorage.getItem('lw_token');
      const r = await fetch('/api/import/shipments', { method:'POST', headers:{'Authorization':'Bearer '+t}, body:fd });
      const d = await r.json();
      alert(d.message || 'Imported!');
      load();
    };
    input.click();
  };

  const badge = (s) => {
    const c = { pending:'bg-yellow-400/10 text-yellow-400', in_transit:'bg-blue-400/10 text-blue-400', delivered:'bg-lime/10 text-lime', delayed:'bg-red-400/10 text-red-400' };
    return <span className={`text-xs px-2 py-0.5 rounded-full ${c[s]||'bg-surface2 text-muted-foreground'}`}>{s?.replace(/_/g,' ')}</span>;
  };

  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div><h1 className="text-2xl font-display">Shipments</h1><p className="text-sm text-muted-foreground">{shipments.length} shipments</p></div>
        <div className="flex gap-2">
          <button onClick={handleFileImport} className="px-3 py-2 rounded-lg bg-surface border border-hairline text-sm hover:bg-surface2">📂 Import CSV</button>
          <button onClick={() => { setForm({ trackingNumber:'', carrier:'', customerName:'', customerPhone:'', status:'pending', estimatedDelivery:'', weightKg:'', packageCount:'1' }); setShowForm(true); }} className="px-3 py-2 rounded-lg bg-lime text-background text-sm font-semibold hover:brightness-110">+ New</button>
        </div>
      </div>

      <div className="flex gap-3 mb-6 flex-wrap">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." className="px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm max-w-xs outline-none focus:border-lime/50" />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm outline-none">
          <option value="">All Status</option>
          <option value="pending">Pending</option><option value="in_transit">In Transit</option><option value="delivered">Delivered</option><option value="delayed">Delayed</option>
        </select>
      </div>

      {showForm && (
        <div className="bg-surface border border-hairline rounded-2xl p-6 mb-6">
          <h2 className="font-display text-lg mb-4">New Shipment</h2>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[{n:'trackingNumber',l:'Tracking # *'},{n:'carrier',l:'Carrier'},{n:'customerName',l:'Customer'},{n:'customerPhone',l:'Phone'},{n:'status',l:'Status',t:'select',o:['pending','in_transit','delivered','delayed']},{n:'estimatedDelivery',l:'ETA',t:'datetime-local'},{n:'weightKg',l:'Weight (kg)',t:'number'},{n:'packageCount',l:'Packages',t:'number'}].map(f => (
              <div key={f.n}><label className="text-xs text-muted-foreground">{f.l}</label>
                {f.t==='select' ? <select value={form[f.n]} onChange={e=>setForm({...form,[f.n]:e.target.value})} className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm">{f.o.map(o=><option key={o} value={o}>{o.replace(/_/g,' ')}</option>)}</select>
                : <input type={f.t||'text'} value={form[f.n]} onChange={e=>setForm({...form,[f.n]:e.target.value})} required={f.l.includes('*')} className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm outline-none focus:border-lime/50" />}
              </div>
            ))}
            <div className="md:col-span-3 flex gap-2">
              <button className="px-4 py-2 rounded-lg bg-lime text-background text-sm font-semibold hover:brightness-110">Create</button>
              <button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2 rounded-lg bg-surface border border-hairline text-sm hover:bg-surface2">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading ? <p className="text-center py-10 text-muted-foreground">Loading...</p> : (
        <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead><tr className="border-b border-hairline text-left"><th className="p-3 text-xs font-medium text-muted-foreground uppercase">Tracking #</th><th className="p-3 text-xs font-medium text-muted-foreground uppercase">Carrier</th><th className="p-3 text-xs font-medium text-muted-foreground uppercase">Customer</th><th className="p-3 text-xs font-medium text-muted-foreground uppercase">Status</th><th className="p-3 text-xs font-medium text-muted-foreground uppercase">ETA</th></tr></thead>
            <tbody>
              {shipments.length===0 ? <tr><td colSpan={5} className="p-12 text-center text-muted-foreground">No shipments yet.</td></tr>
              : shipments.map(s => (
                <tr key={s.id} className="border-b border-hairline hover:bg-surface2/50">
                  <td className="p-3 text-sm font-mono">{s.tracking_number||'—'}</td>
                  <td className="p-3 text-sm">{s.carrier||'—'}</td>
                  <td className="p-3 text-sm">{s.customer_name||'—'}</td>
                  <td className="p-3">{badge(s.status)}</td>
                  <td className="p-3 text-sm text-muted-foreground">{s.estimated_delivery?new Date(s.estimated_delivery).toLocaleDateString():'—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppLayout>
  );
}
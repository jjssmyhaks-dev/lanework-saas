'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ sku:'', name:'', category:'', location:'', quantityOnHand:'0', reorderPoint:'0', unitCost:'0' });

  const load = async () => {
    setLoading(true);
    try { const d = await api('/inventory?search='+search); setItems(d.items); } catch(e) {}
    setLoading(false);
  };
  useEffect(() => { load(); }, [search]);

  const handleSave = async (e) => {
    e.preventDefault();
    try { await api('/inventory', { method:'POST', body:JSON.stringify(form) }); setShowForm(false); load(); } catch(err) { alert(err.message); }
  };

  const handleImport = () => {
    const input = document.createElement('input'); input.type='file'; input.accept='.csv,.xlsx,.xls';
    input.onchange = async () => {
      if(!input.files[0]) return;
      const fd = new FormData(); fd.append('file', input.files[0]);
      const t = localStorage.getItem('lw_token');
      const r = await fetch('/api/import/inventory', { method:'POST', headers:{'Authorization':'Bearer '+t}, body:fd });
      alert((await r.json()).message || 'Imported!');
      load();
    };
    input.click();
  };

  const adjust = async (id) => {
    const qty = prompt('Quantity adjustment (+add, -remove):');
    if(!qty) return;
    await api('/inventory/'+id+'/adjust', { method:'POST', body:JSON.stringify({ quantity:parseInt(qty), adjustmentType:'manual' }) });
    load();
  };

  const inp = (f, r) => <div><label className="text-xs text-muted-foreground">{f.l}</label><input type={f.t||'text'} value={form[f.n]} onChange={e=>setForm({...form,[f.n]:e.target.value})} required={r} className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm outline-none focus:border-lime/50" /></div>;

  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div><h1 className="text-2xl font-display">Inventory</h1><p className="text-sm text-muted-foreground">{items.length} items</p></div>
        <div className="flex gap-2">
          <button onClick={handleImport} className="px-3 py-2 rounded-lg bg-surface border border-hairline text-sm hover:bg-surface2">📂 Import</button>
          <button onClick={() => { setForm({ sku:'', name:'', category:'', location:'', quantityOnHand:'0', reorderPoint:'0', unitCost:'0' }); setShowForm(true); }} className="px-3 py-2 rounded-lg bg-lime text-background text-sm font-semibold hover:brightness-110">+ Add Item</button>
        </div>
      </div>
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search SKU or name..." className="px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm max-w-xs mb-6 outline-none focus:border-lime/50" />

      {showForm && (
        <div className="bg-surface border border-hairline rounded-2xl p-6 mb-6">
          <h2 className="font-display text-lg mb-4">Add Item</h2>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[{n:'sku',l:'SKU *'},{n:'name',l:'Name'},{n:'category',l:'Category'},{n:'location',l:'Location'},{n:'quantityOnHand',l:'Quantity'},{n:'reorderPoint',l:'Reorder Point'},{n:'unitCost',l:'Unit Cost'}].map(f => inp(f, f.l.includes('*')))}
            <div className="md:col-span-3 flex gap-2">
              <button className="px-4 py-2 rounded-lg bg-lime text-background text-sm font-semibold hover:brightness-110">Add</button>
              <button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2 rounded-lg bg-surface border border-hairline text-sm hover:bg-surface2">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading ? <p className="text-center py-10 text-muted-foreground">Loading...</p> : (
        <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead><tr className="border-b border-hairline text-left"><th className="p-3 text-xs text-muted-foreground uppercase">SKU</th><th className="p-3 text-xs text-muted-foreground uppercase">Name</th><th className="p-3 text-xs text-muted-foreground uppercase">Category</th><th className="p-3 text-xs text-muted-foreground uppercase">Location</th><th className="p-3 text-xs text-muted-foreground uppercase">Qty</th><th className="p-3 text-xs text-muted-foreground uppercase">Status</th><th className="p-3 text-xs text-muted-foreground uppercase"></th></tr></thead>
            <tbody>
              {items.length===0 ? <tr><td colSpan={7} className="p-12 text-center text-muted-foreground">No items.</td></tr>
              : items.map(i => (
                <tr key={i.id} className="border-b border-hairline hover:bg-surface2/50">
                  <td className="p-3 text-sm font-mono">{i.sku}</td><td className="p-3 text-sm font-medium">{i.name||'—'}</td><td className="p-3 text-sm">{i.category||'—'}</td><td className="p-3 text-sm">{i.location||'—'}</td>
                  <td className="p-3 text-sm font-mono" style={{color:i.low_stock_alert?'#facc15':''}}>{i.quantity_on_hand}</td>
                  <td className="p-3">{i.low_stock_alert?<span className="text-xs px-2 py-0.5 rounded-full bg-yellow-400/10 text-yellow-400">Low Stock</span>:<span className="text-xs px-2 py-0.5 rounded-full bg-lime/10 text-lime">In Stock</span>}</td>
                  <td className="p-3"><button onClick={()=>adjust(i.id)} className="text-xs text-lime hover:underline">Adjust</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppLayout>
  );
}
'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';

export default function RoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    setLoading(true);
    try { const d = await api('/routes'); setRoutes(d.routes); } catch(e) {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    let stops = [];
    try { stops = JSON.parse(fd.get('stops') || '[]'); } catch {}
    try { await api('/routes', { method:'POST', body:JSON.stringify({ name:fd.get('name'), date:fd.get('date'), driverName:fd.get('driverName'), vehicleName:fd.get('vehicleName'), stops }) }); setShowForm(false); load(); } catch(err) { alert(err.message); }
  };

  const optimize = async (id) => { await api('/routes/'+id+'/optimize', { method:'PUT' }); load(); };

  const badge = (s) => {
    const c = { pending:'bg-yellow-400/10 text-yellow-400', assigned:'bg-purple-400/10 text-purple-400', in_progress:'bg-blue-400/10 text-blue-400', completed:'bg-lime/10 text-lime', cancelled:'bg-gray-400/10 text-gray-400' };
    return <span className={`text-xs px-2 py-0.5 rounded-full ${c[s]||'bg-surface2 text-muted-foreground'}`}>{s?.replace(/_/g,' ')}</span>;
  };

  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6"><div><h1 className="text-2xl font-display">Routes</h1></div><button onClick={()=>setShowForm(true)} className="px-3 py-2 rounded-lg bg-lime text-background text-sm font-semibold">+ New Route</button></div>
      {showForm && (
        <div className="bg-surface border border-hairline rounded-2xl p-6 mb-6">
          <h2 className="font-display text-lg mb-4">New Route</h2>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="text-xs text-muted-foreground">Name *</label><input name="name" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" required /></div>
            <div><label className="text-xs text-muted-foreground">Date</label><input name="date" type="date" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div>
            <div><label className="text-xs text-muted-foreground">Driver</label><input name="driverName" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div>
            <div><label className="text-xs text-muted-foreground">Vehicle</label><input name="vehicleName" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div>
            <div className="md:col-span-2"><label className="text-xs text-muted-foreground">Stops (JSON)</label><textarea name="stops" rows={3} className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" placeholder='[{"location":{"lat":12.97,"lng":77.59,"address":"MG Road"},"type":"delivery"}]' /></div>
            <div className="md:col-span-2 flex gap-2"><button className="px-4 py-2 rounded-lg bg-lime text-background text-sm font-semibold">Create</button><button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2 rounded-lg bg-surface border border-hairline text-sm">Cancel</button></div>
          </form>
        </div>
      )}
      {loading ? <p className="text-center py-10 text-muted-foreground">Loading...</p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {routes.length===0 ? <div className="col-span-full bg-surface border border-hairline rounded-2xl p-12 text-center text-muted-foreground">No routes created yet.</div>
          : routes.map(r => (
            <div key={r.id} className="bg-surface border border-hairline rounded-2xl p-6 space-y-3">
              <div className="flex justify-between"><h3 className="font-display text-lg">{r.name||'Untitled'}</h3>{badge(r.status)}</div>
              <div className="space-y-1.5 text-sm"><div className="flex justify-between"><span className="text-muted-foreground">Driver</span><span>{r.driver_name||'—'}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Vehicle</span><span>{r.vehicle_name||'—'}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Stops</span><span>{r.total_stops||0}</span></div></div>
              <button onClick={()=>optimize(r.id)} className="w-full px-3 py-2 rounded-lg bg-surface2 border border-hairline text-sm hover:bg-surface">Optimize</button>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
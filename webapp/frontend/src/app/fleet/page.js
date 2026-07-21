'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';

export default function FleetPage() {
  const [tab, setTab] = useState('drivers');
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name:'', licenseNumber:'', phone:'', email:'', vin:'', licensePlate:'', vehicleType:'truck', capacityWeightKg:'' });

  const load = async () => {
    setLoading(true);
    try { const [d,v]=await Promise.all([api('/fleet/drivers'),api('/fleet/vehicles')]); setDrivers(d.drivers); setVehicles(v.vehicles); } catch(e) {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd);
    if (tab==='vehicles') body.capacityWeightKg = parseFloat(body.capacityWeightKg)||0;
    try { await api('/fleet/'+(tab==='drivers'?'drivers':'vehicles'), { method:'POST', body:JSON.stringify(body) }); setShowForm(false); load(); } catch(err) { alert(err.message); }
  };

  const badge = (s) => {
    const c = { active:'bg-lime/10 text-lime', inactive:'bg-gray-400/10 text-gray-400', maintenance:'bg-yellow-400/10 text-yellow-400' };
    return <span className={`text-xs px-2 py-0.5 rounded-full ${c[s]||'bg-surface2 text-muted-foreground'}`}>{s}</span>;
  };

  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6"><div><h1 className="text-2xl font-display">Fleet & Drivers</h1></div><button onClick={()=>{setForm({name:'',licenseNumber:'',phone:'',email:'',vin:'',licensePlate:'',vehicleType:'truck',capacityWeightKg:''});setShowForm(true)}} className="px-3 py-2 rounded-lg bg-lime text-background text-sm font-semibold">+ New {tab==='drivers'?'Driver':'Vehicle'}</button></div>
      <div className="flex gap-2 mb-6 border-b border-hairline pb-2">
        <button onClick={()=>setTab('drivers')} className={`px-4 py-2 rounded-lg text-sm ${tab==='drivers'?'bg-lime/10 text-lime':'text-muted-foreground'}`}>Drivers ({drivers.length})</button>
        <button onClick={()=>setTab('vehicles')} className={`px-4 py-2 rounded-lg text-sm ${tab==='vehicles'?'bg-lime/10 text-lime':'text-muted-foreground'}`}>Vehicles ({vehicles.length})</button>
      </div>
      {showForm && (
        <div className="bg-surface border border-hairline rounded-2xl p-6 mb-6">
          <h2 className="font-display text-lg mb-4">New {tab==='drivers'?'Driver':'Vehicle'}</h2>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tab==='drivers' ? (
              <><div><label className="text-xs text-muted-foreground">Name *</label><input name="name" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" required /></div>
               <div><label className="text-xs text-muted-foreground">License #</label><input name="licenseNumber" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div>
               <div><label className="text-xs text-muted-foreground">Phone</label><input name="phone" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div>
               <div><label className="text-xs text-muted-foreground">Email</label><input name="email" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div></>
            ) : (
              <><div><label className="text-xs text-muted-foreground">Name *</label><input name="name" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" required /></div>
               <div><label className="text-xs text-muted-foreground">Plate</label><input name="licensePlate" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div>
               <div><label className="text-xs text-muted-foreground">VIN</label><input name="vin" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div>
               <div><label className="text-xs text-muted-foreground">Type</label><select name="vehicleType" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm"><option value="truck">Truck</option><option value="van">Van</option><option value="box_truck">Box Truck</option><option value="semi">Semi</option></select></div>
               <div><label className="text-xs text-muted-foreground">Capacity (kg)</label><input name="capacityWeightKg" type="number" className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm" /></div></>
            )}
            <div className="md:col-span-3 flex gap-2"><button className="px-4 py-2 rounded-lg bg-lime text-background text-sm font-semibold">Add</button><button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2 rounded-lg bg-surface border border-hairline text-sm">Cancel</button></div>
          </form>
        </div>
      )}
      {loading ? <p className="text-center py-10 text-muted-foreground">Loading...</p> : (
        <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead><tr className="border-b border-hairline text-left">
              {tab==='drivers' ? <><th className="p-3 text-xs text-muted-foreground uppercase">Name</th><th className="p-3 text-xs text-muted-foreground uppercase">License</th><th className="p-3 text-xs text-muted-foreground uppercase">Phone</th><th className="p-3 text-xs text-muted-foreground uppercase">Status</th></>
              : <><th className="p-3 text-xs text-muted-foreground uppercase">Name</th><th className="p-3 text-xs text-muted-foreground uppercase">Plate</th><th className="p-3 text-xs text-muted-foreground uppercase">Type</th><th className="p-3 text-xs text-muted-foreground uppercase">Status</th></>}
            </tr></thead>
            <tbody>
              {(tab==='drivers'?drivers:vehicles).length===0 ? <tr><td colSpan={4} className="p-12 text-center text-muted-foreground">No {tab} yet.</td></tr>
              : (tab==='drivers'?drivers:vehicles).map(d => (
                <tr key={d.id} className="border-b border-hairline hover:bg-surface2/50">
                  <td className="p-3 text-sm font-medium">{d.name}</td>
                  <td className="p-3 text-sm font-mono">{d.license_number||d.license_plate||'—'}</td>
                  <td className="p-3 text-sm">{d.phone||(d.vehicle_type?.replace(/_/g,' '))||'—'}</td>
                  <td className="p-3">{badge(d.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppLayout>
  );
}
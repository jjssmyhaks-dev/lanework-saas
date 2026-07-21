'use client';
import AppLayout from '@/app/app-layout';
import { useState } from 'react';

export default function ImportPage() {
  const [result, setResult] = useState(null);

  const handleImport = (type) => {
    const input = document.createElement('input');
    input.type='file'; input.accept='.csv,.xlsx,.xls';
    input.onchange = async () => {
      if(!input.files[0]) return;
      const fd = new FormData(); fd.append('file', input.files[0]);
      const t = localStorage.getItem('lw_token');
      try {
        const r = await fetch('/api/import/'+type, { method:'POST', headers:{'Authorization':'Bearer '+t}, body:fd });
        setResult(await r.json());
      } catch(e) { setResult({ error: e.message }); }
    };
    input.click();
  };

  const exportCSV = async (entity) => {
    const t = localStorage.getItem('lw_token');
    const r = await fetch('/api/import/export/'+entity+'?format=csv', { headers:{'Authorization':'Bearer '+t} });
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=entity+'.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout>
      <h1 className="text-2xl font-display">Import & Export</h1>
      <p className="text-sm text-muted-foreground mt-1 mb-6">Bulk import from CSV/Excel or export your data</p>
      
      <div className="bg-surface border border-hairline rounded-2xl p-6 mb-6 space-y-4">
        <h2 className="font-display text-lg">Import</h2>
        <div className="flex gap-3 flex-wrap">
          <button onClick={()=>handleImport('shipments')} className="px-4 py-3 rounded-xl bg-background border border-hairline text-sm hover:bg-surface2">📦 Import Shipments</button>
          <button onClick={()=>handleImport('inventory')} className="px-4 py-3 rounded-xl bg-background border border-hairline text-sm hover:bg-surface2">📋 Import Inventory</button>
        </div>
        {result && <div className={`p-4 rounded-xl ${result.error?'bg-red-500/10 border border-red-500/20 text-red-400':'bg-lime/10 border border-lime/20 text-lime'}`}><p className="text-sm">{result.error||result.message}</p>{result.imported!==undefined&&<p className="text-sm mt-1">Imported: {result.imported}</p>}</div>}
      </div>

      <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg">Export</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {['shipments','inventory','customers','orders','drivers'].map(e => (
            <button key={e} onClick={()=>exportCSV(e)} className="px-3 py-2 rounded-lg bg-background border border-hairline text-sm capitalize hover:bg-surface2">{e} → CSV</button>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
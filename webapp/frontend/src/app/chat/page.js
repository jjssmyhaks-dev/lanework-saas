'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect, useRef } from 'react';

export default function ChatPage() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const msgsRef = useRef(null);

  const loadConvs = async () => {
    try { const d = await api('/chat/conversations'); setConversations(d.conversations); if (d.conversations.length>0 && !activeId) setActiveId(d.conversations[0].id); } catch(e) {}
  };

  const loadMsgs = async (id) => {
    try { const d = await api('/chat/conversations/'+id+'/messages'); setMessages(d.messages); } catch(e) {}
  };

  useEffect(() => { loadConvs(); }, []);
  useEffect(() => { if (activeId) loadMsgs(activeId); }, [activeId]);
  useEffect(() => { msgsRef.current?.scrollTo(0, msgsRef.current.scrollHeight); }, [messages]);

  const newChat = async () => {
    try { const d = await api('/chat/conversations', { method:'POST', body:JSON.stringify({ title:'New Chat' }) }); setConversations([d.conversation,...conversations]); setActiveId(d.conversation.id); setMessages([]); } catch(e) { alert(e.message); }
  };

  const send = async (e) => {
    e.preventDefault();
    if (!input.trim() || !activeId || sending) return;
    setSending(true);
    setMessages(prev => [...prev, { id:'temp-'+Date.now(), role:'user', content:input, created_at:new Date().toISOString() }]);
    setInput('');
    try {
      const d = await api('/chat/conversations/'+activeId+'/messages', { method:'POST', body:JSON.stringify({ content:input }) });
      if (d.messages) setMessages(prev => [...prev.filter(m=>!m.id.startsWith('temp')), ...d.messages]);
    } catch(e) { alert(e.message); }
    setSending(false);
  };

  return (
    <AppLayout>
      <div className="flex h-[calc(100vh-8rem)]">
        <div className="hidden md:flex w-56 flex-col border-r border-hairline pr-4 shrink-0">
          <button onClick={newChat} className="w-full px-3 py-2 rounded-lg bg-lime text-background text-sm font-semibold mb-4 hover:brightness-110">+ New Chat</button>
          <div className="space-y-1 overflow-y-auto flex-1">
            {conversations.map(c => (
              <button key={c.id} onClick={()=>setActiveId(c.id)} className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${c.id===activeId?'bg-lime/10 text-lime':'text-muted-foreground hover:bg-surface'}`}>
                <div className="truncate">{c.title||'Chat'}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{(()=>{const s=Math.floor((Date.now()-new Date(c.updated_at).getTime())/1000);return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':Math.floor(s/3600)+'h ago'})()}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 flex flex-col pl-0 md:pl-6">
          <div ref={msgsRef} className="flex-1 overflow-y-auto space-y-4 mb-4">
            {messages.length===0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground"><div className="text-center"><div className="text-4xl mb-3">💬</div><p className="font-display text-xl">Ask Lanework AI</p><p className="text-sm mt-2">Track shipments, check inventory, optimize routes — all in chat.</p></div></div>
            ) : messages.map(m => (
              <div key={m.id} className={`flex ${m.role==='user'?'justify-end':'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${m.role==='user'?'bg-lime/10 border border-lime/20':'bg-surface'}`}>
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  <div className="text-xs text-muted-foreground mt-1">{(()=>{const s=Math.floor((Date.now()-new Date(m.created_at).getTime())/1000);return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':Math.floor(s/3600)+'h ago'})()}</div>
                </div>
              </div>
            ))}
            {sending && <div className="flex justify-start"><div className="bg-surface rounded-2xl px-4 py-3 text-sm animate-pulse text-muted-foreground">Thinking...</div></div>}
          </div>
          <form onSubmit={send} className="flex gap-2">
            <input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about shipments, inventory, routes..." className="flex-1 px-4 py-3 rounded-xl bg-background border border-hairline text-foreground text-sm outline-none focus:border-lime/50" disabled={sending} />
            <button type="submit" disabled={sending||!input.trim()} className="px-6 py-3 rounded-xl bg-lime text-background font-semibold text-sm hover:brightness-110 disabled:opacity-50">Send</button>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
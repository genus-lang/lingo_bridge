import React, { useState } from 'react';
import { useSettingsStore } from '../../../../packages/core/storage/settingsStore';
import History from './components/History';
import ChatSettings from './components/ChatSettings';
import { Settings, Clock, MessageSquare, KeyRound, Plus, Trash2, Zap } from 'lucide-react';

export default function App() {
  const { 
    isTranslationEnabled, setTranslationEnabled, 
    apiKeys, setApiKeys, 
    activeEngine, setActiveEngine 
  } = useSettingsStore();
  const [activeTab, setActiveTab] = useState<'general' | 'history' | 'chats'>('general');

  const addKey = () => setApiKeys([...apiKeys, '']);
  const updateKey = (idx: number, val: string) => {
    const newKeys = [...apiKeys];
    newKeys[idx] = val;
    setApiKeys(newKeys);
  };
  const removeKey = (idx: number) => {
    setApiKeys(apiKeys.filter((_, i) => i !== idx));
  };

  return (
    <div className="w-80 bg-slate-900 text-white shadow-xl font-sans min-h-[400px] flex flex-col">
      <div className="p-5 pb-0">
        <div className="flex justify-between items-start mb-1">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">LingoBridge</h1>
          <button 
            onClick={() => setActiveEngine(activeEngine === 'premium' ? 'free' : 'premium')}
            className={`text-[9px] px-1.5 py-0.5 rounded flex items-center gap-1 transition-all border font-bold uppercase tracking-wider cursor-pointer ${
              activeEngine === 'premium' 
                ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50 hover:bg-indigo-500/30' 
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
            }`}
          >
            {activeEngine === 'premium' ? <><Zap className="w-2.5 h-2.5 fill-indigo-400" /> Premium AI</> : 'Free Basic'}
          </button>
        </div>
        <p className="text-xs text-slate-400 mb-4">Real-time Communication Assistant</p>
        
        <div className="flex border-b border-slate-700">
          <button 
            onClick={() => setActiveTab('general')}
            className={`flex-1 pb-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${activeTab === 'general' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <Settings className="w-3.5 h-3.5" /> General
          </button>
          <button 
            onClick={() => setActiveTab('history')}
            className={`flex-1 pb-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${activeTab === 'history' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <Clock className="w-3.5 h-3.5" /> History
          </button>
          <button 
            onClick={() => setActiveTab('chats')}
            className={`flex-1 pb-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${activeTab === 'chats' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Chats
          </button>
        </div>
      </div>
      
      <div className="p-5 flex-1 bg-slate-900/50">
        {activeTab === 'general' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
            
            {activeEngine === 'premium' ? (
              <div className="flex flex-col gap-2 p-4 bg-slate-800 rounded-xl border border-slate-700 shadow-inner">
                <div className="flex justify-between items-center mb-1">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-indigo-400" />
                    OpenAI API Keys
                  </label>
                  <button onClick={addKey} className="text-slate-400 hover:text-indigo-400 transition-colors">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="space-y-2 max-h-32 overflow-y-auto pr-1">
                  {apiKeys.length === 0 && (
                    <div className="text-xs text-slate-500 italic text-center py-2">Click + to add a key.</div>
                  )}
                  {apiKeys.map((key, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <span className="text-[10px] font-mono text-slate-500 w-3">{idx + 1}</span>
                      <input 
                        type="password"
                        value={key}
                        onChange={(e) => updateKey(idx, e.target.value)}
                        placeholder="sk-..."
                        className="flex-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                      <button onClick={() => removeKey(idx)} className="text-slate-500 hover:text-red-400 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <p className="text-[9px] text-slate-400 mt-1 text-center">Keys are tried in order. We auto-fallback if one fails.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2 p-4 bg-slate-800 rounded-xl border border-emerald-900/50 shadow-inner text-center">
                <h3 className="text-sm font-semibold text-emerald-400">Free Mode Active</h3>
                <p className="text-xs text-slate-400">You are using the unlimited, free Google Translate engine.</p>
              </div>
            )}

            <div className="flex items-center justify-between p-4 bg-slate-800 rounded-xl border border-slate-700 shadow-inner">
              <div>
                <span className="text-sm font-semibold block">Auto-Translate</span>
                <span className="text-xs text-slate-400 block mt-0.5">Translate incoming messages</span>
              </div>
              <button 
                onClick={() => setTranslationEnabled(!isTranslationEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${isTranslationEnabled ? 'bg-indigo-500' : 'bg-slate-600'}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isTranslationEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
            
          </div>
        )}

        {activeTab === 'history' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
            <History />
          </div>
        )}

        {activeTab === 'chats' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
            <ChatSettings />
          </div>
        )}
      </div>
    </div>
  );
}

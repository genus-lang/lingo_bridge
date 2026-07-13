import React, { useState, useEffect, useRef } from 'react';
import { Send, Globe, Settings, Trash2, ChevronDown, Zap, Wifi, X, KeyRound, Bot, Power } from 'lucide-react';

interface LiveMessage {
  id: string;
  original: string;
  translated: string;
  sourceLang: string;
  isOutgoing: boolean;
  timestamp: number;
  status?: 'sending' | 'sent' | 'error';
}

const LANGUAGES: { code: string; label: string }[] = [
  // Top Global Languages
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ru', label: 'Russian' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'it', label: 'Italian' },
  
  // Indian Subcontinent
  { code: 'hi', label: 'Hindi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'ur', label: 'Urdu' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'mr', label: 'Marathi' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },

  // European & Others
  { code: 'nl', label: 'Dutch' },
  { code: 'el', label: 'Greek' },
  { code: 'pl', label: 'Polish' },
  { code: 'tr', label: 'Turkish' },
  { code: 'uk', label: 'Ukrainian' },
  { code: 'cs', label: 'Czech' },
  { code: 'sv', label: 'Swedish' },
  { code: 'ro', label: 'Romanian' },

  // Asia & Africa
  { code: 'id', label: 'Indonesian' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'th', label: 'Thai' },
  { code: 'ms', label: 'Malay' },
  { code: 'tl', label: 'Tagalog (Filipino)' },
  { code: 'sw', label: 'Swahili' },
  { code: 'he', label: 'Hebrew' },
  { code: 'fa', label: 'Persian' }
];

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [targetLang, setTargetLang] = useState('hi');
  const [myLanguage, setMyLanguage] = useState('en');
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [showMyLangPicker, setShowMyLangPicker] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [platform, setPlatform] = useState<string>('');
  const [showSettings, setShowSettings] = useState(false);
  const [isTranslationEnabled, setIsTranslationEnabled] = useState(true);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(false);
  const [autoReplyEngine, setAutoReplyEngine] = useState<'openai' | 'gemini' | 'groq'>('groq');
  const [autoReplyOpenAiKey, setAutoReplyOpenAiKey] = useState('');
  const [autoReplyGeminiKey, setAutoReplyGeminiKey] = useState('');
  const [autoReplyGroqKey, setAutoReplyGroqKey] = useState('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load saved messages and settings on mount
  useEffect(() => {
    chrome.storage.local.get([
      'liveMessages', 'targetLang', 'myLanguage', 
      'autoReplyEnabled', 'autoReplyEngine', 'autoReplyOpenAiKey', 'autoReplyGeminiKey', 'autoReplyGroqKey',
      'isTranslationEnabled'
    ], (result) => {
      if (result.liveMessages) setMessages(result.liveMessages);
      if (result.targetLang) setTargetLang(result.targetLang);
      if (result.myLanguage) setMyLanguage(result.myLanguage);
      if (result.isTranslationEnabled !== undefined) setIsTranslationEnabled(result.isTranslationEnabled);
      if (result.autoReplyEnabled !== undefined) setAutoReplyEnabled(result.autoReplyEnabled);
      if (result.autoReplyEngine) setAutoReplyEngine(result.autoReplyEngine);
      if (result.autoReplyOpenAiKey) setAutoReplyOpenAiKey(result.autoReplyOpenAiKey);
      if (result.autoReplyGeminiKey) setAutoReplyGeminiKey(result.autoReplyGeminiKey);
      if (result.autoReplyGroqKey) setAutoReplyGroqKey(result.autoReplyGroqKey);
    });

    // Determine platform from active tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs[0]?.url || '';
      if (url.includes('whatsapp')) setPlatform('WhatsApp');
      else if (url.includes('telegram')) setPlatform('Telegram');
      else if (url.includes('discord')) setPlatform('Discord');
      else if (url.includes('slack')) setPlatform('Slack');
      else setPlatform('Web Chat');
      setIsConnected(!!url);
    });

    // Connect to background to signal side panel is open
    const port = chrome.runtime.connect({ name: 'lingobridge-sidepanel' });
    return () => port.disconnect();
  }, []);

  // Real-time sync: listen for new messages from content script
  useEffect(() => {
    const handler = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.liveMessages?.newValue) {
        setMessages(changes.liveMessages.newValue);
      }
    };

    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const selectedLang = LANGUAGES.find(l => l.code === targetLang) || LANGUAGES[0];
  
  const lastIncomingMsg = [...messages].reverse().find(m => !m.isOutgoing);
  const detectedLangCode = lastIncomingMsg?.sourceLang;
  const detectedLangLabel = detectedLangCode && detectedLangCode !== 'en' && detectedLangCode !== 'auto' 
    ? (LANGUAGES.find(l => l.code === detectedLangCode)?.label || detectedLangCode.toUpperCase())
    : null;

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || isSending) return;

    setIsSending(true);
    setInputText('');

    // Optimistically add to chat as "sending"
    const tempId = `out-${Date.now()}`;
    const optimisticMsg: LiveMessage = {
      id: tempId,
      original: text,
      translated: '...',
      sourceLang: 'en',
      isOutgoing: true,
      timestamp: Date.now(),
      status: 'sending',
    };

    const newMessages = [...messages, optimisticMsg];
    setMessages(newMessages);
    chrome.storage.local.set({ liveMessages: newMessages });

    try {
      // Send to background → content script → translate → inject into chat
      const response = await new Promise<{ success: boolean; translated?: string; error?: string }>((resolve) => {
        chrome.runtime.sendMessage(
          { type: 'SEND_MESSAGE', text, targetLang },
          (res) => resolve(res || { success: false, error: 'unknown_error' })
        );
      });

      if (!response.success) {
        throw new Error(response.error || 'Failed to send message');
      }

      // Read latest storage to avoid race conditions with incoming messages
      chrome.storage.local.get(['liveMessages'], (result) => {
        const currentMessages: LiveMessage[] = result.liveMessages || [];
        const updated = currentMessages.map(m =>
          m.id === tempId
            ? { ...m, translated: response.translated || text, status: 'sent' as const }
            : m
        );
        chrome.storage.local.set({ liveMessages: updated });
      });
    } catch {
      chrome.storage.local.get(['liveMessages'], (result) => {
        const currentMessages: LiveMessage[] = result.liveMessages || [];
        const failed = currentMessages.map(m =>
          m.id === tempId ? { ...m, status: 'error' as const } : m
        );
        chrome.storage.local.set({ liveMessages: failed });
      });
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleLangChange = (code: string) => {
    setTargetLang(code);
    setShowLangPicker(false);
    chrome.storage.local.set({ targetLang: code });
    chrome.runtime.sendMessage({ type: 'SET_TARGET_LANG', lang: code });
  };

  const handleMyLangChange = (code: string) => {
    setMyLanguage(code);
    setShowMyLangPicker(false);
    chrome.storage.local.set({ myLanguage: code });
    chrome.runtime.sendMessage({ type: 'SET_MY_LANG', lang: code });
  };

  const clearChat = () => {
    setMessages([]);
    chrome.storage.local.set({ liveMessages: [] });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#0f172a' }}>
      
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)',
        borderBottom: '1px solid #1e293b',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Globe size={18} color="#818cf8" />
            <span style={{ fontWeight: 700, fontSize: '16px', background: 'linear-gradient(90deg, #818cf8, #67e8f9)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              LingoBridge
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Connection status */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px' }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: isConnected ? '#4ade80' : '#64748b' }} />
              <span style={{ color: isConnected ? '#4ade80' : '#64748b' }}>
                {isConnected ? platform : 'No chat open'}
              </span>
            </div>
            <button onClick={() => setShowSettings(!showSettings)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: showSettings ? '#818cf8' : '#475569', padding: '2px' }} title="Settings">
              <Settings size={14} />
            </button>
            <button 
              onClick={() => {
                const newVal = !isTranslationEnabled;
                setIsTranslationEnabled(newVal);
                chrome.storage.local.set({ isTranslationEnabled: newVal });
              }} 
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: isTranslationEnabled ? '#4ade80' : '#f87171', padding: '2px' }}
              title={isTranslationEnabled ? "Disable LingoBridge" : "Enable LingoBridge"}
            >
              <Power size={14} />
            </button>
            <button onClick={clearChat} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569', padding: '2px' }} title="Clear Chat">
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Language selectors */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* My Language */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => { setShowMyLangPicker(!showMyLangPicker); setShowLangPicker(false); }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 12px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#e2e8f0',
                cursor: 'pointer',
                fontSize: '13px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ color: '#94a3b8', fontSize: '12px' }}>My Language:</span>
                <span style={{ fontWeight: 600, color: '#f1f5f9' }}>
                  {LANGUAGES.find(l => l.code === myLanguage)?.label || 'English'}
                </span>
              </div>
              <ChevronDown size={14} color="#64748b" />
            </button>

            {showMyLangPicker && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: '4px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                overflow: 'hidden',
                zIndex: 101,
                maxHeight: '200px',
                overflowY: 'auto',
              }}>
                {LANGUAGES.map(lang => (
                  <button
                    key={lang.code}
                    onClick={() => handleMyLangChange(lang.code)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      textAlign: 'left',
                      background: lang.code === myLanguage ? '#312e81' : 'none',
                      border: 'none',
                      color: lang.code === myLanguage ? '#a5b4fc' : '#cbd5e1',
                      cursor: 'pointer',
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span>{lang.label}</span>
                    {lang.code === myLanguage && <span style={{ marginLeft: 'auto', fontSize: '10px', color: '#818cf8' }}>selected</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Target Language */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => { setShowLangPicker(!showLangPicker); setShowMyLangPicker(false); }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                background: '#1e293b',
                border: '1px solid #4338ca',
                borderRadius: '8px',
                color: '#e2e8f0',
                cursor: 'pointer',
                fontSize: '13px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={14} color="#818cf8" />
                <span style={{ color: '#94a3b8', fontSize: '12px' }}>Translating to:</span>
                <span style={{ fontWeight: 600, color: '#818cf8' }}>{selectedLang.label}</span>
              </div>
              <ChevronDown size={14} color="#818cf8" />
            </button>
            
            {detectedLangLabel && (
              <div style={{ marginTop: '6px', padding: '4px 8px', background: 'rgba(99,102,241,0.05)', border: '1px dashed rgba(99,102,241,0.2)', borderRadius: '6px', fontSize: '11px', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                <Globe size={12} color="#818cf8" />
                <span>Partner language: <strong style={{ color: '#a5b4fc' }}>{detectedLangLabel}</strong></span>
              </div>
            )}

            {showLangPicker && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: '4px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                overflow: 'hidden',
                zIndex: 100,
                maxHeight: '200px',
                overflowY: 'auto',
              }}>
                {LANGUAGES.map(lang => (
                  <button
                    key={lang.code}
                    onClick={() => handleLangChange(lang.code)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      textAlign: 'left',
                      background: lang.code === targetLang ? '#312e81' : 'none',
                      border: 'none',
                      color: lang.code === targetLang ? '#a5b4fc' : '#cbd5e1',
                      cursor: 'pointer',
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span>{lang.label}</span>
                    {lang.code === targetLang && <span style={{ marginLeft: 'auto', fontSize: '10px', color: '#818cf8' }}>selected</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Settings View */}
      {showSettings && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px', background: '#0f172a', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
            <h2 style={{ fontSize: '14px', fontWeight: 600, color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bot size={16} color="#818cf8" /> AI Auto-Reply
            </h2>
            <button onClick={() => setShowSettings(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569' }}>
              <X size={16} />
            </button>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#1e293b', padding: '12px', borderRadius: '8px', border: '1px solid #334155' }}>
            <div>
              <span style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#f1f5f9' }}>Enable Auto-Reply</span>
              <span style={{ display: 'block', fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>Automatically reply to incoming messages</span>
            </div>
            <button 
              onClick={() => {
                const newVal = !autoReplyEnabled;
                setAutoReplyEnabled(newVal);
                chrome.storage.local.set({ autoReplyEnabled: newVal });
              }}
              style={{
                width: '40px', height: '22px', borderRadius: '12px',
                background: autoReplyEnabled ? '#6366f1' : '#334155',
                border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s'
              }}
            >
              <div style={{
                width: '18px', height: '18px', borderRadius: '50%', background: '#fff',
                position: 'absolute', top: '2px', left: autoReplyEnabled ? '20px' : '2px',
                transition: 'left 0.2s'
              }} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 500 }}>AI Engine</label>
            <select 
              value={autoReplyEngine}
              onChange={(e) => {
                const val = e.target.value as any;
                setAutoReplyEngine(val);
                chrome.storage.local.set({ autoReplyEngine: val });
              }}
              style={{ padding: '8px 12px', borderRadius: '6px', background: '#1e293b', border: '1px solid #334155', color: '#f1f5f9', fontSize: '13px', outline: 'none' }}
            >
              <option value="groq">Groq (Llama 3 - Ultra Fast)</option>
              <option value="gemini">Google Gemini 1.5</option>
              <option value="openai">OpenAI (GPT-4o)</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 500 }}>
              {autoReplyEngine === 'openai' ? 'OpenAI' : autoReplyEngine === 'gemini' ? 'Gemini' : 'Groq'} API Key
            </label>
            <div style={{ display: 'flex', alignItems: 'center', background: '#1e293b', border: '1px solid #334155', borderRadius: '6px', padding: '0 10px' }}>
              <KeyRound size={14} color="#64748b" />
              <input 
                type="password" 
                placeholder="Paste API key here..."
                value={autoReplyEngine === 'openai' ? autoReplyOpenAiKey : autoReplyEngine === 'gemini' ? autoReplyGeminiKey : autoReplyGroqKey}
                onChange={(e) => {
                  const val = e.target.value;
                  if (autoReplyEngine === 'openai') { setAutoReplyOpenAiKey(val); chrome.storage.local.set({ autoReplyOpenAiKey: val }); }
                  if (autoReplyEngine === 'gemini') { setAutoReplyGeminiKey(val); chrome.storage.local.set({ autoReplyGeminiKey: val }); }
                  if (autoReplyEngine === 'groq') { setAutoReplyGroqKey(val); chrome.storage.local.set({ autoReplyGroqKey: val }); }
                }}
                style={{ flex: 1, background: 'none', border: 'none', color: '#f1f5f9', fontSize: '13px', padding: '10px', outline: 'none' }}
              />
            </div>
            <p style={{ fontSize: '10px', color: '#475569', lineHeight: 1.4 }}>
              Your API keys are stored locally on your device and are never sent to our servers.
            </p>
          </div>

        </div>
      )}

      {/* Messages area */}
      {!showSettings && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>

        {messages.length === 0 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#475569', textAlign: 'center', padding: '24px' }}>
            <Globe size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
            <p style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px' }}>Ready to translate</p>
            <p style={{ fontSize: '12px', lineHeight: 1.5 }}>
              Open WhatsApp or Telegram.<br />
              Type here — it translates and sends in <strong style={{ color: '#818cf8' }}>{selectedLang.label}</strong>.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: msg.isOutgoing ? 'flex-end' : 'flex-start',
            }}
          >
            {/* English bubble (what you see) */}
            <div style={{
              maxWidth: '85%',
              padding: '8px 12px',
              borderRadius: msg.isOutgoing ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
              background: msg.isOutgoing
                ? 'linear-gradient(135deg, #4338ca, #6d28d9)'
                : '#1e293b',
              border: msg.isOutgoing ? 'none' : '1px solid #334155',
              color: '#f1f5f9',
              fontSize: '13px',
              lineHeight: 1.5,
              wordBreak: 'break-word',
            }}>
              {msg.isOutgoing ? msg.original : msg.translated}
            </div>

            {/* Translation label (what actually gets sent/received) */}
            {msg.translated && msg.translated !== '...' && (
              <div style={{
                marginTop: '2px',
                maxWidth: '85%',
                padding: '3px 8px',
                borderRadius: '4px',
                background: 'rgba(99,102,241,0.1)',
                fontSize: '10px',
                color: '#64748b',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                <Globe size={8} />
                <span style={{ fontStyle: 'italic' }}>
                  {msg.isOutgoing ? `Sent as: "${msg.translated}"` : `Original: "${msg.original}"`}
                </span>
              </div>
            )}

            <div style={{ fontSize: '9px', color: '#334155', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {formatTime(msg.timestamp)}
              {msg.isOutgoing && msg.status === 'sending' && <span style={{ color: '#818cf8' }}>sending...</span>}
              {msg.isOutgoing && msg.status === 'error' && <span style={{ color: '#f87171' }}>failed</span>}
            </div>
          </div>
        ))}

        <div ref={messagesEndRef} />
        </div>
      )}

      {/* Input area */}
      <div style={{
        padding: '12px',
        background: '#0f172a',
        borderTop: '1px solid #1e293b',
        flexShrink: 0,
      }}>
        <div style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'flex-end',
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '12px',
          padding: '8px 12px',
        }}>
          <textarea
            ref={inputRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Type here → sends in ${selectedLang.label}...`}
            rows={1}
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              color: '#f1f5f9',
              fontSize: '13px',
              outline: 'none',
              resize: 'none',
              fontFamily: 'inherit',
              lineHeight: 1.5,
              maxHeight: '80px',
              overflowY: 'auto',
              placeholderColor: '#475569',
            }}
          />
          <button
            onClick={handleSend}
            disabled={!inputText.trim() || isSending}
            style={{
              background: inputText.trim() && !isSending ? 'linear-gradient(135deg, #4338ca, #6d28d9)' : '#1e293b',
              border: '1px solid ' + (inputText.trim() && !isSending ? '#6d28d9' : '#334155'),
              borderRadius: '8px',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: inputText.trim() && !isSending ? 'pointer' : 'not-allowed',
              transition: 'all 0.2s',
              flexShrink: 0,
            }}
          >
            <Send size={14} color={inputText.trim() && !isSending ? '#e0e7ff' : '#475569'} />
          </button>
        </div>
        <p style={{ fontSize: '10px', color: '#334155', textAlign: 'center', marginTop: '6px' }}>
          Enter to send &bull; Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}

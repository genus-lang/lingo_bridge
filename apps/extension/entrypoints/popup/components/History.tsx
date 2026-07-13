import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface TranslationRecord {
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  timestamp: number;
}

export default function History() {
  const [history, setHistory] = useState<TranslationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Use chrome.storage instead of Dexie - safe in popup context
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get(['translationHistory'], (result) => {
        setHistory(result.translationHistory || []);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return <div className="p-4 text-center text-slate-400 text-sm">Loading history...</div>;
  }

  if (history.length === 0) {
    return (
      <div className="p-6 text-center text-slate-500 flex flex-col items-center">
        <Clock className="w-8 h-8 mb-2 opacity-50" />
        <p className="text-sm">No translations yet.</p>
        <p className="text-xs mt-1 text-slate-600">Open WhatsApp or Telegram to start!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
      {[...history].reverse().map((record, idx) => (
        <div key={idx} className="bg-slate-800 p-3 rounded-lg border border-slate-700">
          <p className="text-xs text-slate-400 mb-1">{record.sourceLanguage.toUpperCase()} → {record.targetLanguage.toUpperCase()}</p>
          <p className="text-sm text-slate-200 line-clamp-2 mb-1">{record.sourceText}</p>
          <p className="text-sm text-indigo-300 font-medium line-clamp-2">{record.translatedText}</p>
        </div>
      ))}
    </div>
  );
}

import React from 'react';
import { useSettingsStore } from '../../../../../packages/core/storage/settingsStore';
import { MessageSquare } from 'lucide-react';

export default function ChatSettings() {
  const { conversationLanguages } = useSettingsStore();
  const entries = Object.entries(conversationLanguages);

  if (entries.length === 0) {
    return (
      <div className="p-6 text-center text-slate-500 flex flex-col items-center">
        <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
        <p className="text-sm">No active conversations yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
      {entries.map(([chatId, lang]) => (
        <div key={chatId} className="flex items-center justify-between bg-slate-800 p-3 rounded-lg border border-slate-700">
          <span className="text-sm font-medium text-slate-200 truncate w-32" title={chatId}>
            {chatId}
          </span>
          <span className="px-2 py-1 bg-indigo-500/20 text-indigo-300 text-xs rounded font-bold">
            {lang.toUpperCase()}
          </span>
        </div>
      ))}
    </div>
  );
}

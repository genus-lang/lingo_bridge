import { create } from 'zustand';

export interface SettingsState {
  isTranslationEnabled: boolean;
  myLanguage: string;
  targetLanguage: string;
  conversationLanguages: Record<string, string>;
  apiKeys: string[];
  activeEngine: 'premium' | 'free';
  setTranslationEnabled: (enabled: boolean) => void;
  setMyLanguage: (lang: string) => void;
  setTargetLanguage: (lang: string) => void;
  setConversationLanguage: (conversationId: string, lang: string) => void;
  getConversationLanguage: (conversationId: string) => string;
  setApiKeys: (keys: string[]) => void;
  setActiveEngine: (engine: 'premium' | 'free') => void;
  autoReplyEnabled: boolean;
  autoReplyEngine: 'openai' | 'gemini' | 'groq';
  autoReplyOpenAiKey: string;
  autoReplyGeminiKey: string;
  autoReplyGroqKey: string;
  setAutoReplyEnabled: (enabled: boolean) => void;
  setAutoReplyEngine: (engine: 'openai' | 'gemini' | 'groq') => void;
  setAutoReplyOpenAiKey: (key: string) => void;
  setAutoReplyGeminiKey: (key: string) => void;
  setAutoReplyGroqKey: (key: string) => void;
  _hydrate: (state: Partial<SettingsState>) => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  isTranslationEnabled: true,
  myLanguage: 'en',
  targetLanguage: 'en',
  conversationLanguages: {},
  apiKeys: [],
  activeEngine: 'free',
  autoReplyEnabled: false,
  autoReplyEngine: 'groq',
  autoReplyOpenAiKey: '',
  autoReplyGeminiKey: '',
  autoReplyGroqKey: '',
  
  setTranslationEnabled: (enabled) => {
    set({ isTranslationEnabled: enabled });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ isTranslationEnabled: enabled });
    }
  },
  
  setMyLanguage: (lang) => {
    set({ myLanguage: lang });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ myLanguage: lang });
    }
  },
  
  setTargetLanguage: (lang) => {
    set({ targetLanguage: lang });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ targetLanguage: lang });
    }
  },
  
  setConversationLanguage: (conversationId, lang) => {
    const updated = {
      ...get().conversationLanguages,
      [conversationId]: lang
    };
    set({ conversationLanguages: updated });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ conversationLanguages: updated });
    }
  },
  
  getConversationLanguage: (conversationId) => {
    return get().conversationLanguages[conversationId] || get().targetLanguage;
  },
  
  setApiKeys: (keys) => {
    set({ apiKeys: keys });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ apiKeys: keys });
    }
  },

  setActiveEngine: (engine) => {
    set({ activeEngine: engine });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ activeEngine: engine });
    }
  },
  
  setAutoReplyEnabled: (enabled) => {
    set({ autoReplyEnabled: enabled });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ autoReplyEnabled: enabled });
    }
  },

  setAutoReplyEngine: (engine) => {
    set({ autoReplyEngine: engine });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ autoReplyEngine: engine });
    }
  },

  setAutoReplyOpenAiKey: (key) => {
    set({ autoReplyOpenAiKey: key });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ autoReplyOpenAiKey: key });
    }
  },

  setAutoReplyGeminiKey: (key) => {
    set({ autoReplyGeminiKey: key });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ autoReplyGeminiKey: key });
    }
  },

  setAutoReplyGroqKey: (key) => {
    set({ autoReplyGroqKey: key });
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ autoReplyGroqKey: key });
    }
  },

  _hydrate: (state) => set({ ...state })
}));

// Hydrate and Sync Store using Chrome Storage API across contexts (Popup <-> Content Scripts)
if (typeof chrome !== 'undefined' && chrome.storage) {
  // Load initial state
  chrome.storage.local.get(
    [
      'isTranslationEnabled', 'myLanguage', 'targetLanguage', 'conversationLanguages', 'apiKeys', 'activeEngine',
      'autoReplyEnabled', 'autoReplyEngine', 'autoReplyOpenAiKey', 'autoReplyGeminiKey', 'autoReplyGroqKey'
    ], 
    (result) => {
      // Migrate old openAiKey to apiKeys if present
      if (result.openAiKey && (!result.apiKeys || result.apiKeys.length === 0)) {
        result.apiKeys = [result.openAiKey];
        result.activeEngine = 'premium';
      }
      useSettingsStore.getState()._hydrate(result);
    }
  );

  // Listen for real-time changes across extension contexts
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
      const updates: Partial<SettingsState> = {};
      if (changes.isTranslationEnabled) updates.isTranslationEnabled = changes.isTranslationEnabled.newValue;
      if (changes.myLanguage) updates.myLanguage = changes.myLanguage.newValue;
      if (changes.targetLanguage) updates.targetLanguage = changes.targetLanguage.newValue;
      if (changes.conversationLanguages) updates.conversationLanguages = changes.conversationLanguages.newValue;
      if (changes.apiKeys) updates.apiKeys = changes.apiKeys.newValue;
      if (changes.activeEngine) updates.activeEngine = changes.activeEngine.newValue;
      if (changes.autoReplyEnabled) updates.autoReplyEnabled = changes.autoReplyEnabled.newValue;
      if (changes.autoReplyEngine) updates.autoReplyEngine = changes.autoReplyEngine.newValue;
      if (changes.autoReplyOpenAiKey) updates.autoReplyOpenAiKey = changes.autoReplyOpenAiKey.newValue;
      if (changes.autoReplyGeminiKey) updates.autoReplyGeminiKey = changes.autoReplyGeminiKey.newValue;
      if (changes.autoReplyGroqKey) updates.autoReplyGroqKey = changes.autoReplyGroqKey.newValue;
      
      useSettingsStore.getState()._hydrate(updates);
    }
  });
}

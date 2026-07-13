import { TranslationProvider } from '../../services/translation/ProviderInterface';
import { ChatAdapter } from '../../adapters/shared/BaseAdapter';
import { detectLanguage } from '../language/detect';
import { getCachedTranslationSync, cacheTranslationSync, makeHash } from '../storage/contentCache';
import { useSettingsStore } from '../storage/settingsStore';
import { AutoReplyService } from '../../services/ai/AutoReplyService';

const MAX_HISTORY = 50;

function saveToHistory(record: {
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
}) {
  if (typeof chrome === 'undefined' || !chrome.storage) return;
  chrome.storage.local.get(['translationHistory'], (result) => {
    const history: typeof record[] = result.translationHistory || [];
    history.push({ ...record, timestamp: Date.now() } as any);
    // Keep only last MAX_HISTORY entries
    if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
    chrome.storage.local.set({ translationHistory: history });
  });
}

export class TranslationPipeline {
  private autoReplyService = new AutoReplyService();
  private lastConversationId: string | null = null;
  private conversationOpenedAt: number = 0;
  private lastMessageTime: number = 0;
  private messageBurstCount: number = 0;
  
  // Track our own messages to prevent echo loops
  private recentOutgoing: Set<string> = new Set();
  private recentAutoReplies: Set<string> = new Set();
  
  // Track recently processed incoming messages to prevent re-render loops triggering multiple replies
  private incomingMessageHistory: Map<string, number> = new Map();

  constructor(
    private provider: TranslationProvider,
    private adapter: ChatAdapter,
    private onMessageProcessed?: (msg: any) => void,
    private onAutoReply?: (reply: string) => void
  ) {}

  async processIncomingMessage(messageId: string, text: string): Promise<void> {
    try {
      const { isTranslationEnabled, myLanguage, autoReplyEnabled } = useSettingsStore.getState();
      if (!isTranslationEnabled) return;

      const trimmed = text.trim();
      if (!trimmed || trimmed.length < 2) return;

      // Prevent processing our own outgoing messages (echo cancellation)
      if (this.recentOutgoing.has(trimmed) || this.recentAutoReplies.has(trimmed)) {
        console.log('LingoBridge: Skipped processing echo of our own message');
        return;
      }

      const conversationId = this.adapter.getConversationId();
      const now = Date.now();

      // Deduplication check: Have we seen this exact message text recently?
      // React-based chats (like WhatsApp Web) often re-render the same message node multiple times,
      // losing our 'processed' class. We must not trigger auto-reply multiple times for the same text.
      const dedupKey = `${conversationId}:${trimmed}`;
      const lastSeen = this.incomingMessageHistory.get(dedupKey);
      let isDuplicateRender = false;
      
      if (lastSeen && (now - lastSeen) < 300000) { // 5 minutes TTL
        isDuplicateRender = true;
        console.log('LingoBridge: Duplicate render detected, skipping auto-reply');
      }
      this.incomingMessageHistory.set(dedupKey, now);
      
      // Bounded cache
      if (this.incomingMessageHistory.size > 500) {
        const oldestKeys = Array.from(this.incomingMessageHistory.keys()).slice(0, 200);
        oldestKeys.forEach(k => this.incomingMessageHistory.delete(k));
      }

      if (this.lastConversationId !== conversationId) {
        this.lastConversationId = conversationId;
        this.conversationOpenedAt = now;
      }

      // Detect bursts (like scrolling up to load history)
      if (now - this.lastMessageTime < 100) {
        this.messageBurstCount++;
      } else {
        this.messageBurstCount = 0;
      }
      this.lastMessageTime = now;
      
      const burstSnapshot = this.messageBurstCount;

      console.log('LingoBridge: Processing message:', trimmed.slice(0, 50));

      const sourceLanguage = await detectLanguage(trimmed);
      console.log('LingoBridge: Detected language:', sourceLanguage);

      // Defer the auto-reply trigger by a tiny amount so the synchronous loop finishes.
      // This lets us look back and see if this message was part of a massive burst.
      if (autoReplyEnabled && this.onAutoReply && !isDuplicateRender) {
        setTimeout(() => {
          // If the burst count grew significantly, or it was processed right after opening chat
          const isHistorical = (Date.now() - this.conversationOpenedAt) < 2500 || this.messageBurstCount > 0;
          
          if (!isHistorical) {
            setTimeout(async () => {
              // Verify we are still in the same chat before sending the auto-reply!
              const currentConversationId = this.adapter.getConversationId();
              if (currentConversationId !== conversationId) {
                console.log('LingoBridge: Skipped auto-reply because user switched chats');
                return;
              }

              const reply = await this.autoReplyService.generateReply(trimmed, sourceLanguage);
              
              // Verify again after API call in case they switched while AI was generating
              if (this.adapter.getConversationId() !== conversationId) {
                console.log('LingoBridge: Skipped auto-reply because user switched chats during generation');
                return;
              }

              if (reply && this.onAutoReply) {
                this.recentAutoReplies.add(reply.trim());
                setTimeout(() => this.recentAutoReplies.delete(reply.trim()), 10000); // 10s TTL
                this.onAutoReply(reply);
              }
            }, 3000);
          } else {
            console.log('LingoBridge: Skipped auto-reply for historical/burst message');
          }
        }, 50);
      }

      const targetNativeLang = myLanguage || 'en';

      // Don't translate if the message is already in the user's native language
      if (sourceLanguage === targetNativeLang) {
        console.log(`LingoBridge: Skipping ${targetNativeLang} message`);
        return;
      }

      // Remember this conversation's language for outgoing translation
      useSettingsStore.getState().setConversationLanguage(conversationId, sourceLanguage);

      // In-memory cache check
      const hash = makeHash(trimmed + ':' + targetNativeLang);
      const cached = getCachedTranslationSync(hash);
      if (cached) {
        console.log('LingoBridge: Cache hit, injecting translation');
        this.adapter.injectTranslation(messageId, cached);
        return;
      }

      const translation = await this.provider.translate(trimmed, targetNativeLang, sourceLanguage);
      console.log('LingoBridge: Translation result:', translation.slice(0, 50));

      cacheTranslationSync(hash, translation);
      saveToHistory({ sourceText: trimmed, translatedText: translation, sourceLanguage, targetLanguage: targetNativeLang });
      
      if (this.onMessageProcessed) {
        this.onMessageProcessed({
          id: messageId,
          original: trimmed,
          translated: translation,
          sourceLang: sourceLanguage,
          isOutgoing: false
        });
      }

      this.adapter.injectTranslation(messageId, translation);
    } catch (error) {
      console.error('LingoBridge Translation Error:', error);
    }
  }

  async processOutgoingMessage(text: string, conversationId: string): Promise<string> {
    try {
      const { isTranslationEnabled } = useSettingsStore.getState();
      if (!isTranslationEnabled) return text;

      const trimmed = text.trim();
      if (!trimmed || trimmed.length < 2) return text;

      const targetLanguage = useSettingsStore.getState().targetLanguage;

      if (!targetLanguage) return text;
      
      const hash = makeHash(text + ':' + targetLanguage);
      
      // Track original
      this.recentOutgoing.add(trimmed);
      setTimeout(() => this.recentOutgoing.delete(trimmed), 5000); // 5s TTL

      const cached = getCachedTranslationSync(hash);
      if (cached) {
        this.recentOutgoing.add(cached.trim());
        setTimeout(() => this.recentOutgoing.delete(cached.trim()), 5000);
        return cached;
      }

      const translated = await this.provider.translate(text, targetLanguage, 'auto');
      
      // Track translated
      this.recentOutgoing.add(translated.trim());
      setTimeout(() => this.recentOutgoing.delete(translated.trim()), 5000);

      cacheTranslationSync(hash, translated);
      return translated;
    } catch (error) {
      console.error('LingoBridge Outgoing Translation Error:', error);
      return text;
    }
  }
}

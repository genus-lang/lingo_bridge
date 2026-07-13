export interface ChatMessage {
  id: string;
  text: string;
  timestamp: number;
  isOutgoing: boolean;
}

export interface ChatAdapter {
  observeMessages(): void;
  sendMessage(text: string): Promise<void>;
  getConversationId(): string;
  getCurrentLanguage(): string;
  injectTranslation(messageId: string, translation: string): void;
  getLatestMessage(): ChatMessage | null;
}

export abstract class BaseAdapter implements ChatAdapter {
  abstract observeMessages(): void;
  abstract sendMessage(text: string): Promise<void>;
  abstract getConversationId(): string;
  abstract getCurrentLanguage(): string;
  abstract injectTranslation(messageId: string, translation: string): void;
  abstract getLatestMessage(): ChatMessage | null;
}

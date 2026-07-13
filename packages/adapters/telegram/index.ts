import { BaseAdapter, ChatMessage } from '../shared/BaseAdapter';
import { TelegramObserver } from './observer';
import { TG_SELECTORS } from './selectors';

export class TelegramAdapter extends BaseAdapter {
  private observer: TelegramObserver;
  private messageMap: Map<string, HTMLElement> = new Map();

  constructor(
    private onIncomingMessage: (id: string, text: string) => void,
    private onOutgoingMessageRequest: (text: string) => Promise<string | null>
  ) {
    super();
    this.observer = new TelegramObserver((id, text, node) => {
      this.messageMap.set(id, node);
      this.onIncomingMessage(id, text);
    });
  }

  observeMessages(): void {
    this.observer.start();
  }

  async sendMessage(text: string): Promise<void> {}

  getConversationId(): string {
    const titleNode = document.querySelector('.chat-title, .ChatInfo .title');
    return titleNode ? (titleNode.textContent || 'tg-current-chat') : 'tg-current-chat';
  }

  getCurrentLanguage(): string {
    return 'auto';
  }

  injectTranslation(messageId: string, translation: string): void {
    const node = this.messageMap.get(messageId);
    if (!node) return;

    // Prevent double-injection
    if (node.querySelector('.' + TG_SELECTORS.TRANSLATION_CONTAINER_CLASS)) return;

    const originalTextSpan = node.querySelector(TG_SELECTORS.MESSAGE_TEXT_SPAN);
    if (!originalTextSpan || !originalTextSpan.textContent) return;
    
    const originalText = originalTextSpan.textContent;

    const translationDiv = document.createElement('div');
    translationDiv.className = TG_SELECTORS.TRANSLATION_CONTAINER_CLASS;
    translationDiv.style.cssText = [
      'margin-top: 4px',
      'padding: 6px 8px',
      'background: rgba(99,102,241,0.1)',
      'border: 1px solid rgba(99,102,241,0.3)',
      'border-radius: 6px',
      'font-size: 12px',
      'line-height: 1.4',
    ].join(';');
    
    const textContainer = document.createElement('div');
    textContainer.style.cssText = 'color: #e2e8f0; margin-bottom: 4px;';
    textContainer.textContent = translation;

    let showingOriginal = false;
    const toggleBtn = document.createElement('button');
    toggleBtn.style.cssText = [
      'font-size: 10px',
      'color: #818cf8',
      'background: none',
      'border: none',
      'padding: 0',
      'cursor: pointer',
      'font-family: inherit',
    ].join(';');
    toggleBtn.textContent = '[Show Original]';
    
    toggleBtn.onclick = (e) => {
      e.stopPropagation();
      showingOriginal = !showingOriginal;
      if (showingOriginal) {
        textContainer.textContent = originalText;
        textContainer.style.color = '#94a3b8';
        toggleBtn.textContent = '[Show Translation]';
      } else {
        textContainer.textContent = translation;
        textContainer.style.color = '#e2e8f0';
        toggleBtn.textContent = '[Show Original]';
      }
    };

    translationDiv.appendChild(textContainer);
    translationDiv.appendChild(toggleBtn);

    if (originalTextSpan.parentElement) {
      originalTextSpan.parentElement.appendChild(translationDiv);
    } else {
      node.appendChild(translationDiv);
    }
  }

  getLatestMessage(): ChatMessage | null {
    return null;
  }
}

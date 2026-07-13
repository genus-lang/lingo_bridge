import { TG_SELECTORS } from './selectors';
import { MessageCallback } from '../whatsapp/observer';

export class TelegramObserver {
  private observer: MutationObserver | null = null;
  private onMessage: MessageCallback;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(onMessage: MessageCallback) {
    this.onMessage = onMessage;
  }

  start() {
    if (this.observer) return;

    // Telegram is a heavy SPA that may not have the chat DOM ready immediately.
    // We retry scanning for the container up to 30 times (15 seconds).
    this.attachWhenReady(0);
  }

  private attachWhenReady(attempt: number) {
    const MAX_ATTEMPTS = 30;
    const RETRY_MS = 500;

    // Try to find at least one message bubble
    const existingMessages = document.querySelectorAll(TG_SELECTORS.MESSAGE_BUBBLE);

    if (existingMessages.length > 0 || attempt >= MAX_ATTEMPTS) {
      this.attachObserver();
      // Process all existing messages on the screen
      existingMessages.forEach(node => {
        if (node instanceof HTMLElement) this.processNode(node);
      });
    } else {
      // Not ready yet, retry
      this.retryTimer = setTimeout(() => this.attachWhenReady(attempt + 1), RETRY_MS);
    }
  }

  private attachObserver() {
    if (this.observer) return;

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement) {
              this.processNode(node);
            }
          });
        }
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    console.log('LingoBridge: Telegram observer attached');
  }

  stop() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  private processNode(node: HTMLElement) {
    // Check if this node IS a message bubble
    const isBubble = TG_SELECTORS.MESSAGE_BUBBLE.split(', ').some(sel => {
      try { return node.matches(sel.trim()); } catch { return false; }
    });

    const bubbles = isBubble
      ? [node]
      : Array.from(node.querySelectorAll(TG_SELECTORS.MESSAGE_BUBBLE));

    for (const bubble of bubbles as HTMLElement[]) {
      if (bubble.classList.contains(TG_SELECTORS.PROCESSED_CLASS)) continue;

      // Skip outgoing messages (sent by us)
      if (bubble.classList.contains('own') || bubble.classList.contains('is-out')) continue;

      const textSpan = bubble.querySelector(TG_SELECTORS.MESSAGE_TEXT_SPAN);
      if (!textSpan) continue;

      const clone = textSpan.cloneNode(true) as HTMLElement;
      
      // Remove noise elements like time, views, reactions, and markers
      const noise = clone.querySelectorAll('.message-meta, .MessageMeta, .time, .message-time, .reactions, .Reactions, .message-reactions, .reactions-wrapper, .message-views, .bottom-marker, .reply-markup, .MessageMeta');
      noise.forEach(el => el.remove());
      
      const text = clone.textContent?.trim();

      if (text && text.length > 1) {
        bubble.classList.add(TG_SELECTORS.PROCESSED_CLASS);
        const messageId = bubble.getAttribute('data-message-id') 
          || bubble.id 
          || `tg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        this.onMessage(messageId, text, bubble);
      }
    }
  }
}

import { WA_SELECTORS } from './selectors';

export type MessageCallback = (messageId: string, text: string, node: HTMLElement) => void;

export class WhatsAppObserver {
  private observer: MutationObserver | null = null;
  private onMessage: MessageCallback;

  constructor(onMessage: MessageCallback) {
    this.onMessage = onMessage;
  }

  start() {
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

    // Start observing the body, or a specific chat container if available
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
    
    // Also process existing messages in case the extension loads late
    document.querySelectorAll(WA_SELECTORS.MESSAGE_BUBBLE).forEach(node => {
      if (node instanceof HTMLElement) {
        this.processNode(node);
      }
    });
  }

  stop() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  private processNode(node: HTMLElement) {
    // Find all message bubbles within the added node (or the node itself)
    const bubbles = node.matches(WA_SELECTORS.MESSAGE_BUBBLE) 
      ? [node] 
      : Array.from(node.querySelectorAll(WA_SELECTORS.MESSAGE_BUBBLE));

    for (const bubble of bubbles) {
      if (bubble.classList.contains(WA_SELECTORS.PROCESSED_CLASS)) continue;

      // Skip outgoing messages (sent by us)
      const isOutgoing = bubble.closest('.message-out') || bubble.closest('[data-id^="true_"]');
      if (isOutgoing) continue;

      const textSpan = bubble.querySelector(WA_SELECTORS.MESSAGE_TEXT_SPAN);
      if (textSpan && textSpan.textContent) {
        // Mark as processed immediately
        bubble.classList.add(WA_SELECTORS.PROCESSED_CLASS);
        
        // Generate a pseudo-ID based on DOM structure or text
        const messageId = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        this.onMessage(messageId, textSpan.textContent, bubble as HTMLElement);
      }
    }
  }
}

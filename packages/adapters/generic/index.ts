import { BaseAdapter, ChatMessage } from '../shared/BaseAdapter';

export class GenericAdapter extends BaseAdapter {
  private messageMap: Map<string, HTMLElement> = new Map();
  private observer: MutationObserver | null = null;
  private PROCESSED_CLASS = 'lantra-processed';
  private TRANSLATION_CLASS = 'lantra-translation';

  constructor(
    private onIncomingMessage: (id: string, text: string) => void,
    private onOutgoingMessageRequest: (text: string) => Promise<string | null>
  ) {
    super();
  }

  observeMessages(): void {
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

    this.observer.observe(document.body, { childList: true, subtree: true });

    // Also process existing nodes
    this.processNode(document.body);
  }

  private processNode(root: HTMLElement) {
    // Try to find generic message wrappers
    const selectors = [
      '.message', '.msg', '.chat-message', 
      '[class*="message"]:not([class*="input"]):not([class*="box"])',
      '[class*="msg"]:not([class*="input"]):not([class*="box"])',
      '.strangermsg', '.logitem', // Stranger talk platforms
      '[class*="bubble"]', '[class*="chat-item"]', '[class*="chat-text"]', '[class*="chat-line"]'
    ].join(', ');
    
    let bubbles: HTMLElement[] = [];
    try {
      bubbles = root.matches(selectors) ? [root] : Array.from(root.querySelectorAll(selectors));
    } catch {
      return;
    }

    for (const bubble of bubbles) {
      if (bubble.classList.contains(this.PROCESSED_CLASS)) continue;
      
      // Heuristic: outgoing messages often have classes like "out", "own", "mine", "right", "sender", "me"
      const isOutgoingClass = bubble.className.match(/(out|own|mine|right|sender|self|me)/i);
      
      let isOutgoingStyle = false;
      try {
        const style = window.getComputedStyle(bubble);
        if (style.textAlign === 'right' || style.alignSelf === 'flex-end' || style.float === 'right') {
          isOutgoingStyle = true;
        }
        if (bubble.parentElement) {
          const parentStyle = window.getComputedStyle(bubble.parentElement);
          if (parentStyle.justifyContent === 'flex-end' || parentStyle.alignItems === 'flex-end' || parentStyle.textAlign === 'right') {
            isOutgoingStyle = true;
          }
        }
      } catch (e) {
        // Ignore
      }

      if (isOutgoingClass || isOutgoingStyle) continue;

      // Find the deepest text node with substantial text
      const textNodes = this.findTextNodes(bubble);
      let longestText = '';
      let targetNode: HTMLElement | null = null;
      
      for (const { node, text } of textNodes) {
        if (text.length > longestText.length && text.length >= 2) {
          longestText = text;
          targetNode = node as HTMLElement;
        }
      }

      if (longestText && targetNode) {
        bubble.classList.add(this.PROCESSED_CLASS);
        const id = `generic-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        this.messageMap.set(id, targetNode);
        this.onIncomingMessage(id, longestText);
      }
    }
  }

  private findTextNodes(node: HTMLElement): { node: HTMLElement, text: string }[] {
    const textNodes: { node: HTMLElement, text: string }[] = [];
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
    let currentNode = walk.nextNode();
    
    while (currentNode) {
      const text = currentNode.textContent?.trim() || '';
      // Exclude time strings like "10:45 AM"
      const isTime = /^\\d{1,2}:\\d{2}\\s*(AM|PM|am|pm)?$/.test(text);
      if (text.length >= 2 && !isTime && currentNode.parentElement) {
        // Exclude our own translation spans
        if (!currentNode.parentElement.closest('.' + this.TRANSLATION_CLASS)) {
          textNodes.push({ node: currentNode.parentElement, text });
        }
      }
      currentNode = walk.nextNode();
    }
    return textNodes;
  }

  async sendMessage(text: string): Promise<void> {
    // Rely on side panel for outgoing on generic sites
  }

  getConversationId(): string {
    return 'generic-chat';
  }

  getCurrentLanguage(): string {
    return 'auto';
  }

  injectTranslation(messageId: string, translation: string): void {
    const node = this.messageMap.get(messageId);
    if (!node) return;

    if (node.parentElement?.querySelector('.' + this.TRANSLATION_CLASS)) return;

    const originalText = node.textContent || '';

    const translationDiv = document.createElement('div');
    translationDiv.className = this.TRANSLATION_CLASS;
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

    node.appendChild(translationDiv);
  }

  getLatestMessage(): ChatMessage | null {
    return null;
  }
}

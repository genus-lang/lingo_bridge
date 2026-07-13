import { defineContentScript } from 'wxt/utils/define-content-script';
import { WhatsAppAdapter } from '../../../../packages/adapters/whatsapp';
import { TelegramAdapter } from '../../../../packages/adapters/telegram';
import { GenericAdapter } from '../../../../packages/adapters/generic';
import { TranslationPipeline } from '../../../../packages/core/translator/translator';
import { WaterfallProvider } from '../../../../packages/services/translation/WaterfallProvider';
import { FreeGoogleProvider } from '../../../../packages/services/translation/FreeGoogleProvider';

const MAX_LIVE_MESSAGES = 100;

function getPlatform(): string {
  const h = window.location.hostname;
  if (h.includes('whatsapp')) return 'WhatsApp';
  if (h.includes('telegram')) return 'Telegram';
  if (h.includes('discord')) return 'Discord';
  if (h.includes('slack')) return 'Slack';
  return 'Web Chat';
}

function saveLiveMessage(msg: {
  id: string;
  original: string;
  translated: string;
  sourceLang: string;
  isOutgoing: boolean;
}) {
  chrome.storage.local.get(['liveMessages'], (result) => {
    const existing = result.liveMessages || [];
    existing.push({ ...msg, timestamp: Date.now(), status: 'sent' });
    if (existing.length > MAX_LIVE_MESSAGES) existing.splice(0, existing.length - MAX_LIVE_MESSAGES);
    chrome.storage.local.set({ liveMessages: existing });
  });
}

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('LingoBridge Content Script Initialized on', getPlatform());

    // Tell the side panel which platform is active
    chrome.storage.local.set({ activePlatform: getPlatform() });

    const provider = new WaterfallProvider();
    const freeGoogle = new FreeGoogleProvider();
    let pipeline: TranslationPipeline;
    let adapter: WhatsAppAdapter | TelegramAdapter | GenericAdapter | null = null;

    const host = window.location.hostname;

    if (host.includes('web.whatsapp.com')) {
      adapter = new WhatsAppAdapter(
        (id, text) => pipeline.processIncomingMessage(id, text),
        async (text) => await pipeline.processOutgoingMessage(text, adapter!.getConversationId())
      );
    } else if (host.includes('web.telegram.org')) {
      adapter = new TelegramAdapter(
        (id, text) => pipeline.processIncomingMessage(id, text),
        async (text) => await pipeline.processOutgoingMessage(text, adapter!.getConversationId())
      );
    } else {
      // Use Generic Adapter for Strangerline and all other websites
      adapter = new GenericAdapter(
        (id, text) => pipeline.processIncomingMessage(id, text),
        async (text) => await pipeline.processOutgoingMessage(text, adapter!.getConversationId())
      );
    }

    if (adapter) {
      pipeline = new TranslationPipeline(
        provider, 
        adapter, 
        saveLiveMessage,
        (reply: string) => {
          console.log('LingoBridge: Auto-reply generated:', reply);
          injectAndSend(reply);
        }
      );
      adapter.observeMessages();
      console.log('LingoBridge: adapter attached for', getPlatform());
    }

    // Listen for SEND_MESSAGE from side panel (via background)
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'SEND_MESSAGE') {
        const { text, targetLang } = message;
        
        // Translate auto-detected language → target language then inject into chat
        freeGoogle.translate(text, targetLang, 'auto').then((translated) => {
          const success = injectAndSend(translated);
          if (success) {
            sendResponse({ success: true, translated });
          } else {
            sendResponse({ success: false, error: 'no_input_box', translated: text });
          }
        }).catch((err) => {
          console.error('LingoBridge: outgoing translation failed', err);
          // Send original text if translation fails
          const success = injectAndSend(text);
          if (success) {
            sendResponse({ success: false, translated: text });
          } else {
            sendResponse({ success: false, error: 'no_input_box', translated: text });
          }
        });

        return true; // async
      }
    });

    injectFloatingButton();
    
    let isSidePanelOpen = false;
    let isTranslationEnabled = true;
    let targetLang = 'en';

    function setFabVisibility(isOpen: boolean) {
      const btn = document.getElementById('lingobridge-fab');
      if (btn) {
        btn.style.display = isOpen ? 'none' : 'flex';
      }
    }

    chrome.storage.local.get(['isSidePanelOpen', 'isTranslationEnabled', 'targetLang'], (res) => {
      isSidePanelOpen = !!res.isSidePanelOpen;
      if (res.isTranslationEnabled !== undefined) isTranslationEnabled = res.isTranslationEnabled;
      if (res.targetLang) targetLang = res.targetLang;
      setFabVisibility(isSidePanelOpen);
    });

    chrome.storage.onChanged.addListener((changes) => {
      if (changes.isSidePanelOpen) {
        isSidePanelOpen = !!changes.isSidePanelOpen.newValue;
        setFabVisibility(isSidePanelOpen);
      }
      if (changes.isTranslationEnabled) isTranslationEnabled = changes.isTranslationEnabled.newValue;
      if (changes.targetLang) targetLang = changes.targetLang.newValue;
    });

    // Intercept native chat input typing when side panel is closed
    let isTranslating = false;
    
    // Block keyup and keypress during translation
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Enter' && isTranslating) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      }
    }, true);
    window.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && isTranslating) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      }
    }, true);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        if (!e.isTrusted) return; // Ignore simulated Enters
        
        if (isTranslating) {
          e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
          return;
        }
        
        if (!isSidePanelOpen && isTranslationEnabled) {
          const target = e.target as HTMLElement;
          
          const chatSelectors = [
            'div[contenteditable="true"][data-tab="10"]', 
            '#editable-message-text',                       
            '.input-message-input',                         
            'textarea[placeholder*="message" i]',           
            'input[placeholder*="message" i]',              
            'div[contenteditable="true"][role="textbox"]'
          ];
          
          const isChatInput = chatSelectors.some(sel => target.matches(sel) || target.closest(sel));
          
          if (isChatInput) {
            let text = '';
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
              text = (target as HTMLInputElement).value;
            } else if (target.isContentEditable) {
              text = target.textContent || '';
            }

            if (text.trim() && text.length > 1) {
              e.preventDefault();
              e.stopPropagation();
              e.stopImmediatePropagation();
              
              isTranslating = true;
              
              // Visual feedback
              const originalColor = target.style.color;
              target.style.color = '#818cf8';

              freeGoogle.translate(text, targetLang, 'auto').then((translated) => {
                target.style.color = originalColor;
                
                // Replace text
                if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
                  (target as HTMLInputElement).value = translated;
                } else if (target.isContentEditable) {
                  target.focus();
                  document.execCommand('selectAll', false, undefined);
                  document.execCommand('insertText', false, translated);
                }
                
                target.dispatchEvent(new Event('input', { bubbles: true }));

                // Dispatch real enter
                setTimeout(() => {
                  isTranslating = false; // Must be false before we dispatch so we don't block it
                  const enterEvent = new KeyboardEvent('keydown', {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true,
                  });
                  target.dispatchEvent(enterEvent);
                }, 50);

              }).catch((err) => {
                console.error('LingoBridge native intercept error:', err);
                target.style.color = originalColor;
                isTranslating = false;
                
                // Fallback send original
                const enterEvent = new KeyboardEvent('keydown', {
                  key: 'Enter',
                  code: 'Enter',
                  keyCode: 13,
                  which: 13,
                  bubbles: true,
                  cancelable: true,
                });
                target.dispatchEvent(enterEvent);
              });
            }
          }
        }
      }
    }, true);

    // Clean up when user leaves the page
    window.addEventListener('beforeunload', () => {
      chrome.storage.local.set({ activePlatform: '' });
    });
  },
});

function injectFloatingButton() {
  if (document.getElementById('lingobridge-fab')) return;

  const btn = document.createElement('button');
  btn.id = 'lingobridge-fab';
  btn.innerHTML = `<span style="font-family: inherit;">T</span>`;
  
  Object.assign(btn.style, {
    position: 'fixed',
    top: '50%',
    right: '0',
    transform: 'translateY(-50%)',
    zIndex: '999999',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '40px',
    height: '48px',
    background: 'linear-gradient(135deg, #4338ca 0%, #6d28d9 100%)',
    color: '#ffffff',
    border: 'none',
    borderTopLeftRadius: '12px',
    borderBottomLeftRadius: '12px',
    boxShadow: '-4px 0 15px rgba(109, 40, 217, 0.4)',
    cursor: 'pointer',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontWeight: '800',
    fontSize: '20px',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  });

  btn.onmouseover = () => {
    btn.style.width = '48px';
    btn.style.boxShadow = '-6px 0 20px rgba(109, 40, 217, 0.6)';
  };
  btn.onmouseout = () => {
    btn.style.width = '40px';
    btn.style.boxShadow = '-4px 0 15px rgba(109, 40, 217, 0.4)';
  };
  btn.onmousedown = () => btn.style.background = 'linear-gradient(135deg, #3730a3 0%, #5b21b6 100%)';
  btn.onmouseup = () => btn.style.background = 'linear-gradient(135deg, #4338ca 0%, #6d28d9 100%)';

  btn.onclick = () => {
    chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL' });
  };

  document.body.appendChild(btn);
}

function injectAndSend(text: string): boolean {
  // Find the active chat input
  const selectors = [
    'div[contenteditable="true"][data-tab="10"]', // WhatsApp
    '#editable-message-text',                       // Telegram K
    '.input-message-input',                         // Telegram A
    'textarea[placeholder*="message" i]',           // Generic Textarea
    'input[placeholder*="message" i]',              // Generic Input
    'div[contenteditable="true"][role="textbox"]',  // Generic textbox
    'div[contenteditable="true"]'                   // Ultimate fallback
  ];

  let inputBox: HTMLElement | null = null;
  for (const sel of selectors) {
    const el = document.querySelector(sel) as HTMLElement;
    if (el) { inputBox = el; break; }
  }

  if (!inputBox) {
    console.error('LingoBridge: Could not find chat input');
    return false;
  }

  // Focus and set the text
  inputBox.focus();
  
  // Clear existing content
  document.execCommand('selectAll', false, undefined);
  // Insert translated text
  document.execCommand('insertText', false, text);
  
  // React/Angular need to know the input changed before we press Enter
  inputBox.dispatchEvent(new Event('input', { bubbles: true }));

  // Wait a tick then press Enter to send
  setTimeout(() => {
    const enterEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
    });
    inputBox!.dispatchEvent(enterEvent);
  }, 50);

  return true;
}

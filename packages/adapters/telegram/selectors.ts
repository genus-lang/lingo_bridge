/**
 * Telegram Web Selectors
 * Covers both versions:
 *  - web.telegram.org/a  (React-based, "A" version - most common now)
 *  - web.telegram.org/k  (older K version)
 */
export const TG_SELECTORS = {
  // Message bubble — works across both A and K versions
  MESSAGE_BUBBLE: [
    '.message',           // K version
    '.Message',           // A version (capital M)
    '[data-message-id]',  // fallback attribute-based selector
  ].join(', '),

  // Text content span — try multiple selectors
  MESSAGE_TEXT_SPAN: [
    '.text-content',         // A version
    '.message-text',         // K version  
    '.text-entity-map',      // some A version messages
    'span.translatable-message', // another A version variant
    'p',                     // generic fallback (K version sometimes)
  ].join(', '),

  // LingoBridge tracking classes  
  PROCESSED_CLASS: 'lantra-processed',
  TRANSLATION_CONTAINER_CLASS: 'lantra-translation',

  // Input box — works across both versions
  CHAT_INPUT: [
    '#editable-message-text',    // K version
    '.input-message-input',      // A version contenteditable
    '[contenteditable="true"]',  // generic fallback
  ].join(', '),

  SEND_BUTTON: '.btn-send, .send, [data-send-button]'
};

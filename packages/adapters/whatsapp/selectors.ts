// These selectors often change as WhatsApp updates its DOM.
// Isolating them here makes maintenance easier.

export const WA_SELECTORS = {
  // The main container that holds all chat messages in the active conversation
  CHAT_CONTAINER: 'div[role="application"] div[role="row"]',
  
  // The bubble containing the actual message text
  MESSAGE_BUBBLE: 'div[data-pre-plain-text]',
  
  // The span containing the readable text
  MESSAGE_TEXT_SPAN: 'span.selectable-text',
  
  // Class to mark messages we have already processed to avoid infinite loops
  PROCESSED_CLASS: 'lantra-processed',
  
  // ID for our injected translation container
  TRANSLATION_CONTAINER_CLASS: 'lantra-translation',

  // The contenteditable div where the user types
  CHAT_INPUT: 'div[contenteditable="true"][data-tab="10"]',

  // The send button (typically changes state based on text presence)
  SEND_BUTTON: 'button[aria-label="Send"], span[data-icon="send"]'
};

import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground({
  main() {
    // Configure the Side Panel to open when clicking the extension icon
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => console.error(error));

    // Enable side panel on all pages
    chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
      if (!tab.url) return;
      chrome.sidePanel.setOptions({
        tabId,
        path: 'sidepanel.html',
        enabled: true,
      });
    });

    // Track side panel open state
    chrome.runtime.onConnect.addListener((port) => {
      if (port.name === 'lingobridge-sidepanel') {
        chrome.storage.local.set({ isSidePanelOpen: true });
        port.onDisconnect.addListener(() => {
          chrome.storage.local.set({ isSidePanelOpen: false });
        });
      }
    });

    // Relay SEND_MESSAGE from side panel → content script on the active tab
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'OPEN_SIDE_PANEL' && sender.tab) {
        chrome.sidePanel.open({ windowId: sender.tab.windowId });
        sendResponse({ success: true });
        return;
      }

      if (message.type === 'SEND_MESSAGE') {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          const tabId = tabs[0]?.id;
          if (tabId) {
            chrome.tabs.sendMessage(tabId, message, (response) => {
              if (chrome.runtime.lastError) {
                console.error('LingoBridge: Content script not found on tab', tabId, chrome.runtime.lastError);
                sendResponse({ success: false, error: 'not_connected' });
                return;
              }
              sendResponse(response);
            });
          } else {
            sendResponse({ success: false, error: 'no_active_tab' });
          }
        });
        return true; // Keep channel open for async response
      }

      if (message.type === 'SET_TARGET_LANG') {
        chrome.storage.local.set({ targetLang: message.lang });
      }

      if (message.type === 'SET_MY_LANG') {
        chrome.storage.local.set({ myLanguage: message.lang });
      }

      if (message.type === 'PROXY_FETCH') {
        fetch(message.url, message.options)
          .then(async (res) => {
            if (!res.ok) {
              sendResponse({ success: false, status: res.status, error: await res.text() });
            } else {
              sendResponse({ success: true, data: await res.json() });
            }
          })
          .catch((err) => sendResponse({ success: false, error: err.message }));
        return true;
      }
    });
  }
});

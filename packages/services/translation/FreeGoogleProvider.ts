import { TranslationProvider } from './ProviderInterface';

export class FreeGoogleProvider implements TranslationProvider {
  async translate(text: string, targetLanguage: string, sourceLanguage?: string): Promise<string> {
    const sl = sourceLanguage || 'auto';
    const tl = targetLanguage;
    const q = encodeURIComponent(text);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${q}`;

    try {
      let data: any;
      
      // If we are in an extension environment, proxy the request through the background script to bypass CSP
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        const response = await new Promise<any>((resolve) => {
          chrome.runtime.sendMessage(
            { type: 'PROXY_FETCH', url },
            (res) => resolve(res)
          );
        });

        if (!response || !response.success) {
          throw new Error(`Google Translate proxy error: ${response?.status} - ${response?.error}`);
        }
        data = response.data;
      } else {
        // Fallback for non-extension environments (e.g. tests)
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Google Translate error: ${response.status}`);
        }
        data = await response.json();
      }
      
      // Google API returns nested arrays: [[["Translated text", "Original text", ...], ...]]
      let translatedText = '';
      if (data && data[0] && Array.isArray(data[0])) {
        for (const block of data[0]) {
          if (block[0]) {
            translatedText += block[0];
          }
        }
      }
      return translatedText.trim() || `[Translation Failed] ${text}`;
    } catch (error) {
      console.error('LingoBridge Translation API Error:', error);
      return `[Translation Failed] ${text}`;
    }
  }

  getName(): string {
    return 'Free Google Translate';
  }
}

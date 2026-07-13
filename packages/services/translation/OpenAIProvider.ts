import { TranslationProvider } from './ProviderInterface';

export class OpenAIProvider implements TranslationProvider {
  constructor(private apiKey: string) {}

  async translate(text: string, targetLanguage: string, sourceLanguage?: string): Promise<string> {
    if (!this.apiKey) {
      throw new Error('Missing API Key');
    }

    const url = 'https://api.openai.com/v1/chat/completions';
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `Translate this message into ${targetLanguage}. Keep emojis. Keep formatting. Don't explain anything.`
          },
          {
            role: 'user',
            content: text
          }
        ],
        temperature: 0.3
      })
    };

    let data: any;

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      const response = await new Promise<any>((resolve) => {
        chrome.runtime.sendMessage(
          { type: 'PROXY_FETCH', url, options },
          (res) => resolve(res)
        );
      });

      if (!response || !response.success) {
        throw new Error(`OpenAI proxy error ${response?.status}: ${response?.error}`);
      }
      data = response.data;
    } else {
      const response = await fetch(url, options);

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`OpenAI API error ${response.status}: ${errBody}`);
      }
      data = await response.json();
    }

    return data.choices[0].message.content.trim();
  }
  
  getName(): string {
    return 'OpenAI';
  }
}

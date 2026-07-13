import { useSettingsStore } from '../../core/storage/settingsStore';

export class AutoReplyService {
  /**
   * Generates an auto-reply using the user's selected engine and key.
   * @param incomingMessage The original message text received from the chat.
   * @param targetLang The language code to reply in.
   */
  async generateReply(incomingMessage: string, targetLang: string): Promise<string | null> {
    const {
      autoReplyEngine,
      autoReplyOpenAiKey,
      autoReplyGeminiKey,
      autoReplyGroqKey
    } = useSettingsStore.getState();

    let apiKey = '';
    if (autoReplyEngine === 'openai') apiKey = autoReplyOpenAiKey;
    if (autoReplyEngine === 'gemini') apiKey = autoReplyGeminiKey;
    if (autoReplyEngine === 'groq') apiKey = autoReplyGroqKey;

    if (!apiKey || apiKey.trim().length < 5) {
      console.warn(`LingoBridge Auto-Reply: Missing API key for ${autoReplyEngine}.`);
      return null;
    }

    console.log(`LingoBridge Auto-Reply: Generating reply using ${autoReplyEngine}...`);

    const systemPrompt = `You are replying to a chat message on behalf of the user. Act like a real, casual human texting a friend.
Keep it extremely short, natural, and conversational. Do NOT sound robotic, overly formal, or like an AI assistant.
Use casual language, occasional emojis, and a relaxed tone (like a typical WhatsApp or Telegram message).
You MUST reply in the language code: ${targetLang}.
Do NOT include translations, notes, quotes, or any AI-like disclaimers (e.g. "I am an AI"). Just output the raw text message you would send.`;

    try {
      let reply: string | null = null;
      if (autoReplyEngine === 'openai') {
        reply = await this.callOpenAI(apiKey, systemPrompt, incomingMessage);
      } else if (autoReplyEngine === 'groq') {
        reply = await this.callGroq(apiKey, systemPrompt, incomingMessage);
      } else if (autoReplyEngine === 'gemini') {
        reply = await this.callGemini(apiKey, systemPrompt, incomingMessage);
      }

      console.log(`LingoBridge Auto-Reply: Generated reply:`, reply);
      return reply;
    } catch (error) {
      console.error(`LingoBridge Auto-Reply Error (${autoReplyEngine}):`, error);
      return null;
    }

    return null;
  }

  private async callOpenAI(apiKey: string, systemPrompt: string, userText: string): Promise<string> {
    const url = 'https://api.openai.com/v1/chat/completions';
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userText }
        ],
        temperature: 0.7,
        max_tokens: 150
      })
    };
    return this.proxyFetchAndExtract(url, options, (data) => data.choices[0].message.content.trim());
  }

  private async callGroq(apiKey: string, systemPrompt: string, userText: string): Promise<string> {
    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userText }
        ],
        temperature: 0.7,
        max_tokens: 150
      })
    };
    return this.proxyFetchAndExtract(url, options, (data) => data.choices[0].message.content.trim());
  }

  private async callGemini(apiKey: string, systemPrompt: string, userText: string): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey.trim()}`;
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemPrompt }]
        },
        contents: [
          { parts: [{ text: userText }] }
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 150
        }
      })
    };
    return this.proxyFetchAndExtract(url, options, (data) => {
      return data.candidates[0].content.parts[0].text.trim();
    });
  }

  private async proxyFetchAndExtract(url: string, options: any, extractor: (data: any) => string): Promise<string> {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      const response = await new Promise<any>((resolve) => {
        chrome.runtime.sendMessage(
          { type: 'PROXY_FETCH', url, options },
          (res) => resolve(res)
        );
      });

      if (!response || !response.success) {
        throw new Error(`Proxy error ${response?.status}: ${response?.error}`);
      }
      return extractor(response.data);
    } else {
      // Fallback for non-extension environments
      const response = await fetch(url, options);
      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`API error ${response.status}: ${errBody}`);
      }
      const data = await response.json();
      return extractor(data);
    }
  }
}

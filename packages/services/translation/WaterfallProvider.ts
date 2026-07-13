import { TranslationProvider } from './ProviderInterface';
import { useSettingsStore } from '../../core/storage/settingsStore';
import { OpenAIProvider } from './OpenAIProvider';
import { FreeGoogleProvider } from './FreeGoogleProvider';

export class WaterfallProvider implements TranslationProvider {
  private freeGoogle = new FreeGoogleProvider();

  async translate(text: string, targetLanguage: string, sourceLanguage?: string): Promise<string> {
    const { activeEngine, apiKeys } = useSettingsStore.getState();
    
    // If explicitly set to free mode, bypass all API keys
    if (activeEngine === 'free') {
      return this.freeGoogle.translate(text, targetLanguage, sourceLanguage);
    }
    
    // Waterfall through all available keys
    if (apiKeys && apiKeys.length > 0) {
      for (const key of apiKeys) {
        if (key.trim().length < 10) continue; // Skip invalid-looking keys

        try {
          const provider = new OpenAIProvider(key.trim());
          const result = await provider.translate(text, targetLanguage, sourceLanguage);
          return result; // Success!
        } catch (error) {
          console.warn(`LingoBridge: Key starting with ${key.substring(0, 5)} failed. Cascading...`, error);
          // Loop will continue to the next key
        }
      }
    }
    
    // The Ultimate Safety Net: If all keys fail (or no valid keys exist), fall back to Free Google
    console.warn('LingoBridge: All Premium keys failed or empty. Falling back to Free Google.');
    return this.freeGoogle.translate(text, targetLanguage, sourceLanguage);
  }

  getName(): string {
    return 'WaterfallRouter';
  }
}

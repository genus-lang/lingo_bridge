import { TranslationProvider } from './ProviderInterface';

export class GoogleProvider implements TranslationProvider {
  async translate(text: string, targetLanguage: string, sourceLanguage?: string): Promise<string> {
    // Implementation placeholder
    return `[Google Translate to ${targetLanguage}]: ${text}`;
  }
  
  getName(): string {
    return 'Google Translate';
  }
}

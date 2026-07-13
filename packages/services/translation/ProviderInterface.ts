export interface TranslationProvider {
  translate(text: string, targetLanguage: string, sourceLanguage?: string): Promise<string>;
  getName(): string;
}

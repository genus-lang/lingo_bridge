import Dexie, { type EntityTable } from 'dexie';

export interface TranslationRecord {
  id?: number;
  hash: string;
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  timestamp: number;
}

export class LanTraDatabase extends Dexie {
  translations!: EntityTable<TranslationRecord, 'id'>;

  constructor() {
    super('LanTraDatabase');
    this.version(1).stores({
      translations: '++id, hash, [sourceLanguage+targetLanguage]'
    });
  }
}

export const db = new LanTraDatabase();

export async function getCachedTranslation(hash: string): Promise<string | null> {
  const record = await db.translations.where('hash').equals(hash).first();
  return record ? record.translatedText : null;
}

export async function cacheTranslation(record: Omit<TranslationRecord, 'id' | 'timestamp'>): Promise<void> {
  await db.translations.add({
    ...record,
    timestamp: Date.now()
  });
}

export async function getRecentTranslations(limit: number = 20): Promise<TranslationRecord[]> {
  return await db.translations.orderBy('timestamp').reverse().limit(limit).toArray();
}

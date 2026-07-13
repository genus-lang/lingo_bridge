/**
 * Language detection using the Google Translate detection API (same endpoint we use for translation).
 * This is free and requires no API key.
 */
export async function detectLanguage(text: string): Promise<string> {
  if (!text || text.trim().length < 2) return 'en';

  try {
    const q = encodeURIComponent(text.slice(0, 200)); // Only send first 200 chars for detection
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${q}`;
    const response = await fetch(url);
    if (!response.ok) return 'en';
    
    const data = await response.json();
    // Response format: [[["translated","original",null,null,10]],null,"detected_lang"]
    const detected = data[2] as string;
    return detected || 'en';
  } catch {
    return 'en';
  }
}

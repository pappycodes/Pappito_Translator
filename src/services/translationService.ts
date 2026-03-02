import { GoogleGenAI, Type } from "@google/genai";

// Initialize with a placeholder; the actual key will be passed or picked up from process.env if available globally
// But since we are in a module, we might need to instantiate this per call or ensure process.env is populated.
// In Vite with the define plugin, process.env.GEMINI_API_KEY is replaced at build time.

export async function getTranslationAlternatives(
  apiKey: string,
  originalText: string, 
  translatedText: string, 
  sourceLanguage: 'sw' | 'en'
): Promise<string[]> {
  if (!apiKey) return [];

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const targetLang = sourceLanguage === 'sw' ? 'English' : 'Swahili';
    const sourceLang = sourceLanguage === 'sw' ? 'Swahili' : 'English';

    const prompt = `
      I am translating from ${sourceLang} to ${targetLang}.
      
      Original text: "${originalText}"
      Current translation: "${translatedText}"
      
      Please provide 3 alternative translations for the original text in ${targetLang}.
      These should offer different nuances (e.g., more formal, more casual, or using synonyms).
      
      Return ONLY a JSON array of strings. Example: ["Alt 1", "Alt 2", "Alt 3"]
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    const responseText = response.text;
    const json = JSON.parse(responseText || '[]');
    return Array.isArray(json) ? json : [];
  } catch (error) {
    console.error("Error fetching alternatives:", error);
    return [];
  }
}

export async function translateText(
  apiKey: string,
  text: string,
  sourceLanguage: 'sw' | 'en'
): Promise<string> {
  if (!apiKey || !text.trim()) return '';

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const targetLang = sourceLanguage === 'sw' ? 'English' : 'Swahili';
    const sourceLang = sourceLanguage === 'sw' ? 'Swahili' : 'English';

    const prompt = `
      Translate the following text from ${sourceLang} to ${targetLang}.
      Provide ONLY the translation. Do not add any conversational filler or explanations.
      
      Text: "${text}"
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ role: 'user', parts: [{ text: prompt }] }]
    });

    return response.text || '';
  } catch (error) {
    console.error("Error translating text:", error);
    return "ERROR: TRANSLATION_FAILED";
  }
}

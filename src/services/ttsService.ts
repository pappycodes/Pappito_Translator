import { GoogleGenAI, Modality } from "@google/genai";

export async function generateSpeech(
  apiKey: string, 
  text: string,
  voiceName: string = 'Kore'
): Promise<string | null> {
  if (!apiKey || !text) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Read this text aloud: "${text}"` }] }],
      config: {
        responseModalities: ["AUDIO"], // Use string literal to be safe
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (error) {
    console.error("Error generating speech:", error);
    return null;
  }
}

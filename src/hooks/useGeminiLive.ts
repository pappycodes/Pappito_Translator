import { useState, useCallback, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { useAudioRecorder } from './useAudioRecorder';
import { useAudioPlayer } from './useAudioPlayer';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  isPartial?: boolean;
  alternatives?: string[];
}

interface UseGeminiLiveProps {
  apiKey: string;
  systemInstruction: string;
  voiceName?: string;
}

export function useGeminiLive({ apiKey, systemInstruction, voiceName = "Kore" }: UseGeminiLiveProps) {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentVolume, setCurrentVolume] = useState(0);
  
  const sessionRef = useRef<any>(null);
  const isConnectedRef = useRef(false);

  const { playAudioChunk, stopAudio, isPlaying: isAiSpeaking } = useAudioPlayer();

  const updateMessage = useCallback((id: string, updates: Partial<Message>) => {
    setMessages(prev => prev.map(msg => msg.id === id ? { ...msg, ...updates } : msg));
  }, []);

  const onAudioData = useCallback((base64Data: string) => {
    if (isConnectedRef.current && sessionRef.current) {
      sessionRef.current.sendRealtimeInput({
        media: {
          mimeType: "audio/pcm;rate=16000",
          data: base64Data
        }
      });
    }
  }, []);

  const { startRecording, stopRecording, isRecording, volume: micVolume } = useAudioRecorder(onAudioData);

  useEffect(() => {
    setCurrentVolume(isAiSpeaking ? (Math.random() * 50 + 50) : micVolume);
  }, [micVolume, isAiSpeaking]);

  const connect = useCallback(async () => {
    if (!apiKey) {
        console.error("No API key provided");
        return;
    }

    try {
      setStatus('connecting');
      const ai = new GoogleGenAI({ apiKey });
      
      const config = {
        model: "gemini-2.5-flash-native-audio-preview-09-2025",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          systemInstruction: {
             parts: [{ text: systemInstruction }]
          },
        },
      };

      const session = await ai.live.connect({
        ...config,
        callbacks: {
          onopen: async () => {
            console.log("Gemini Live Connected");
            setStatus('connected');
            isConnectedRef.current = true;
            await startRecording();
          },
          onmessage: (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
              playAudioChunk(base64Audio);
            }

            // Handle Text Output (Model)
            // The model might send text parts along with audio or in separate chunks
            const textParts = message.serverContent?.modelTurn?.parts?.filter(p => p.text).map(p => p.text).join('');
            if (textParts) {
                setMessages(prev => {
                    const lastMsg = prev[prev.length - 1];
                    if (lastMsg && lastMsg.role === 'model' && lastMsg.isPartial) {
                        return [
                            ...prev.slice(0, -1),
                            { ...lastMsg, text: lastMsg.text + textParts }
                        ];
                    } else {
                        return [
                            ...prev,
                            {
                                id: Date.now().toString(),
                                role: 'model',
                                text: textParts,
                                timestamp: new Date(),
                                isPartial: true
                            }
                        ];
                    }
                });
            }
            
            if (message.serverContent?.turnComplete) {
                 setMessages(prev => {
                    const lastMsg = prev[prev.length - 1];
                    if (lastMsg && lastMsg.role === 'model' && lastMsg.isPartial) {
                        return [
                            ...prev.slice(0, -1),
                            { ...lastMsg, isPartial: false }
                        ];
                    }
                    return prev;
                });
            }

            // Handle Interruption
            if (message.serverContent?.interrupted) {
              console.log("Interrupted");
              stopAudio();
              setMessages(prev => {
                  const lastMsg = prev[prev.length - 1];
                  if (lastMsg && lastMsg.role === 'model') {
                      return [...prev.slice(0, -1), { ...lastMsg, isPartial: false, text: lastMsg.text + " [Interrupted]" }];
                  }
                  return prev;
              });
            }
          },
          onclose: () => {
            console.log("Gemini Live Closed");
            setStatus('disconnected');
            isConnectedRef.current = false;
            stopRecording();
          },
          onerror: (err) => {
            console.error("Gemini Live Error:", err);
            setStatus('error');
            isConnectedRef.current = false;
            stopRecording();
          }
        }
      });

      sessionRef.current = session;

    } catch (error) {
      console.error("Connection failed:", error);
      setStatus('error');
      stopRecording();
    }
  }, [apiKey, systemInstruction, voiceName, startRecording, stopRecording, playAudioChunk, stopAudio]);

  const disconnect = useCallback(() => {
    if (sessionRef.current) {
        // @ts-ignore
        sessionRef.current.close(); 
        sessionRef.current = null;
    }
    isConnectedRef.current = false;
    setStatus('disconnected');
    stopRecording();
    stopAudio();
  }, [stopRecording, stopAudio]);

  // Helper to manually add user messages (e.g. from Web Speech API)
  const addUserMessage = useCallback((text: string) => {
      setMessages(prev => [
          ...prev,
          {
              id: Date.now().toString(),
              role: 'user',
              text,
              timestamp: new Date(),
              isPartial: false
          }
      ]);
  }, []);

  // Helper to manually add model messages (e.g. from text translation)
  const addModelMessage = useCallback((text: string) => {
      setMessages(prev => [
          ...prev,
          {
              id: Date.now().toString(),
              role: 'model',
              text,
              timestamp: new Date(),
              isPartial: false
          }
      ]);
  }, []);

  return {
    connect,
    disconnect,
    status,
    messages,
    currentVolume,
    isAiSpeaking,
    addUserMessage,
    addModelMessage,
    updateMessage
  };
}

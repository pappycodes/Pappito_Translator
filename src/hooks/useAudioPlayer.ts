import { useRef, useCallback, useState, useEffect } from 'react';

export interface AudioPlayerHook {
  playAudioChunk: (base64Data: string) => void;
  stopAudio: () => void;
  isPlaying: boolean;
}

export function useAudioPlayer(): AudioPlayerHook {
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const ensureAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate: 24000 }); // Gemini usually sends 24kHz
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  }, []);

  const playAudioChunk = useCallback(async (base64Data: string) => {
    try {
      const ctx = ensureAudioContext();
      
      // Convert base64 to ArrayBuffer
      const binaryString = atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      // The data from Gemini is raw PCM (Int16), not a WAV file.
      // We need to convert it to AudioBuffer manually.
      const int16Data = new Int16Array(bytes.buffer);
      const float32Data = new Float32Array(int16Data.length);
      
      for (let i = 0; i < int16Data.length; i++) {
        float32Data[i] = int16Data[i] / 32768.0;
      }

      const buffer = ctx.createBuffer(1, float32Data.length, 24000);
      buffer.copyToChannel(float32Data, 0);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      // Schedule playback
      const currentTime = ctx.currentTime;
      // If nextStartTime is in the past, reset it to now
      if (nextStartTimeRef.current < currentTime) {
        nextStartTimeRef.current = currentTime;
      }
      
      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += buffer.duration;
      
      activeSourcesRef.current.push(source);
      source.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter(s => s !== source);
        if (activeSourcesRef.current.length === 0) {
            setIsPlaying(false);
        }
      };
      
      setIsPlaying(true);

    } catch (error) {
      console.error("Error playing audio chunk:", error);
    }
  }, [ensureAudioContext]);

  const stopAudio = useCallback(() => {
    activeSourcesRef.current.forEach(source => {
        try {
            source.stop();
        } catch (e) {
            // ignore
        }
    });
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
    setIsPlaying(false);
  }, []);

  useEffect(() => {
      return () => stopAudio();
  }, [stopAudio]);

  return { playAudioChunk, stopAudio, isPlaying };
}

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Settings, MessageSquare, Languages, Volume2, StopCircle, RefreshCw, AlertCircle, Download, Trash2, Search, Sparkles, Terminal, Cpu, Radio } from 'lucide-react';
import { useGeminiLive, Message } from './hooks/useGeminiLive';
import { AudioVisualizer } from './components/AudioVisualizer';
import { RoboticHead } from './components/RoboticHead';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { getTranslationAlternatives, translateText } from './services/translationService';
import { generateSpeech } from './services/ttsService';
import { useAudioPlayer } from './hooks/useAudioPlayer';

type AppMode = 'translation' | 'conversation';
type Language = 'sw' | 'en';

export default function App() {
  const [mode, setMode] = useState<AppMode>('translation');
  const [language, setLanguage] = useState<Language>('sw');
  const [showTranscript, setShowTranscript] = useState(false);
  const [apiKey, setApiKey] = useState(process.env.GEMINI_API_KEY || '');
  const [lastProcessedMessageId, setLastProcessedMessageId] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  
  const { playAudioChunk, isPlaying: isTTSPlaying } = useAudioPlayer();

  // System instructions based on mode
  const getSystemInstruction = () => {
    if (mode === 'translation') {
      return `SYSTEM_DIRECTIVE: EXECUTE TRANSLATION PROTOCOL. 
      SOURCE_LANG: DETECT (SWAHILI/ENGLISH). 
      TARGET_LANG: INVERT. 
      OUTPUT_FORMAT: RAW_TRANSLATION_ONLY. 
      RESTRICTION: NO_CONVERSATIONAL_FILLER. 
      PRIORITY: MAINTAIN_TONE_INTEGRITY.`;
    } else {
      return `SYSTEM_DIRECTIVE: ENGAGE CONVERSATIONAL AI SUBROUTINE. 
      MODE: BILINGUAL_INTERACTION (SW/EN). 
      ADAPTABILITY: HIGH. 
      CULTURAL_DATABASE: EAST_AFRICAN_CONTEXT_LOADED. 
      PRIMARY_OBJECTIVE: FLUENT_DIALOGUE.`;
    }
  };

  const { 
    connect, 
    disconnect, 
    status, 
    messages, 
    currentVolume, 
    isAiSpeaking,
    addUserMessage,
    addModelMessage,
    updateMessage
  } = useGeminiLive({
    apiKey,
    systemInstruction: getSystemInstruction(),
    voiceName: "Kore"
  });

  // Effect to fetch alternatives for completed translations
  useEffect(() => {
    if (mode !== 'translation') return;

    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== 'model' || lastMsg.isPartial) return;
    
    if (lastMsg.id === lastProcessedMessageId) return;

    // Find the corresponding user message (usually the one before)
    const userMsg = messages[messages.length - 2];
    // Only proceed if we have a user message and it's reasonably recent (to avoid mismatch)
    if (!userMsg || userMsg.role !== 'user') return;

    setLastProcessedMessageId(lastMsg.id);

    // Fetch alternatives
    getTranslationAlternatives(apiKey, userMsg.text, lastMsg.text, language)
      .then(alts => {
         if (alts.length > 0) {
            updateMessage(lastMsg.id, { alternatives: alts });
         }
      });

  }, [messages, mode, language, lastProcessedMessageId, updateMessage, apiKey]);

  // Web Speech API for user transcription fallback/UI
  const { 
    transcript, 
    startListening: startSpeechRec, 
    stopListening: stopSpeechRec, 
    resetTranscript 
  } = useSpeechRecognition(language === 'sw' ? 'sw-TZ' : 'en-US');

  // Effect to sync speech recognition with Gemini connection
  useEffect(() => {
    if (status === 'connected') {
      // Small delay to ensure mic is ready or just restart if language changed
      stopSpeechRec();
      setTimeout(() => startSpeechRec(), 100);
    } else {
      stopSpeechRec();
    }
  }, [status, language, startSpeechRec, stopSpeechRec]);

  const handleToggleConnection = () => {
    if (status === 'connected' || status === 'connecting') {
      disconnect();
    } else {
      connect();
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim() || isTranslating) return;

    const text = manualInput.trim();
    setManualInput('');
    setIsTranslating(true);

    // Add user message immediately
    addUserMessage(text);

    // Get translation
    const translation = await translateText(apiKey, text, language);
    
    // Add model response
    addModelMessage(translation);
    setIsTranslating(false);
  };

  const handleModeChange = (newMode: AppMode) => {
    if (status === 'connected') {
      disconnect();
    }
    setMode(newMode);
  };

  const handlePlayTTS = async (text: string, msgId: string) => {
    if (playingMessageId === msgId && isTTSPlaying) return;
    
    setPlayingMessageId(msgId);
    const base64Audio = await generateSpeech(apiKey, text);
    if (base64Audio) {
      playAudioChunk(base64Audio);
    }
    // Reset playing state after a delay or when audio finishes (handled by useAudioPlayer mostly, but we track ID here)
    setTimeout(() => setPlayingMessageId(null), 3000); // Simple timeout for UI feedback reset
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  useEffect(scrollToBottom, [messages, transcript]);

  return (
    <div className="min-h-screen bg-cyber-black text-cyber-green font-mono flex flex-col relative overflow-hidden selection:bg-cyber-magenta selection:text-white">
      {/* CRT Scanlines Overlay */}
      <div className="scanlines"></div>
      
      {/* Header */}
      <header className="border-b-2 border-cyber-green px-6 py-4 flex items-center justify-between z-10 bg-cyber-black relative">
        <div className="absolute bottom-0 left-0 w-full h-[2px] bg-cyber-green opacity-50 shadow-[0_0_10px_#00ff00]"></div>
        <div className="flex items-center gap-4">
          <div className="bg-cyber-green text-cyber-black p-2 font-bold uppercase tracking-widest border-2 border-cyber-green shadow-[4px_4px_0px_#00f0ff]">
            <RoboticHead isTalking={isAiSpeaking || isTranslating} className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tighter uppercase glitch-text font-sans" data-text="PAPPITO_TRANSLATOR">PAPPITO_TRANSLATOR</h1>
            <p className="text-xs text-cyber-cyan uppercase tracking-widest">/// NEURAL_BRIDGE_ACTIVE ///</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex border-2 border-cyber-green p-1 gap-1 bg-black/50">
            <button
              onClick={() => handleModeChange('translation')}
              className={`px-4 py-1 text-sm font-bold uppercase tracking-wider transition-all border-r-2 border-cyber-green font-sans ${
                mode === 'translation' 
                  ? 'bg-cyber-green text-cyber-black' 
                  : 'text-cyber-green hover:bg-cyber-green/20'
              }`}
            >
              TRANS_MODE
            </button>
            <button
              onClick={() => handleModeChange('conversation')}
              className={`px-4 py-1 text-sm font-bold uppercase tracking-wider transition-all font-sans ${
                mode === 'conversation' 
                  ? 'bg-cyber-magenta text-white' 
                  : 'text-cyber-magenta hover:bg-cyber-magenta/20'
              }`}
            >
              CHAT_MODE
            </button>
          </div>
          
          <button 
            onClick={() => setShowTranscript(!showTranscript)}
            className={`p-2 border-2 border-cyber-cyan hover:bg-cyber-cyan hover:text-black transition-all ${showTranscript ? 'bg-cyber-cyan text-black' : 'text-cyber-cyan'}`}
          >
            <MessageSquare className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden relative z-10">
        {/* Conversation Area */}
        <div className={`flex-1 flex flex-col transition-all duration-300 ${showTranscript ? 'mr-96' : ''}`}>
          
          {/* Messages List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide">
            {messages.length === 0 && !transcript && (
              <div className="h-full flex flex-col items-center justify-center text-cyber-green/50">
                <div className="w-48 h-48 border-4 border-dashed border-cyber-green/30 flex items-center justify-center mb-6 animate-pulse">
                  <RoboticHead isTalking={isAiSpeaking || isTranslating} className="w-32 h-32 text-cyber-green/50" />
                </div>
                <p className="text-xl font-bold uppercase tracking-widest glitch-text font-sans" data-text="INITIALIZE_AUDIO_INPUT">INITIALIZE_AUDIO_INPUT</p>
                <p className="text-sm mt-2 text-cyber-cyan">/// WAITING_FOR_SIGNAL ///</p>
              </div>
            )}

            {messages.map((msg) => (
              <motion.div
                initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] border-2 p-4 relative ${
                  msg.role === 'user' 
                    ? 'border-cyber-green bg-cyber-green/10 text-cyber-green' 
                    : 'border-cyber-magenta bg-cyber-magenta/10 text-cyber-magenta'
                }`}>
                  {/* Corner Accents */}
                  <div className={`absolute top-0 w-2 h-2 bg-current ${msg.role === 'user' ? 'right-0' : 'left-0'}`}></div>
                  <div className={`absolute bottom-0 w-2 h-2 bg-current ${msg.role === 'user' ? 'left-0' : 'right-0'}`}></div>
                  
                  <div className="flex items-center gap-2 mb-2 border-b border-current/20 pb-1 justify-between">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase">{msg.role === 'user' ? 'USER_INPUT' : 'SYSTEM_RESPONSE'}</span>
                        <span className="text-[10px] opacity-60 font-mono">{msg.timestamp.toLocaleTimeString()}</span>
                    </div>
                    {msg.role === 'model' && (
                        <button 
                            onClick={() => handlePlayTTS(msg.text, msg.id)}
                            className={`p-1 hover:bg-white/20 transition-colors rounded-none ${playingMessageId === msg.id ? 'text-white animate-pulse' : ''}`}
                            title="PLAY_AUDIO"
                        >
                            <Volume2 className="w-4 h-4" />
                        </button>
                    )}
                  </div>

                  <div className="relative group/text w-fit">
                    <p className={`text-lg leading-relaxed whitespace-pre-wrap font-sans ${msg.alternatives?.length ? 'cursor-help border-b-2 border-dotted border-cyber-cyan/50 hover:bg-cyber-cyan/10 transition-colors' : ''}`}>
                      {msg.text}
                    </p>
                    
                    {/* Alternatives Tooltip */}
                    {msg.alternatives && msg.alternatives.length > 0 && (
                        <div className="absolute bottom-full left-0 mb-2 w-72 bg-black border-2 border-cyber-cyan text-cyber-cyan text-xs p-4 opacity-0 group-hover/text:opacity-100 transition-opacity duration-200 pointer-events-none z-50 shadow-[4px_4px_0px_#00f0ff]">
                           <div className="flex items-center gap-2 mb-2 border-b border-cyber-cyan pb-1">
                             <Sparkles className="w-3 h-3 text-cyber-magenta" />
                             <p className="font-bold text-cyber-cyan uppercase glitch-text" data-text="/// ALTERNATIVES ///">/// ALTERNATIVES ///</p>
                           </div>
                           <ul className="space-y-2 font-mono">
                             {msg.alternatives.map((alt, i) => (
                               <li key={i} className="flex items-start gap-2 group/item">
                                 <span className="text-cyber-magenta font-bold group-hover/item:text-white transition-colors">[{i + 1}]</span>
                                 <span className="text-white/90 group-hover/item:text-cyber-cyan transition-colors">{alt}</span>
                               </li>
                             ))}
                           </ul>
                        </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}

            {/* Live Transcript Draft */}
            {transcript && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-end"
              >
                <div className="max-w-[85%] border-2 border-cyber-green border-dashed p-4 bg-black/80 relative">
                   <div className="flex items-center gap-2 mb-2 text-cyber-green animate-pulse">
                      <Radio className="w-4 h-4" />
                      <span className="text-xs font-bold uppercase tracking-widest">RECEIVING_TRANSMISSION...</span>
                   </div>
                   <p className="text-lg leading-relaxed font-mono text-cyber-green">{transcript}<span className="animate-pulse">_</span></p>
                </div>
              </motion.div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Manual Input Section */}
          <div className="px-6 pb-2">
            <form onSubmit={handleManualSubmit} className="relative flex items-center border-2 border-cyber-green bg-black/80 shadow-[4px_4px_0px_#00ff00]">
              <div className="pl-3 pr-2 text-cyber-green font-bold animate-pulse">{'>'}</div>
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder={language === 'sw' ? "ENTER_SWAHILI_TEXT..." : "ENTER_ENGLISH_TEXT..."}
                className="flex-1 bg-transparent border-none text-cyber-green placeholder-cyber-green/50 py-3 px-2 focus:outline-none font-sans uppercase tracking-wider"
                disabled={isTranslating}
              />
              <button 
                type="submit"
                disabled={!manualInput.trim() || isTranslating}
                className="px-4 py-2 text-cyber-black bg-cyber-green font-bold uppercase hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-sans"
              >
                {isTranslating ? 'PROCESSING...' : 'EXECUTE'}
              </button>
            </form>
          </div>

          {/* Bottom Controls */}
          <div className="bg-cyber-black border-t-2 border-cyber-green p-6 relative">
            <div className="absolute top-0 left-0 w-full h-[1px] bg-cyber-green shadow-[0_0_10px_#00ff00]"></div>
            
            <div className="max-w-4xl mx-auto flex flex-col items-center gap-8">
              
              {/* Status & Visualizer */}
              <div className="w-full flex items-center justify-between gap-4">
                <div className="text-xs font-bold uppercase tracking-widest text-cyber-cyan w-32">
                   STATUS: {status === 'connected' ? 'CONNECTED' : 'OFFLINE'}
                </div>
                
                <div className="flex-1 h-16 border border-cyber-green/30 bg-black/50 flex items-center justify-center relative overflow-hidden">
                  {/* Grid Background */}
                  <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(0deg, transparent 24%, rgba(0, 255, 0, .3) 25%, rgba(0, 255, 0, .3) 26%, transparent 27%, transparent 74%, rgba(0, 255, 0, .3) 75%, rgba(0, 255, 0, .3) 76%, transparent 77%, transparent), linear-gradient(90deg, transparent 24%, rgba(0, 255, 0, .3) 25%, rgba(0, 255, 0, .3) 26%, transparent 27%, transparent 74%, rgba(0, 255, 0, .3) 75%, rgba(0, 255, 0, .3) 76%, transparent 77%, transparent)', backgroundSize: '20px 20px' }}></div>
                  
                  {status === 'connected' ? (
                    <AudioVisualizer 
                      volume={currentVolume} 
                      isActive={true} 
                      color={isAiSpeaking ? "bg-cyber-magenta" : "bg-cyber-green"}
                    />
                  ) : (
                    <div className="text-cyber-green/50 text-xs uppercase tracking-widest animate-pulse">
                      /// NO_SIGNAL ///
                    </div>
                  )}
                </div>

                <div className="text-xs font-bold uppercase tracking-widest text-cyber-magenta w-32 text-right">
                   VOL: {Math.round(currentVolume)}%
                </div>
              </div>

              {/* Main Action Button */}
              <div className="flex items-center gap-8">
                 <button 
                    onClick={() => setLanguage(prev => prev === 'sw' ? 'en' : 'sw')}
                    className={`w-16 h-16 border-2 flex items-center justify-center font-bold text-xl uppercase transition-all hover:shadow-[4px_4px_0px_currentColor] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                      language === 'sw' ? 'border-cyber-green text-cyber-green' : 'border-cyber-cyan text-cyber-cyan'
                    }`}
                 >
                    {language}
                 </button>

                 <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleToggleConnection}
                    className={`w-24 h-24 border-4 flex items-center justify-center shadow-[6px_6px_0px_#000] transition-all relative group ${
                      status === 'connected' 
                        ? 'bg-red-600 border-red-400 text-white hover:bg-red-500' 
                        : 'bg-cyber-green border-white text-black hover:bg-cyber-green/80'
                    }`}
                 >
                    {status === 'connected' ? (
                      <div className="relative">
                        <StopCircle className="w-12 h-12" />
                        <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-widest text-red-500 whitespace-nowrap">TERMINATE</span>
                      </div>
                    ) : (
                      <div className="relative">
                        <Mic className="w-12 h-12" />
                        <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-widest text-cyber-green whitespace-nowrap group-hover:text-white">INITIATE</span>
                      </div>
                    )}
                 </motion.button>

                 <button className="w-16 h-16 border-2 border-cyber-cyan text-cyber-cyan flex items-center justify-center hover:bg-cyber-cyan hover:text-black transition-all hover:shadow-[4px_4px_0px_#00f0ff]">
                    <Settings className="w-8 h-8" />
                 </button>
              </div>
            </div>
          </div>
        </div>

        {/* Transcript Sidebar */}
        <AnimatePresence>
          {showTranscript && (
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="absolute right-0 top-0 bottom-0 w-96 bg-black border-l-4 border-cyber-cyan shadow-[-10px_0_20px_rgba(0,240,255,0.2)] z-20 flex flex-col"
            >
              <div className="p-4 border-b-2 border-cyber-cyan flex items-center justify-between bg-cyber-cyan/10">
                <h3 className="font-bold text-cyber-cyan uppercase tracking-widest glitch-text" data-text="DATA_LOGS">DATA_LOGS</h3>
                <div className="flex gap-2">
                   <button className="p-2 border border-cyber-cyan text-cyber-cyan hover:bg-cyber-cyan hover:text-black transition-colors">
                      <Download className="w-4 h-4" />
                   </button>
                   <button className="p-2 border border-cyber-magenta text-cyber-magenta hover:bg-cyber-magenta hover:text-white transition-colors">
                      <Trash2 className="w-4 h-4" />
                   </button>
                </div>
              </div>
              
              <div className="p-4 border-b border-cyber-cyan/30">
                 <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-cyber-cyan" />
                    <input 
                      type="text" 
                      placeholder="SEARCH_LOGS..." 
                      className="w-full pl-10 pr-4 py-2 bg-black border border-cyber-cyan text-cyber-cyan placeholder-cyber-cyan/50 focus:outline-none focus:border-white focus:shadow-[0_0_10px_#00f0ff] font-mono text-sm"
                    />
                 </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono text-sm">
                 {messages.map((msg) => (
                    <div key={msg.id} className="border-l-2 border-dashed pl-3 py-1 border-current" style={{ color: msg.role === 'user' ? 'var(--color-cyber-green)' : 'var(--color-cyber-magenta)' }}>
                       <div className="flex items-center gap-2 mb-1 opacity-70">
                          <span className="font-bold uppercase tracking-wider">
                             {msg.role === 'user' ? '>> USR' : '>> SYS'}
                          </span>
                          <span className="text-[10px]">
                             {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                       </div>
                       <p className="leading-relaxed opacity-90">{msg.text}</p>
                    </div>
                 ))}
                 {transcript && (
                    <div className="border-l-2 border-dashed pl-3 py-1 border-cyber-green opacity-50">
                       <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold uppercase tracking-wider text-cyber-green">&gt;&gt; USR</span>
                          <span className="text-[10px] text-cyber-green">NOW</span>
                       </div>
                       <p className="text-cyber-green leading-relaxed">{transcript}...</p>
                    </div>
                 )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

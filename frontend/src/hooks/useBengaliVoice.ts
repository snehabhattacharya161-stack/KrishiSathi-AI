import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../types';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
}

export function useBengaliVoice(language: Language, onTranscript: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string>('');
  const [speakingMsgId, setSpeakingMsgId] = useState<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const speechSupported = Boolean(SpeechRecognitionCtor);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  const startListening = useCallback(() => {
    if (!SpeechRecognitionCtor) {
      setVoiceStatus(
        language === 'bn'
          ? 'এই ব্রাউজারে ভয়েস টাইপিং সমর্থিত নয়; অনুগ্রহ করে নিচে লিখুন।'
          : 'Browser speech recognition is not supported here; please use text input.'
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition: SpeechRecognitionInstance = new SpeechRecognitionCtor();
    recognition.lang = language === 'bn' ? 'bn-IN' : 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      if (transcript.trim()) {
        onTranscript(transcript.trim());
      }
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      setVoiceStatus(
        language === 'bn'
          ? `ভয়েস সমস্যা (${event.error || 'unknown'}) — বাংলায় লিখে পাঠান।`
          : `Voice input error (${event.error || 'unknown'}) — please use text input.`
      );
    };

    recognition.onend = () => {
      setIsListening(false);
      setVoiceStatus('');
    };

    recognitionRef.current = recognition;
    setVoiceStatus(language === 'bn' ? 'শুনছি... বাংলায় বলুন' : 'Listening... speak now');
    setIsListening(true);
    recognition.start();
  }, [SpeechRecognitionCtor, isListening, language, onTranscript]);

  const speakText = useCallback(
    (msgId: number, text: string, rate = 0.95) => {
      if (!ttsSupported) return;
      if (speakingMsgId === msgId) {
        window.speechSynthesis.cancel();
        setSpeakingMsgId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const targetLang = language === 'bn' ? 'bn' : 'en';
      const preferredVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('bn-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang));
      if (preferredVoice) {
        utterance.voice = preferredVoice;
        utterance.lang = preferredVoice.lang;
      } else {
        utterance.lang = language === 'bn' ? 'bn-IN' : 'en-IN';
      }
      utterance.rate = rate;
      utterance.onend = () => setSpeakingMsgId(null);
      utterance.onerror = () => setSpeakingMsgId(null);
      setSpeakingMsgId(msgId);
      window.speechSynthesis.speak(utterance);
    },
    [language, speakingMsgId, ttsSupported]
  );

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  }, [ttsSupported]);

  return {
    speechSupported,
    ttsSupported,
    isListening,
    voiceStatus,
    speakingMsgId,
    startListening,
    speakText,
    stopSpeaking,
  };
}

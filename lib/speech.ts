// Search by voice. The phone's own speech service does the listening. App versions
// installed before the microphone was added don't have the native part, so there
// `available` is false and the search box offers the keyboard's microphone instead.

import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionErrorCode } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { Language } from './language';

type Speech = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

function findSpeech(): Speech | null {
  // The package throws while loading when the native part is missing, so look first.
  if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoSpeechRecognition')) return null;
  try {
    return require('expo-speech-recognition').ExpoSpeechRecognitionModule;
  } catch {
    return null;
  }
}

const LOCALES: Record<Language, string> = { en: 'en-US', ar: 'ar-AE' };

/** Why nothing was heard, in words for the customer. Empty when they stopped it themselves. */
function problem(code: ExpoSpeechRecognitionErrorCode): string {
  switch (code) {
    case 'aborted':
      return '';
    case 'not-allowed':
      return 'Allow the microphone in your phone settings to search by voice.';
    case 'no-speech':
    case 'speech-timeout':
      return "We didn't hear anything. Tap the microphone and try again.";
    case 'network':
      return 'Voice search needs an internet connection.';
    default:
      return 'Voice search is not working right now. Please type instead.';
  }
}

type Options = {
  /** Called with the words so far while the customer speaks. */
  onText: (text: string) => void;
  /** Called once with the final words. */
  onDone: (text: string) => void;
  /** Called when this phone or app version can't listen. */
  onUnavailable: () => void;
  onProblem: (message: string) => void;
};

export function useVoiceSearch(language: Language, options: Options) {
  const [listening, setListening] = useState(false);
  const stopListening = useRef<(() => void) | null>(null);

  // Leaving the screen must not keep the microphone on.
  useEffect(() => () => stopListening.current?.(), []);

  const toggle = async () => {
    if (stopListening.current) {
      stopListening.current();
      return;
    }
    const speech = findSpeech();
    if (!speech || !speech.isRecognitionAvailable()) {
      options.onUnavailable();
      return;
    }

    let heard = '';
    let cancelled = false;
    const subscriptions = [
      speech.addListener('result', event => {
        heard = event.results[0]?.transcript ?? heard;
        options.onText(heard);
      }),
      speech.addListener('error', event => {
        const message = problem(event.error);
        if (message && !cancelled) options.onProblem(message);
        heard = '';
      }),
      speech.addListener('end', () => {
        finish();
        if (heard.trim() && !cancelled) options.onDone(heard.trim());
      }),
    ];
    const finish = () => {
      subscriptions.forEach(s => s.remove());
      stopListening.current = null;
      if (!cancelled) setListening(false);
    };
    stopListening.current = () => {
      cancelled = true;
      setListening(false);
      finish();
      speech.abort();
    };

    setListening(true);
    try {
      const permission = await speech.requestPermissionsAsync();
      if (cancelled) return;
      if (!permission.granted) {
        finish();
        options.onProblem(problem('not-allowed'));
        return;
      }
      speech.start({ lang: LOCALES[language], interimResults: true, maxAlternatives: 1 });
    } catch {
      if (cancelled) return;
      finish();
      options.onProblem(problem('unknown'));
    }
  };

  return { listening, toggle };
}

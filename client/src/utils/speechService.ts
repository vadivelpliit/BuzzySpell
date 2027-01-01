// Web Speech API wrapper for TTS and Speech Recognition

class SpeechService {
  private synthesis: SpeechSynthesis | null;
  private recognition: any; // SpeechRecognition
  private voices: SpeechSynthesisVoice[] = [];
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private unlocked = false;

  constructor() {
    this.synthesis = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.loadVoices();

    if (this.synthesis) {
      this.synthesis.addEventListener('voiceschanged', () => this.loadVoices());
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.lang = 'en-US';
    }
  }

  private loadVoices() {
    this.voices = this.synthesis?.getVoices() ?? [];
  }

  private pickVoice(): SpeechSynthesisVoice | undefined {
    if (this.voices.length === 0) this.loadVoices();
    return (
      this.voices.find((voice) => voice.lang.startsWith('en') && voice.name.includes('Zira')) ||
      this.voices.find((voice) => voice.lang.startsWith('en-US')) ||
      this.voices.find((voice) => voice.lang.startsWith('en'))
    );
  }

  unlock(): void {
    if (!this.synthesis) return;
    this.synthesis.resume();
    if (this.unlocked) return;

    const warmup = new SpeechSynthesisUtterance(' ');
    warmup.volume = 0;
    warmup.rate = 2;
    this.synthesis.speak(warmup);
    this.unlocked = true;
  }

  speak(text: string, options?: {
    rate?: number;
    pitch?: number;
    volume?: number;
    voice?: string;
  }): Promise<void> {
    return new Promise((resolve, reject) => {
      void this.speakInternal(text, options).then(resolve).catch(reject);
    });
  }

  private async speakInternal(text: string, options?: {
    rate?: number;
    pitch?: number;
    volume?: number;
    voice?: string;
  }): Promise<void> {
    if (!this.synthesis) {
      throw new Error('Speech synthesis not supported');
    }

    const spoken = text.trim();
    if (!spoken) return;

    this.unlock();

    if (this.synthesis.speaking || this.synthesis.pending) {
      this.synthesis.cancel();
      await wait(80);
    }

    this.synthesis.resume();

    await new Promise<void>((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(spoken);
      this.currentUtterance = utterance;

      utterance.lang = 'en-US';
      utterance.rate = options?.rate || 0.9;
      utterance.pitch = options?.pitch || 1.1;
      utterance.volume = options?.volume ?? 1;

      if (options?.voice) {
        const selectedVoice = this.voices.find((voice) => voice.name === options.voice);
        if (selectedVoice) utterance.voice = selectedVoice;
      } else {
        const preferredVoice = this.pickVoice();
        if (preferredVoice) utterance.voice = preferredVoice;
      }

      const timeoutMs = Math.max(3500, spoken.length * 140);
      const timeoutId = window.setTimeout(() => resolve(), timeoutMs);

      utterance.onend = () => {
        window.clearTimeout(timeoutId);
        if (this.currentUtterance === utterance) this.currentUtterance = null;
        resolve();
      };
      utterance.onerror = (event) => {
        window.clearTimeout(timeoutId);
        if (this.currentUtterance === utterance) this.currentUtterance = null;
        if (event.error === 'interrupted' || event.error === 'canceled') {
          resolve();
          return;
        }
        reject(event);
      };

      this.synthesis?.speak(utterance);
      this.synthesis?.resume();
    });
  }

  stop() {
    this.synthesis?.cancel();
  }

  getVoices(): SpeechSynthesisVoice[] {
    return this.voices;
  }

  startListening(onResult: (transcript: string) => void, onError?: (error: any) => void): void {
    if (!this.recognition) {
      console.error('Speech recognition not supported');
      onError?.(new Error('Speech recognition not supported'));
      return;
    }

    this.recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      onResult(transcript);
    };

    this.recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      onError?.(event);
    };

    try {
      this.recognition.start();
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      onError?.(error);
    }
  }

  stopListening() {
    if (this.recognition) {
      this.recognition.stop();
    }
  }

  isRecognitionSupported(): boolean {
    return !!this.recognition;
  }

  isSynthesisSupported(): boolean {
    return !!this.synthesis;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export default new SpeechService();

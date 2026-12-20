import { useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import type { StudioSection } from '../types/studio';

interface Props {
  onNavigate: (section: StudioSection, payload?: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface SpeechRecognitionResultLike {
  results: { [index: number]: { [index: number]: { transcript: string } } };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionResultLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const VOICE_ROUTES: { keywords: string[]; section: StudioSection; label: string }[] = [
  { keywords: ['عرض سعر', 'فاتور', 'سعر', 'تسعير'], section: 'quotations', label: 'عروض الأسعار والفواتير' },
  { keywords: ['محرر', 'مونتاج', 'فيديو', 'هوليوود'], section: 'editor', label: 'محرر هوليوود' },
  { keywords: ['توصيل', 'ورشة', 'باقة', 'باقات', 'كتالوج'], section: 'operations', label: 'التوصيل والورشة والباقات' },
  { keywords: ['منتج', 'مخزن', 'مكتبة', 'غاطسة', 'مضخة'], section: 'product-library', label: 'مكتبة المنتجات والمخزون' },
  { keywords: ['ضمان', 'كفالة', 'شهادة'], section: 'warranty', label: 'شهادات الضمان وسجل الكفالات' },
  { keywords: ['تحليل', 'ارباح', 'مبيعات', 'رئيسية', 'لوحة'], section: 'dashboard', label: 'لوحة القيادة' },
  { keywords: ['ذكاء', 'اوامر', 'دردشة', 'شات'], section: 'command', label: 'مركز الأوامر الذكي' },
  { keywords: ['حساب', 'مضخة', 'منحنى', 'قدرة'], section: 'pump-selector', label: 'حاسبة المضخات والقدرة' },
  { keywords: ['دليل', 'شرح', 'فحص'], section: 'guide', label: 'دليل الاستوديو والفحص' },
];

export function VoiceCommandButton({ onNavigate, onNotify }: Props) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const toggleVoice = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      onNotify('متصفحك لا يدعم الأوامر الصوتية العربية (يفضل Chrome / Edge).', 'info');
      return;
    }

    const rec = new RecCtor();
    rec.lang = 'ar-IQ';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;

    rec.onresult = (ev) => {
      const spoken = String(ev.results?.[0]?.[0]?.transcript || '').trim();
      if (!spoken) return;
      const lower = spoken.toLowerCase();
      const matched = VOICE_ROUTES.find((r) => r.keywords.some((kw) => lower.includes(kw)));
      if (matched) {
        onNavigate(matched.section);
        onNotify(`سمعتك: «${spoken}» ← فتح ${matched.label}`, 'success');
      } else {
        onNavigate('command', spoken);
        onNotify(`تم إرسال أمرك الصوتي لمركز الذكاء: «${spoken}»`, 'info');
      }
    };
    rec.onerror = () => {
      setListening(false);
      onNotify('تعذر التقاط الصوت — تأكد من إذن المايكروفون.', 'error');
    };
    rec.onend = () => setListening(false);

    try {
      setListening(true);
      rec.start();
      onNotify('تكلّم الآن بالعربي (مثال: «افتح عرض سعر» أو «افتح التوصيل»)...', 'info');
    } catch {
      setListening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggleVoice}
      className={`rounded-lg border p-2 transition ${
        listening
          ? 'border-rose-500 bg-rose-500/20 text-rose-400 animate-pulse'
          : 'border-[var(--studio-border)] bg-[var(--studio-elevated)] text-[var(--studio-muted)] hover:text-cyan-400'
      }`}
      title="أوامر صوتية بالعربي بالمايك"
    >
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </button>
  );
}

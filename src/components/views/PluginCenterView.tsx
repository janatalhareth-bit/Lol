import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  ExternalLink,
  HardDrive,
  KeyRound,
  Loader2,
  Plug,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AI_PLUGIN_REGISTRY,
  POLLINATIONS_TEXT_MODELS,
  type PluginDefinition,
} from '../../data/studioDefaults';
import type { StudioDatabase } from '../../types/studio';

interface PluginCenterViewProps {
  db: StudioDatabase;
  onUpdateDb: (updater: (prev: StudioDatabase) => StudioDatabase) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface TestState {
  status: 'idle' | 'testing' | 'ok' | 'error';
  message?: string;
}

type AuthTab = 'all' | 'keyless' | 'local' | 'cloud-key' | 'ram8';
type DomainTab = 'all' | PluginDefinition['domain'];

const DOMAIN_TABS: { id: DomainTab; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'llm', label: 'نصوص وذكاء' },
  { id: 'image', label: 'صور' },
  { id: 'video', label: 'فيديو' },
  { id: 'editing', label: 'مونتاج' },
  { id: 'audio', label: 'صوت وTTS' },
  { id: 'stt', label: 'تفريغ SRT' },
  { id: 'upscale', label: 'تحسين وعزل' },
];

export function PluginCenterView({ db, onUpdateDb, onNotify }: PluginCenterViewProps) {
  const [tab, setTab] = useState<AuthTab>('all');
  const [domainTab, setDomainTab] = useState<DomainTab>('all');
  const [query, setQuery] = useState('');
  const [showLocalEndpoints, setShowLocalEndpoints] = useState(false);
  const [showEnvMatrix, setShowEnvMatrix] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, TestState>>({});
  const [serverStatus, setServerStatus] = useState<Record<string, boolean>>({});
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthReport, setHealthReport] = useState<{
    activeCount: number;
    totalChecked: number;
    checkedAt: string;
    results: { id: string; label: string; kind: string; status: string; latencyMs?: number; detail: string }[];
  } | null>(null);
  const [newPlugin, setNewPlugin] = useState({
    name: '',
    authMode: 'local' as 'keyless' | 'local' | 'key',
    endpointUrl: '',
    modelName: '',
    notes: '',
  });

  const runHealthCheck = async () => {
    setHealthLoading(true);
    try {
      const res = await fetch('/api/ai/health-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ollamaBaseUrl: db.settings.ollamaBaseUrl }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setHealthReport(data);
        onNotify(`تم فحص ${data.totalChecked} مسارات — ${data.activeCount} نشط وجاهز ضمن Auto-Fallback!`, 'success');
      } else {
        onNotify('تعذر إتمام الفحص الشامل.', 'error');
      }
    } catch {
      onNotify('فشل الاتصال بخدمة الفحص.', 'error');
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => setServerStatus(d as Record<string, boolean>))
      .catch(() => undefined);
  }, []);

  const testProvider = async (plugin: PluginDefinition) => {
    if (!plugin.testProviderKey) return;

    if (plugin.testProviderKey === 'webspeech') {
      const hasTts = typeof window !== 'undefined' && 'speechSynthesis' in window;
      const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
      const hasStt = typeof window !== 'undefined' && Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
      const ok = plugin.domain === 'stt' ? hasStt : hasTts;
      setTestResults((prev) => ({
        ...prev,
        [plugin.id]: {
          status: ok ? 'ok' : 'error',
          message:
            plugin.domain === 'stt'
              ? ok
                ? 'الإملاء الصوتي العراقي متاح مجاناً وبدون مفتاح.'
                : 'الإملاء الصوتي غير مدعوم بهذا المتصفح (جرّب Chrome أو Edge).'
              : ok
                ? 'Web Speech TTS متاح ويعمل داخل المتصفح مجاناً.'
                : 'غير مدعوم في هذا المتصفح.',
        },
      }));
      return;
    }

    setTestResults((prev) => ({ ...prev, [plugin.id]: { status: 'testing' } }));
    try {
      const res = await fetch('/api/ai/test-provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: plugin.testProviderKey,
          ollamaBaseUrl: db.settings.ollamaBaseUrl,
          ollamaModel: db.settings.ollamaModel,
          lmStudioBaseUrl: db.settings.lmStudioBaseUrl,
          lmStudioModel: db.settings.lmStudioModel,
          janBaseUrl: db.settings.janBaseUrl,
          janModel: db.settings.janModel,
          llamaCppBaseUrl: db.settings.llamaCppBaseUrl,
          koboldBaseUrl: db.settings.koboldBaseUrl,
          localAiBaseUrl: db.settings.localAiBaseUrl || 'http://127.0.0.1:8081',
          vllmBaseUrl: db.settings.vllmBaseUrl || 'http://127.0.0.1:8000',
          tabbyBaseUrl: db.settings.tabbyBaseUrl || 'http://127.0.0.1:5000',
          mlxBaseUrl: db.settings.mlxBaseUrl || 'http://localhost:8085',
          aphroditeBaseUrl: db.settings.aphroditeBaseUrl || 'http://localhost:2242',
          sglangBaseUrl: db.settings.sglangBaseUrl || 'http://localhost:30000',
          exoBaseUrl: db.settings.exoBaseUrl || 'http://localhost:52415',
          ramalamaBaseUrl: db.settings.ramalamaBaseUrl || 'http://localhost:8082',
          gpt4allBaseUrl: db.settings.gpt4allBaseUrl || 'http://localhost:4891',
          comfyUiBaseUrl: db.settings.comfyUiBaseUrl,
          a1111BaseUrl: db.settings.a1111BaseUrl,
          hfModel: db.settings.hfModel,
          openRouterModel: db.settings.openRouterModel,
          pollinationsModel: db.settings.pollinationsModel,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      setTestResults((prev) => ({
        ...prev,
        [plugin.id]: {
          status: res.ok && data.ok ? 'ok' : 'error',
          message: res.ok && data.ok ? data.message || 'متصل ويعمل.' : data.error || 'فشل الاتصال.',
        },
      }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [plugin.id]: { status: 'error', message: err instanceof Error ? err.message : 'تعذر الاختبار.' },
      }));
    }
  };

  const addCustomPlugin = () => {
    if (!newPlugin.name.trim()) return;
    onUpdateDb((prev) => ({
      ...prev,
      customPlugins: [...prev.customPlugins, { id: `cp-${Date.now()}`, category: 'llm', ...newPlugin }],
    }));
    setNewPlugin({ name: '', authMode: 'local', endpointUrl: '', modelName: '', notes: '' });
    onNotify('تمت إضافة المزود المخصص بنجاح.', 'success');
  };

  const counts = useMemo(
    () => ({
      all: AI_PLUGIN_REGISTRY.length,
      keyless: AI_PLUGIN_REGISTRY.filter((p) => p.authMode === 'keyless').length,
      local: AI_PLUGIN_REGISTRY.filter((p) => p.authMode === 'local').length,
      'cloud-key': AI_PLUGIN_REGISTRY.filter((p) => p.authMode === 'cloud-key').length,
      ram8: AI_PLUGIN_REGISTRY.filter((p) => p.ramFit8gb === 'excellent').length,
    }),
    []
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AI_PLUGIN_REGISTRY.filter((p) => {
      if (tab === 'ram8' && p.ramFit8gb !== 'excellent') return false;
      if (tab !== 'all' && tab !== 'ram8' && p.authMode !== tab) return false;
      if (domainTab !== 'all' && p.domain !== domainTab) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.requirementsAr.toLowerCase().includes(q) ||
        p.freeTierNoteAr.toLowerCase().includes(q) ||
        (p.envVarHint || '').toLowerCase().includes(q)
      );
    });
  }, [tab, domainTab, query]);

  const envRows = [
    { key: 'geminiConfigured', label: 'Gemini', env: 'GEMINI_API_KEY' },
    { key: 'groqConfigured', label: 'Groq', env: 'GROQ_API_KEY' },
    { key: 'openrouterConfigured', label: 'OpenRouter', env: 'OPENROUTER_API_KEY' },
    { key: 'huggingfaceConfigured', label: 'Hugging Face', env: 'HF_TOKEN' },
    { key: 'deepseekConfigured', label: 'DeepSeek', env: 'DEEPSEEK_API_KEY' },
    { key: 'mistralConfigured', label: 'Mistral', env: 'MISTRAL_API_KEY' },
    { key: 'togetherConfigured', label: 'Together', env: 'TOGETHER_API_KEY' },
    { key: 'cerebrasConfigured', label: 'Cerebras', env: 'CEREBRAS_API_KEY' },
    { key: 'sambanovaConfigured', label: 'SambaNova', env: 'SAMBANOVA_API_KEY' },
    { key: 'fireworksConfigured', label: 'Fireworks AI', env: 'FIREWORKS_API_KEY' },
    { key: 'siliconflowConfigured', label: 'SiliconFlow', env: 'SILICONFLOW_API_KEY' },
    { key: 'nvidiaConfigured', label: 'NVIDIA NIM', env: 'NVIDIA_API_KEY' },
    { key: 'xaiConfigured', label: 'xAI Grok', env: 'XAI_API_KEY' },
    { key: 'cohereConfigured', label: 'Cohere', env: 'COHERE_API_KEY' },
    { key: 'perplexityConfigured', label: 'Perplexity', env: 'PERPLEXITY_API_KEY' },
    { key: 'ai21Configured', label: 'AI21 Jamba', env: 'AI21_API_KEY' },
    { key: 'novitaConfigured', label: 'Novita AI', env: 'NOVITA_API_KEY' },
    { key: 'deepinfraConfigured', label: 'DeepInfra', env: 'DEEPINFRA_API_KEY' },
    { key: 'hyperbolicConfigured', label: 'Hyperbolic', env: 'HYPERBOLIC_API_KEY' },
    { key: 'nebiusConfigured', label: 'Nebius AI', env: 'NEBIUS_API_KEY' },
    { key: 'chutesConfigured', label: 'Chutes AI', env: 'CHUTES_API_KEY' },
    { key: 'glhfConfigured', label: 'GLHF.chat', env: 'GLHF_API_KEY' },
    { key: 'featherlessConfigured', label: 'Featherless', env: 'FEATHERLESS_API_KEY' },
    { key: 'klusterConfigured', label: 'Kluster AI', env: 'KLUSTER_API_KEY' },
    { key: 'cloudflareConfigured', label: 'Cloudflare', env: 'CF_API_TOKEN + CF_ACCOUNT_ID' },
  ];

  const activeCloudCount = envRows.filter((r) => Boolean(serverStatus[r.key])).length;

  const localEndpointFields = [
    { label: 'Ollama', value: db.settings.ollamaBaseUrl, set: (v: string) => ({ ollamaBaseUrl: v }) },
    { label: 'LM Studio', value: db.settings.lmStudioBaseUrl, set: (v: string) => ({ lmStudioBaseUrl: v }) },
    { label: 'Jan.ai', value: db.settings.janBaseUrl, set: (v: string) => ({ janBaseUrl: v }) },
    { label: 'llama.cpp', value: db.settings.llamaCppBaseUrl, set: (v: string) => ({ llamaCppBaseUrl: v }) },
    { label: 'KoboldCpp', value: db.settings.koboldBaseUrl, set: (v: string) => ({ koboldBaseUrl: v }) },
    { label: 'LocalAI', value: db.settings.localAiBaseUrl || 'http://localhost:8081', set: (v: string) => ({ localAiBaseUrl: v }) },
    { label: 'vLLM', value: db.settings.vllmBaseUrl || 'http://localhost:8000', set: (v: string) => ({ vllmBaseUrl: v }) },
    { label: 'TabbyAPI', value: db.settings.tabbyBaseUrl || 'http://localhost:5000', set: (v: string) => ({ tabbyBaseUrl: v }) },
    { label: 'MLX Server', value: db.settings.mlxBaseUrl || 'http://localhost:8085', set: (v: string) => ({ mlxBaseUrl: v }) },
    { label: 'Aphrodite', value: db.settings.aphroditeBaseUrl || 'http://localhost:2242', set: (v: string) => ({ aphroditeBaseUrl: v }) },
    { label: 'SGLang', value: db.settings.sglangBaseUrl || 'http://localhost:30000', set: (v: string) => ({ sglangBaseUrl: v }) },
    { label: 'Exo Cluster', value: db.settings.exoBaseUrl || 'http://localhost:52415', set: (v: string) => ({ exoBaseUrl: v }) },
    { label: 'RamaLama', value: db.settings.ramalamaBaseUrl || 'http://localhost:8082', set: (v: string) => ({ ramalamaBaseUrl: v }) },
    { label: 'GPT4All', value: db.settings.gpt4allBaseUrl || 'http://localhost:4891', set: (v: string) => ({ gpt4allBaseUrl: v }) },
    { label: 'ComfyUI', value: db.settings.comfyUiBaseUrl, set: (v: string) => ({ comfyUiBaseUrl: v }) },
    { label: 'A1111 / Fooocus', value: db.settings.a1111BaseUrl, set: (v: string) => ({ a1111BaseUrl: v }) },
  ];

  return (
    <div className="space-y-5 animate-view">
      {/* Header & Summary Strip */}
      <div className="studio-panel space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--studio-border)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--studio-elevated)] border border-[var(--studio-border)] text-[var(--laser-2)]">
              <Plug className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--studio-text)]">مركز المزودات والمحركات</h2>
              <p className="text-xs text-[var(--studio-muted)] tabular-nums">
                {counts.all} مزود ومحرك · {counts.keyless} بدون مفتاح · {counts.local} محلي أوفلاين · {counts['cloud-key']} سحابي ({activeCloudCount} نشط) · جهاز {db.settings.ramProfileGb}GB RAM
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onUpdateDb((p) => ({ ...p, settings: { ...p.settings, preferredProvider: 'auto-free' } }));
                onNotify('تم تفعيل وضع Auto-Fallback الذكي — يتحول تلقائياً بين المزودات بدون توقف!', 'success');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                db.settings.preferredProvider === 'auto-free'
                  ? 'btn-laser'
                  : 'border border-cyan-500/40 bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{db.settings.preferredProvider === 'auto-free' ? 'وضع Auto مفعّل ✓' : 'تفعيل Auto-Fallback'}</span>
            </button>
            <button
              type="button"
              onClick={() => void runHealthCheck()}
              disabled={healthLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-500 hover:bg-emerald-500/20 transition whitespace-nowrap disabled:opacity-50"
            >
              {healthLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              <span>{healthLoading ? 'جارٍ الفحص...' : 'فحص شامل للمزودين'}</span>
            </button>
            <select
              value={db.settings.pollinationsModel}
              onChange={(e) =>
                onUpdateDb((p) => ({ ...p, settings: { ...p.settings, pollinationsModel: e.target.value } }))
              }
              className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)]"
              title="نموذج Pollinations الافتراضي بدون مفتاح"
            >
              {POLLINATIONS_TEXT_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowLocalEndpoints((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-[var(--laser-2)] transition whitespace-nowrap"
            >
              <HardDrive className="h-3.5 w-3.5" />
              <span>روابط المحلي ({localEndpointFields.length})</span>
              {showLocalEndpoints ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowEnvMatrix((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-[var(--laser-2)] transition whitespace-nowrap"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>مفاتيح الخادم ({activeCloudCount}/{envRows.length})</span>
              {showEnvMatrix ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                const snippet = [
                  'GEMINI_API_KEY=',
                  'GROQ_API_KEY=',
                  'OPENROUTER_API_KEY=',
                  'DEEPSEEK_API_KEY=',
                  'HF_TOKEN=',
                  'TELEGRAM_BOT_TOKEN=',
                  'TELEGRAM_CHAT_ID=',
                  'OLLAMA_BASE_URL=http://localhost:11434',
                ].join('\n');
                void navigator.clipboard.writeText(snippet);
                onNotify('تم نسخ قالب مفاتيح .env — الصقه بملف .env على جهازك.', 'success');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs font-semibold text-[var(--studio-text)] hover:border-emerald-500/60 transition whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-emerald-400" />
              <span>نسخ قالب .env</span>
            </button>
          </div>
        </div>

        {/* One-Click Production Pipeline Selector */}
        <div className="grid gap-2 sm:grid-cols-4 text-xs">
          {(
            [
              { id: 'auto-free', title: 'Auto-Fallback الذكي', desc: 'Gemini ← سحابي ← Ollama ← مجاني', color: 'border-cyan-500/40' },
              { id: 'pollinations', title: 'مجاني بدون مفتاح', desc: 'Pollinations فوري دائماً', color: 'border-emerald-500/40' },
              { id: 'ollama', title: 'محلي أوفلاين (Ollama)', desc: 'خصوصية كاملة بدون إنترنت', color: 'border-amber-500/40' },
              { id: 'gemini', title: 'Gemini الاحترافي', desc: 'أقوى فهم للهجة العراقية', color: 'border-blue-500/40' },
            ] as const
          ).map((mode) => {
            const active = db.settings.preferredProvider === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  onUpdateDb((p) => ({ ...p, settings: { ...p.settings, preferredProvider: mode.id } }));
                  onNotify(`تم ضبط مسار الإنتاج الافتراضي على: ${mode.title}`, 'success');
                }}
                className={`studio-press rounded-xl border p-2.5 text-start transition ${
                  active
                    ? `${mode.color} bg-[var(--studio-elevated)] ring-1 ring-[var(--laser-2)]`
                    : 'border-[var(--studio-border)] bg-[var(--studio-bg)]/60 hover:border-[var(--studio-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--studio-text)] truncate">{mode.title}</span>
                  {active && <span className="text-[10px] font-bold text-emerald-400 shrink-0">نشط</span>}
                </div>
                <div className="mt-0.5 text-[10.5px] text-[var(--studio-muted)] truncate">{mode.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Live Health Check Diagnostic Panel */}
        {healthReport && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-3.5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-400">
                تقرير الفحص الشامل: {healthReport.activeCount} مسار نشط من أصل {healthReport.totalChecked} (سلسلة Auto-Fallback جاهزة)
              </span>
              <button type="button" onClick={() => setHealthReport(null)} className="text-[11px] text-[var(--studio-muted)] hover:text-[var(--studio-text)]">
                إغلاق
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {healthReport.results.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)]/80 px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--studio-text)] truncate">{r.label}</div>
                    <div className="text-[10.5px] text-[var(--studio-muted)] truncate">{r.detail}</div>
                  </div>
                  <span
                    className={`shrink-0 font-mono-tech text-[10.5px] font-bold ${
                      r.status === 'ok' ? 'text-emerald-400' : r.status === 'offline' ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    {r.status === 'ok' ? (r.latencyMs ? `${r.latencyMs}ms` : 'OK') : r.status === 'offline' ? 'OFFLINE' : 'ENV'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Auth Mode Tabs + Live Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 rounded-xl bg-[var(--studio-bg)]/70 p-1 border border-[var(--studio-border)]">
            {[
              { id: 'all' as AuthTab, label: `الكل (${counts.all})`, icon: Plug },
              { id: 'keyless' as AuthTab, label: `بدون مفتاح (${counts.keyless})`, icon: Unlock },
              { id: 'local' as AuthTab, label: `محلي (${counts.local})`, icon: HardDrive },
              { id: 'cloud-key' as AuthTab, label: `مع مفتاح (${counts['cloud-key']})`, icon: KeyRound },
              { id: 'ram8' as AuthTab, label: `مناسب 8GB (${counts.ram8})`, icon: Cpu },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                    active
                      ? 'bg-[var(--laser-1)] text-white shadow-sm'
                      : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-3.5 w-3.5 text-[var(--studio-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن مزود أو نموذج..."
              className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] py-2 pr-9 pl-3 text-xs text-[var(--studio-text)] focus:border-[var(--laser-2)] focus:outline-none"
            />
          </div>
        </div>

        {/* Domain Filter Ribbon */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {DOMAIN_TABS.map((d) => {
            const active = domainTab === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDomainTab(d.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-[var(--studio-elevated)] text-[var(--laser-2)] border border-[var(--studio-border-strong)]'
                    : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)] border border-transparent'
                }`}
              >
                {d.label}
              </button>
            );
          })}
          <span className="ms-auto text-[11px] text-[var(--studio-muted)] tabular-nums">
            المعروض: {list.length}
          </span>
        </div>

        {/* Collapsible Env Matrix (Read-only server status — zero key inputs) */}
        {showEnvMatrix && (
          <div className="border-t border-[var(--studio-border)] pt-4 space-y-2">
            <p className="text-[11px] text-[var(--studio-muted)]">
              حالة متغيرات البيئة على الخادم فقط (تُضاف في <span className="font-mono-tech">.env</span> أو Settings &gt; Secrets — لا تُطلب داخل الواجهة أبداً).
            </p>
            <div className="grid gap-2 grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 text-xs">
              {envRows.map((row) => {
                const active = Boolean(serverStatus[row.key]);
                return (
                  <div
                    key={row.key}
                    className={`rounded-lg border px-3 py-2 ${
                      active
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-[var(--studio-border)] bg-[var(--studio-bg)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--studio-text)]">{row.label}</span>
                      <span className={`text-[10px] font-semibold ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--studio-muted)]'}`}>
                        {active ? 'نشط' : 'غير مضبوط'}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate font-mono-tech text-[9.5px] text-[var(--studio-muted)]" dir="ltr">
                      {row.env}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Collapsible Local Endpoints */}
        {showLocalEndpoints && (
          <div className="border-t border-[var(--studio-border)] pt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {localEndpointFields.map((e) => (
              <label key={e.label} className="space-y-1 text-[var(--studio-muted)]">
                <span className="font-semibold text-[var(--studio-text)]">{e.label}</span>
                <input
                  value={e.value}
                  onChange={(ev) => onUpdateDb((p) => ({ ...p, settings: { ...p.settings, ...e.set(ev.target.value) } }))}
                  className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 font-mono-tech text-[11px] text-[var(--studio-text)]"
                  dir="ltr"
                />
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Registry Cards */}
      {list.length === 0 ? (
        <div className="studio-panel rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[var(--studio-text)]">لا توجد نتائج مطابقة للبحث</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setTab('all');
              setDomainTab('all');
            }}
            className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-4 py-2 text-xs font-semibold text-[var(--studio-text)]"
          >
            إعادة ضبط الفلاتر
          </button>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((plugin) => {
            const ts = testResults[plugin.id];
            const authText =
              plugin.authMode === 'keyless'
                ? 'بدون مفتاح'
                : plugin.authMode === 'local'
                  ? 'محلي أوفلاين'
                  : 'مفتاح خادم';
            const fitText =
              plugin.ramFit8gb === 'excellent'
                ? 'مناسب 8GB'
                : plugin.ramFit8gb === 'limited'
                  ? 'متوسط 8GB'
                  : 'GPU قوي';

            return (
              <div key={plugin.id} className="studio-panel flex flex-col justify-between gap-3 rounded-2xl p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--studio-muted)]">
                    <span className="font-semibold text-[var(--studio-text)]">{authText}</span>
                    <span aria-hidden="true">·</span>
                    <span>{fitText}</span>
                    <span className="ms-auto font-mono-tech text-[10px] uppercase">{plugin.domain}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--studio-text)] leading-snug">{plugin.name}</h3>
                  <p className="text-xs leading-relaxed text-[var(--studio-muted)]">{plugin.requirementsAr}</p>
                  <p className="text-[11px] text-[var(--laser-1)] dark:text-[var(--laser-2)]">{plugin.freeTierNoteAr}</p>

                  {plugin.envVarHint && (
                    <div className="font-mono-tech text-[10px] text-[var(--studio-muted)]" dir="ltr">
                      ENV: {plugin.envVarHint}
                    </div>
                  )}

                  {plugin.installCmd && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 font-mono-tech text-[10px] text-emerald-700 dark:text-emerald-300" dir="ltr">
                      <span className="truncate">{plugin.installCmd}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(plugin.installCmd || '');
                          onNotify('تم نسخ أمر التثبيت.', 'success');
                        }}
                        className="text-[var(--laser-1)] dark:text-[var(--laser-2)] shrink-0"
                        title="نسخ الأمر"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {ts && ts.status !== 'idle' && (
                    <div
                      className={`flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] ${
                        ts.status === 'ok'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : ts.status === 'error'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      {ts.status === 'ok' && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                      {ts.status === 'error' && <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                      {ts.status === 'testing' && <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />}
                      <span>{ts.message || 'جارٍ الاختبار الفعلي...'}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--studio-border)] pt-2.5">
                  {plugin.testProviderKey ? (
                    <button
                      type="button"
                      onClick={() => void testProvider(plugin)}
                      disabled={ts?.status === 'testing'}
                      className="rounded-lg bg-[var(--laser-1)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      اختبار الاتصال
                    </button>
                  ) : (
                    <span className="text-[11px] text-[var(--studio-muted)]">أداة محلية / يدوية</span>
                  )}
                  <a href={plugin.officialUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs font-medium text-[var(--laser-1)] dark:text-[var(--laser-2)] hover:underline">
                    <span>الموقع</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Custom Provider */}
      <div className="studio-panel space-y-3 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-[var(--studio-text)]">إضافة مزود أو خادم محلي مخصص</h3>
        <div className="grid gap-2.5 md:grid-cols-6 text-xs">
          <input value={newPlugin.name} onChange={(e) => setNewPlugin((p) => ({ ...p, name: e.target.value }))} placeholder="اسم المزود" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-[var(--studio-text)]" />
          <select value={newPlugin.authMode} onChange={(e) => setNewPlugin((p) => ({ ...p, authMode: e.target.value as 'keyless' | 'local' | 'key' }))} className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-2 text-[var(--studio-text)]">
            <option value="keyless">بدون مفتاح</option>
            <option value="local">محلي</option>
            <option value="key">مع مفتاح</option>
          </select>
          <input value={newPlugin.endpointUrl} onChange={(e) => setNewPlugin((p) => ({ ...p, endpointUrl: e.target.value }))} placeholder="Endpoint URL" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 font-mono-tech text-[var(--studio-text)]" dir="ltr" />
          <input value={newPlugin.modelName} onChange={(e) => setNewPlugin((p) => ({ ...p, modelName: e.target.value }))} placeholder="النموذج" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 font-mono-tech text-[var(--studio-text)]" dir="ltr" />
          <input value={newPlugin.notes} onChange={(e) => setNewPlugin((p) => ({ ...p, notes: e.target.value }))} placeholder="ملاحظات" className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-2 text-[var(--studio-text)]" />
          <button type="button" onClick={addCustomPlugin} className="flex items-center justify-center gap-1 rounded-lg bg-emerald-600 py-2 font-bold text-white hover:bg-emerald-500">
            <Plus className="h-4 w-4" />
            <span>إضافة</span>
          </button>
        </div>
        {db.customPlugins.length > 0 && (
          <div className="space-y-2 pt-2">
            {db.customPlugins.map((cp) => (
              <div key={cp.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-elevated)] px-3 py-2 text-xs">
                <div>
                  <strong className="text-[var(--studio-text)]">{cp.name}</strong> · <span className="text-[var(--studio-muted)]">{cp.authMode}</span> · <span className="font-mono-tech text-[var(--laser-1)] dark:text-[var(--laser-2)]">{cp.modelName}</span> · <span className="font-mono-tech text-[var(--studio-muted)]" dir="ltr">{cp.endpointUrl}</span>
                </div>
                <button type="button" onClick={() => onUpdateDb((prev) => ({ ...prev, customPlugins: prev.customPlugins.filter((x) => x.id !== cp.id) }))} className="text-rose-500 hover:text-rose-400">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Windows Quick Setup Helper */}
      <div className="studio-panel rounded-2xl p-4 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--studio-text)] flex items-center gap-1.5">
            <HardDrive className="h-4 w-4 text-cyan-400" />
            أوامر تجهيز ويندوز السريعة (Ollama أوفلاين + FFmpeg MP4)
          </span>
          <span className="text-[10.5px] text-[var(--studio-muted)]">راجع ملف README.md للشرح الكامل</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { label: 'تثبيت FFmpeg للتصدير MP4', cmd: 'winget install Gyan.FFmpeg' },
            { label: 'تحميل نموذج Ollama (8GB RAM)', cmd: 'ollama pull qwen2.5:3b' },
            { label: 'تشغيل الاستوديو على ويندوز', cmd: 'windows\\START_JANNAH_STUDIO.bat' },
          ].map((item) => (
            <button
              key={item.cmd}
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(item.cmd);
                onNotify(`تم نسخ الأمر: ${item.cmd}`, 'success');
              }}
              className="studio-press flex items-center justify-between gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)]/70 px-3 py-2 text-start hover:border-cyan-400 transition"
            >
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold text-[var(--studio-text)] truncate">{item.label}</div>
                <div className="font-mono-tech text-[10px] text-cyan-500 dark:text-cyan-300 truncate" dir="ltr">{item.cmd}</div>
              </div>
              <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--studio-muted)]" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

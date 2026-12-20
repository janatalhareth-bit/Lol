import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  resetKey?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع أثناء عرض هذا القسم.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Studio view error boundary caught:', error, info);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="studio-panel rounded-2xl p-8 text-center space-y-4 animate-view">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/30">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[var(--studio-text)]">صار خطأ بهذا القسم</h3>
            <p className="text-xs text-[var(--studio-muted)] max-w-md mx-auto leading-relaxed">
              باقي أقسام الاستوديو تشتغل بشكل طبيعي وبياناتك محفوظة. جرّب إعادة التحميل.
            </p>
            {this.state.message && (
              <div className="mt-2 font-mono-tech text-[10.5px] text-rose-400/90 max-w-lg mx-auto truncate" dir="ltr">
                {this.state.message}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset?.();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--laser-1)] px-5 py-2.5 text-xs font-bold text-white hover:opacity-90 transition"
          >
            <RotateCcw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

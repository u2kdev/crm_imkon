'use client';

import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="min-h-[50vh] flex items-center justify-center p-8">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 rounded-2xl bg-[var(--error-soft)] flex items-center justify-center mx-auto mb-4 border border-[var(--error)]/40">
              <AlertTriangle className="w-8 h-8 text-[var(--econ-negative)]" />
            </div>
            <h2
              className="text-lg font-semibold mb-2"
              style={{ color: 'var(--text-primary)' }}
            >
              Xatolik yuz berdi
            </h2>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              Kutilmagan xatolik yuz berdi. Sahifani qayta yuklashga harakat
              qiling.
            </p>
            <div className="flex items-center gap-3 justify-center">
              <button
                onClick={this.handleRetry}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition bg-[var(--accent)] text-white hover:opacity-90"
              >
                <RefreshCw className="w-4 h-4" />
                Qayta urinish
              </button>
              <a
                href="/"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition"
                style={{
                  background: 'var(--bg-muted)',
                  border: '1px solid var(--border-primary)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Home className="w-4 h-4" />
                Bosh sahifa
              </a>
            </div>
            {this.state.error && (
              <details className="mt-6 text-left">
                <summary
                  className="text-xs cursor-pointer"
                  style={{ color: 'var(--text-dim)' }}
                >
                  Texnik ma&apos;lumot
                </summary>
                <pre
                  className="mt-2 p-3 rounded-lg text-xs overflow-auto max-h-32"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {this.state.error.message}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

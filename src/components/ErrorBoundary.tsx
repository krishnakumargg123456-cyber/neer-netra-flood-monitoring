import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onResetHome?: () => void;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected interface error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('NeerNetra ErrorBoundary caught:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onResetHome) {
      this.props.onResetHome();
    } else {
      window.location.href = '/';
    }
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF7] dark:bg-[#101915] text-[#242824] dark:text-[#EEF2EE] p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-2xl shadow-lg p-7 space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] dark:bg-[#2E1717] border border-[#FECACA] dark:border-[#632929] mx-auto flex items-center justify-center text-[#DC2626] dark:text-[#FCA5A5]">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Something went wrong
            </h1>
            <p className="text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed">
              NeerNetra hit an unexpected error while rendering this view. Your local prototype data is safe in browser storage.
            </p>
          </div>

          {this.state.errorMessage && (
            <div className="text-[11px] font-mono bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-lg px-3 py-2 text-left text-[#525B54] dark:text-[#C5D1C7] break-words">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleGoHome}
              className="px-4 py-2 rounded-lg border border-[#E7E8E1] dark:border-[#2A3E34] bg-[#FAFAF7] dark:bg-[#101915] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Go Home
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-lg bg-[#183D32] hover:bg-[#112D24] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload App
            </button>
          </div>

          <p className="text-[10.5px] text-[#667068] dark:text-[#8EA292]">
            In a real emergency in India, always dial <strong>112</strong> or <strong>1077</strong>.
          </p>
        </div>
      </div>
    );
  }
}

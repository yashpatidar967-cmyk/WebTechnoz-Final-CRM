import React from 'react';
import { AlertTriangle, ChevronDown, RefreshCw } from 'lucide-react';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  variant: 'root' | 'module';
  moduleName?: string;
  moduleKey?: string;
  onRetry?: () => void;
  onReturnToDashboard?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorReferenceId: string;
  showDetails: boolean;
  resetCount: number;
}

function buildReferenceId(variant: 'root' | 'module', moduleKey?: string): string {
  if (variant === 'root') {
    return 'APP_ROOT_500';
  }
  const normalized = (moduleKey || 'MOD')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'MOD';
  return `MOD_${normalized}_502`;
}

/**
 * Class-based React Error Boundary supporting two recovery tiers:
 * - `root`: Full-page recovery screen with a Reload Application action.
 * - `module`: Inline workspace recovery card keeping Header & Sidebar interactive.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorReferenceId: buildReferenceId(props.variant, props.moduleKey),
      showDetails: false,
      resetCount: 0,
    };
  }

  static getDerivedStateFromError(_error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    const scope =
      this.props.variant === 'root'
        ? 'Root Application'
        : `Module (${this.props.moduleName || this.props.moduleKey || 'Workspace'})`;
    console.error(`[ErrorBoundary:${scope}] Unhandled render error:`, error, errorInfo?.componentStack);
    this.setState({
      errorReferenceId: buildReferenceId(this.props.variant, this.props.moduleKey),
    });
  }

  private handleRetryModule = (): void => {
    this.setState((prev) => ({
      hasError: false,
      showDetails: false,
      resetCount: prev.resetCount + 1,
    }));
    this.props.onRetry?.();
  };

  private handleReturnToDashboard = (): void => {
    this.setState((prev) => ({
      hasError: false,
      showDetails: false,
      resetCount: prev.resetCount + 1,
    }));
    this.props.onReturnToDashboard?.();
  };

  private handleReloadApplication = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private handleToggleDetails = (): void => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return <React.Fragment key={this.state.resetCount}>{this.props.children}</React.Fragment>;
    }

    const { variant, moduleName } = this.props;
    const { showDetails, errorReferenceId } = this.state;

    if (variant === 'root') {
      return (
        <div
          role="alert"
          className="min-h-screen w-full bg-[#F8F9FF] dark:bg-[#0B1120] text-[#0B1C30] dark:text-[#F8FAFC] flex items-center justify-center p-6 sm:p-8"
        >
          <section className="bg-white dark:bg-[#1E293B] border border-[#C3C6D7] dark:border-[#334155] rounded-xl p-8 max-w-lg w-full text-center shadow-xs">
            <div className="w-12 h-12 rounded-lg bg-[#FFDAD6] dark:bg-red-500/20 text-[#BA1A1A] dark:text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[#0B1C30] dark:text-white mb-2">
              WebTechnoz CRM encountered an unexpected error
            </h1>
            <p className="text-sm leading-relaxed text-[#434655] dark:text-[#94A3B8] mb-6">
              A fatal error prevented the application from loading cleanly. Reload the application to restore your session.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
              <button
                type="button"
                onClick={this.handleReloadApplication}
                className="bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white text-sm font-medium px-5 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2 transition-all duration-200 inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Reload Application</span>
              </button>
            </div>
            <div className="pt-3 border-t border-[#C3C6D7]/50 dark:border-[#334155]">
              <button
                type="button"
                aria-expanded={showDetails}
                onClick={this.handleToggleDetails}
                className="text-xs font-medium text-[#434655] dark:text-[#94A3B8] hover:text-[#0B1C30] dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>View technical details</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${showDetails ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {showDetails && (
                <div className="mt-3 p-3 rounded-lg bg-[#EFF4FF] dark:bg-[#0F172A] text-left text-xs text-[#434655] dark:text-[#94A3B8]">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span>
                      Reference ID:{' '}
                      <strong className="text-[#0B1C30] dark:text-slate-100 font-medium">{errorReferenceId}</strong>
                    </span>
                    <span>
                      Status:{' '}
                      <strong className="text-[#0B1C30] dark:text-slate-100 font-medium">Application Unavailable</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      );
    }

    const displayLabel = moduleName || 'This module';

    return (
      <div
        role="alert"
        className="w-full min-h-[calc(100vh-10rem)] flex items-center justify-center p-4 sm:p-8"
      >
        <section className="bg-white dark:bg-[#1E293B] border border-[#C3C6D7] dark:border-[#334155] rounded-xl p-8 max-w-lg w-full text-center shadow-xs">
          <div className="w-12 h-12 rounded-lg bg-[#FFDAD6] dark:bg-red-500/20 text-[#BA1A1A] dark:text-red-400 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0B1C30] dark:text-white mb-2">
            {displayLabel} encountered an unexpected error
          </h1>
          <p className="text-sm leading-relaxed text-[#434655] dark:text-[#94A3B8] mb-6">
            This module could not be displayed, but the rest of WebTechnoz CRM is still available. You can retry loading
            this view or switch to another module from the sidebar.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
            <button
              type="button"
              onClick={this.handleRetryModule}
              className="bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white text-sm font-medium px-5 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2 transition-all duration-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry Module</span>
            </button>
            <button
              type="button"
              onClick={this.handleReturnToDashboard}
              className="bg-white dark:bg-[#1E293B] border border-[#C3C6D7] dark:border-[#334155] text-[#0B1C30] dark:text-slate-100 text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-[#EFF4FF] dark:hover:bg-[#253247] focus:outline-none focus:ring-2 focus:ring-[#C3C6D7] focus:ring-offset-2 transition-all duration-200 cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
          <div className="pt-3 border-t border-[#C3C6D7]/50 dark:border-[#334155]">
            <button
              type="button"
              aria-expanded={showDetails}
              onClick={this.handleToggleDetails}
              className="text-xs font-medium text-[#434655] dark:text-[#94A3B8] hover:text-[#0B1C30] dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>View technical details</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${showDetails ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {showDetails && (
              <div className="mt-3 p-3 rounded-lg bg-[#EFF4FF] dark:bg-[#0F172A] text-left text-xs text-[#434655] dark:text-[#94A3B8]">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <span>
                    Reference ID:{' '}
                    <strong className="text-[#0B1C30] dark:text-slate-100 font-medium">{errorReferenceId}</strong>
                  </span>
                  <span>
                    Status:{' '}
                    <strong className="text-[#0B1C30] dark:text-slate-100 font-medium">Module Unavailable</strong>
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }
}

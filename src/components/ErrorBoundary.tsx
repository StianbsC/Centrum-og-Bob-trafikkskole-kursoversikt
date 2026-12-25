import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Keep silent in UI; recovery options are shown below
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('kursoversikt_manual_courses');
      window.localStorage.removeItem('kursoversikt_logo_bob');
      window.localStorage.removeItem('kursoversikt_logo_centrum');
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#f1f5f9] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl p-6 text-center flex flex-col items-center gap-4">
          <h1 className="text-xl font-extrabold tracking-tight">
            Kunne ikke vise kursoversikten
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            En uventet feil oppsto under visningen. Last inn siden på nytt, eller tilbakestill lagrede kursdata hvis problemet vedvarer.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl bg-[#F5B400] text-[#18181B] font-bold text-sm hover:brightness-95 transition"
            >
              Last inn på nytt
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Tilbakestill lagrede data
            </button>
          </div>
        </div>
      </div>
    );
  }
}

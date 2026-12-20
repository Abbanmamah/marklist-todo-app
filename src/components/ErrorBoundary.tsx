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

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unhandled application error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9] px-6 py-12">
          <div className="w-full max-w-md rounded-xl border border-[#E4E7EC] bg-white p-8 text-center">
            <h1 className="text-xl font-semibold text-[#14181F]">Something went wrong</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6472]">
              An unexpected error interrupted the page. Reload to get back to your lists.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#2255D6] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] whitespace-nowrap"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

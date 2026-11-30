import React from 'react';
import { AlertTriangle, LogOut, ShieldCheck } from 'lucide-react';

interface AuthGateProps {
  mode: 'signin' | 'unauthorized' | 'loading';
  userEmail?: string | null;
  errorMessage?: string | null;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  mode,
  userEmail,
  errorMessage,
  isSigningIn,
  onSignIn,
  onSignOut,
}) => {
  return (
    <div className="min-h-screen bg-[#FAF8F8] dark:bg-transparent text-[#171512] dark:text-zinc-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-700 rounded-2xl dark:rounded-xs overflow-hidden shadow-xl">
        {/* Broadsheet Crimson Masthead (Light) / Machined Black Plate (Dark) */}
        <div className="bg-[#991B1B] dark:bg-[#090909] text-white px-6 py-6 border-b-4 border-[#B91C1C] dark:border-b-2 dark:border-white">
          <div className="text-[11px] uppercase tracking-[0.18em] text-red-100 dark:text-zinc-400 font-semibold dark:font-mono-tabular">
            Central Indiana B2B Operations
          </div>
          <h1 className="font-editorial text-2xl font-black tracking-tight mt-1 leading-tight">
            Heritage Commercial Partners
          </h1>
          <p className="text-xs text-red-100/90 dark:text-zinc-400 mt-1.5 leading-relaxed">
            Field &amp; Call Companion for verified call transcription, territory exclusivity, same-thread follow-ups, and team training.
          </p>
        </div>

        <div className="p-6 space-y-5">
          {mode === 'loading' && (
            <div className="py-8 text-center space-y-2">
              <div className="w-6 h-6 border-2 border-[#B91C1C] dark:border-white border-t-transparent dark:border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular">
                Checking team session...
              </p>
            </div>
          )}

          {mode === 'signin' && (
            <>
              <div className="space-y-1.5">
                <h2 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white">
                  Team Member Sign-In
                </h2>
                <p className="text-xs text-neutral-600 dark:text-zinc-400 leading-relaxed">
                  Sign in with your assigned Google account to sync your 88-account pipeline, transcribed calls, territory slots, and training certification across phone and computer.
                </p>
              </div>

              {errorMessage && (
                <div className="rounded-lg dark:rounded-xs border border-red-300 dark:border-zinc-600 bg-red-50 dark:bg-[#141414] px-3.5 py-2.5 text-xs text-red-800 dark:text-zinc-200">
                  {errorMessage}
                </div>
              )}

              {/* Official Google Sign-In Button Styling */}
              <button
                type="button"
                disabled={isSigningIn}
                onClick={onSignIn}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-lg dark:rounded-xs bg-white hover:bg-neutral-50 dark:hover:bg-zinc-200 text-[#1F1F1F] border border-[#747775] dark:border-white shadow-xs font-sans text-sm font-semibold inline-flex items-center justify-center gap-3 cursor-pointer transition-colors disabled:opacity-60"
              >
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-5 h-5 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
                <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>

              <div className="pt-3 border-t border-neutral-200 dark:border-zinc-800 flex items-start gap-2 text-[11px] text-neutral-500 dark:text-zinc-400">
                <ShieldCheck className="w-4 h-4 text-[#B91C1C] dark:text-white shrink-0 mt-0.5" />
                <span>
                  Restricted to authorized Heritage Commercial Partners team seats. Admins can assign or add new team seats inside the Team tab.
                </span>
              </div>
            </>
          )}

          {mode === 'unauthorized' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 dark:text-white shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                    Seat Assignment Required
                  </h2>
                  <p className="text-xs text-neutral-600 dark:text-zinc-400 leading-relaxed">
                    You signed in as{' '}
                    <strong className="text-neutral-900 dark:text-white">
                      {userEmail}
                    </strong>
                    , which is not yet assigned to an active team seat.
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-zinc-400 leading-relaxed">
                    Ask your Heritage Commercial Partners admin to assign your Google email to one of the team seats in the <strong>Team &amp; Access</strong> tab, then sign in again.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out &amp; Switch Account
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F8] dark:bg-[#070707] text-[#171512] dark:text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#0E0E0E] border border-red-200 dark:border-zinc-700 rounded-xl dark:rounded-xs p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#B91C1C] dark:text-white">
              <AlertTriangle className="w-5 h-5" />
              <h2 className="font-editorial text-lg font-bold">Workspace Notice</h2>
            </div>
            <p className="text-xs text-neutral-600 dark:text-zinc-300 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold cursor-pointer"
            >
              Reload Companion
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

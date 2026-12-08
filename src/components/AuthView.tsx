import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, UserCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, setAuthToken } from '../api';
import type { AuthMode, User } from '../types';

interface AuthViewProps {
  mode: AuthMode;
  onChangeMode: (mode: AuthMode) => void;
  onAuthenticated: (user: User) => void;
}

export function AuthView({ mode, onChangeMode, onAuthenticated }: AuthViewProps) {
  // Always start empty — no pre-filled credentials
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [updatedUser, setUpdatedUser] = useState<User | null>(null);
  const [updatedToken, setUpdatedToken] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: AuthMode) {
    setError(null);
    setPassword('');
    setConfirmPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    onChangeMode(next);
  }

  async function handleSignup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Please complete all required fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.signup({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login({ email: email.trim(), password });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGuestLogin() {
    setError(null);
    setLoading(true);
    try {
      const res = await api.guestLogin();
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start guest session.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!resetEmail.trim()) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.forgotPassword(resetEmail.trim());
      setResetToken(res.resetToken);
      switchMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue reset link.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!newPassword || !confirmNewPassword) {
      setError('Please enter and confirm your new password.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword({
        resetToken,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      setUpdatedUser(res.user);
      setUpdatedToken(res.token);
      switchMode('reset-success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#0B0B0B] flex items-center justify-center px-6 py-14">
      <div className="w-full max-w-[440px] rounded-2xl bg-[#111111] border border-white/15 p-8 md:p-10">
        {/* SIGN UP */}
        {mode === 'signup' && (
          <div>
            <div className="mb-7 space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Create your account
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                Set up your compliance workspace for BIS standards and predictive audits.
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl bg-[#1C1212] border border-red-400/35 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-4" autoComplete="off">
              <div>
                <label htmlFor="signup-name" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="off"
                  className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label htmlFor="signup-email" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  autoComplete="off"
                  className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create password (min. 6 characters)"
                    autoComplete="new-password"
                    className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 pr-11 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="signup-confirm-password" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="signup-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 pr-11 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3.5 px-6 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Create Account →</span>
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-white/10 text-center">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
              >
                Already have an account? <span className="text-white font-medium underline underline-offset-4">Log In</span>
              </button>
            </div>
          </div>
        )}

        {/* LOG IN */}
        {mode === 'login' && (
          <div>
            <div className="mb-7 space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Welcome back
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                Sign in to access your BIS compliance audits and standard intelligence.
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl bg-[#1C1212] border border-red-400/35 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  autoComplete="off"
                  className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-medium text-[#A1A1AA]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-[#A1A1AA] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 pr-11 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3.5 px-6 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Log In →</span>
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="flex-1 h-px bg-white/12" />
              <span className="text-xs text-[#71717A]">or</span>
              <div className="flex-1 h-px bg-white/12" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGuestLogin}
              className="w-full py-3 px-6 rounded-full border border-white/20 text-white font-medium text-sm hover:bg-white/[0.06] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-[#A1A1AA]" />
              <span>Continue as Guest</span>
            </button>

            <div className="mt-6 pt-6 border-t border-white/10 text-center">
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
              >
                Don&apos;t have an account? <span className="text-white font-medium underline underline-offset-4">Sign Up</span>
              </button>
            </div>
          </div>
        )}

        {/* FORGOT PASSWORD */}
        {mode === 'forgot' && (
          <div>
            <div className="mb-7 space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Reset Password
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                Enter your registered account email to verify and set a new password.
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl bg-[#1C1212] border border-red-400/35 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleForgotSubmit} className="space-y-4" autoComplete="off">
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@company.com"
                  autoComplete="off"
                  className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Send Reset Link →</span>
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-white/10 text-center">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
              >
                Back to Log In
              </button>
            </div>
          </div>
        )}

        {/* SET NEW PASSWORD */}
        {mode === 'reset' && (
          <div>
            <div className="mb-7 space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Set New Password
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                Verification issued for <span className="text-white">{resetEmail}</span>. Choose a new password below.
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl bg-[#1C1212] border border-red-400/35 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleResetSubmit} className="space-y-4" autoComplete="off">
              <div>
                <label htmlFor="reset-new-password" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min. 6 characters)"
                    autoComplete="new-password"
                    className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 pr-11 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm-new-password" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-confirm-new-password"
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    className="w-full rounded-xl bg-[#0B0B0B] border border-white/15 focus:border-white px-4 py-3 pr-11 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                    aria-label={showConfirmNewPassword ? 'Hide confirm new password' : 'Show confirm new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white p-1 cursor-pointer"
                  >
                    {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Update Password →</span>
              </button>
            </form>
          </div>
        )}

        {/* PASSWORD UPDATED SUCCESSFULLY */}
        {mode === 'reset-success' && (
          <div className="text-center space-y-6 py-2">
            <div className="w-14 h-14 rounded-full border border-white/25 bg-white/[0.06] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7 text-white" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                Password Updated Successfully ✓
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                Your account credentials have been updated securely.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              {updatedUser && updatedToken && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthToken(updatedToken);
                    onAuthenticated(updatedUser);
                  }}
                  className="w-full py-3.5 px-6 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Continue to Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full py-3 px-6 rounded-full border border-white/20 text-white font-medium text-sm hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                Back to Log In
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

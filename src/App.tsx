import { useState } from 'react';
import { api, setAuthToken } from './api';
import { AuthView } from './components/AuthView';
import { FloatingCopilot } from './components/FloatingCopilot';
import { LandingView } from './components/LandingView';
import { Navbar } from './components/Navbar';
import { WorkspaceView } from './components/WorkspaceView';
import type { AppView, AuthMode, User } from './types';

export default function App() {
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [user, setUser] = useState<User | null>(null);

  function handleNavigateHome() {
    setCurrentView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenAuth(mode: AuthMode) {
    setAuthMode(mode);
    setCurrentView('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleGetStarted() {
    if (user) {
      setCurrentView('workspace');
    } else {
      setAuthMode('login');
      setCurrentView('auth');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAuthenticated(authenticatedUser: User) {
    setUser(authenticatedUser);
    setCurrentView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleNavigateView(nextView: AppView) {
    if (nextView !== 'home' && nextView !== 'auth' && !user) {
      setAuthMode('login');
      setCurrentView('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setCurrentView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setCurrentView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const isWorkspaceScreen = currentView !== 'home' && currentView !== 'auth' && user !== null;

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white flex flex-col">
      <Navbar
        currentView={currentView}
        user={user}
        onNavigateHome={handleNavigateHome}
        onOpenAuth={handleOpenAuth}
        onNavigateView={handleNavigateView}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {currentView === 'home' && (
          <LandingView
            user={user}
            onGetStarted={handleGetStarted}
            onOpenAuth={handleOpenAuth}
            onNavigateView={handleNavigateView}
          />
        )}

        {currentView === 'auth' && (
          <AuthView
            mode={authMode}
            onChangeMode={setAuthMode}
            onAuthenticated={handleAuthenticated}
          />
        )}

        {isWorkspaceScreen && user && (
          <WorkspaceView
            currentView={currentView}
            user={user}
            onNavigateView={handleNavigateView}
          />
        )}
      </main>

      {isWorkspaceScreen && <FloatingCopilot />}
    </div>
  );
}

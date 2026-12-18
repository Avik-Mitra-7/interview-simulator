import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import AuthPage from './components/AuthPage';
import InterviewSetup from './components/InterviewSetup';
import InterviewRoom from './components/InterviewRoom';
import AnalyticsDashboard from './components/AnalyticsDashboard';

function MainApp() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('studio');
  const [activeSession, setActiveSession] = useState(null);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600 dark:border-zinc-700 dark:border-t-blue-500" />
        <p className="text-sm font-medium text-slate-600 dark:text-zinc-400">
          Loading workspace...
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        inSession={Boolean(activeSession)}
      />

      <main className="flex-1">
        {activeTab === 'analytics' ? (
          <AnalyticsDashboard
            onStartNew={() => {
              setActiveSession(null);
              setActiveTab('studio');
            }}
          />
        ) : activeSession ? (
          <InterviewRoom
            session={activeSession}
            onExitSession={() => setActiveSession(null)}
            onViewAnalytics={() => {
              setActiveSession(null);
              setActiveTab('analytics');
            }}
          />
        ) : (
          <InterviewSetup
            onSessionStarted={(newSession) => setActiveSession(newSession)}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
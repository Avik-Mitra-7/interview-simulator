import { useState } from 'react';
import { BrainCircuit } from 'lucide-react';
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 animate-pulse">
          <BrainCircuit className="h-6 w-6 text-white" />
        </div>
        <p className="text-xs font-medium text-slate-400">Initializing SkillPulse Studio...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen flex flex-col">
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
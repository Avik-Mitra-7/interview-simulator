import { useEffect, useState } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function StatusRow({ label, state, detail }) {
  const color =
    state === 'ok' ? 'bg-green-500' : state === 'loading' ? 'bg-yellow-400' : 'bg-red-500';
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-3">
        <span className={`h-3 w-3 rounded-full ${color}`} />
        <span className="font-medium text-slate-800">{label}</span>
      </div>
      <span className="text-sm text-slate-500">{detail}</span>
    </div>
  );
}

export default function App() {
  const [backend, setBackend] = useState({ state: 'loading', detail: 'checking...' });
  const [ai, setAi] = useState({ state: 'loading', detail: 'checking...' });

  useEffect(() => {
    axios
      .get(`${API_URL}/health`)
      .then(({ data }) =>
        setBackend({ state: 'ok', detail: `db: ${data.database}, models: ${data.models.length}` })
      )
      .catch((err) => setBackend({ state: 'error', detail: err.message }));

    axios
      .get(`${API_URL}/api/health/ai`)
      .then(({ data }) =>
        setAi({ state: 'ok', detail: `sklearn ${data.aiService.libraries.scikit_learn}` })
      )
      .catch((err) => setAi({ state: 'error', detail: err.message }));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6 py-12">
      <h1 className="text-3xl font-bold text-slate-900">AI Interview Simulator</h1>
      <p className="text-slate-600">Phase 1 environment check</p>
      <StatusRow label="Frontend (React + Vite)" state="ok" detail="running" />
      <StatusRow label="Backend (Express)" state={backend.state} detail={backend.detail} />
      <StatusRow label="AI Service (FastAPI)" state={ai.state} detail={ai.detail} />
    </main>
  );
}
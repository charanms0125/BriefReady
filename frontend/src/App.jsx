import { useCallback, useEffect, useRef, useState } from 'react';
import PrintBriefView from './components/PrintBriefView.jsx';
import Toast from './components/Toast.jsx';
import { useAnalysisSession } from './hooks/useAnalysisSession.js';
import { useBackendHealth } from './hooks/useBackendHealth.js';
import LandingPage from './pages/LandingPage.jsx';
import WorkspacePage from './pages/WorkspacePage.jsx';

export default function App() {
  const [view, setView] = useState('landing');
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const session = useAnalysisSession();
  const { health, refreshHealth, verifyAiStatus } = useBackendHealth();

  const notify = useCallback((message, tone = 'info') => {
    setToast({ message, tone });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleStart = () => {
    setView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTryExample = () => {
    session.loadExample();
    setView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('Example request loaded. Click Analyse Requirements to run live analysis.');
  };

  return (
    <>
      {view === 'landing' ? (
        <LandingPage
          onStartAnalysing={handleStart}
          onTryExample={handleTryExample}
          health={health}
          onRefreshHealth={refreshHealth}
          onVerifyAi={verifyAiStatus}
        />
      ) : (
        <WorkspacePage
          session={session}
          health={health}
          onRefreshHealth={refreshHealth}
          onVerifyAi={verifyAiStatus}
          onBackHome={() => {
            setView('landing');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNotify={notify}
        />
      )}

      <PrintBriefView
        analysis={session.analysis}
        briefEdits={session.briefEdits}
        requirementEdits={session.requirementEdits}
        questions={session.questions}
        checklist={session.checklist}
        includeOriginalInExport={session.includeOriginalInExport}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

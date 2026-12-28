import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './lib/api';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { ScannerPage } from './pages/ScannerPage';
import { DashboardPage } from './pages/DashboardPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import type { AlertItem, PageId, ToastMessage, UserProfile } from './types';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [isDark, setIsDark] = useState(true);
  const [quickScanUrl, setQuickScanUrl] = useState<string | undefined>(undefined);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const addToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshAlerts = useCallback(async () => {
    try {
      const res = await api.getAlerts();
      setAlerts(res.alerts);
      setUnreadCount(res.unread_count);
    } catch {
      // backend may be starting up
    }
  }, []);

  useEffect(() => {
    refreshAlerts();
    if (getStoredToken()) {
      api
        .me()
        .then((res) => setUser(res.user))
        .catch(() => setStoredToken(null));
    }
  }, [refreshAlerts]);

  const handleQuickScan = (url: string) => {
    setQuickScanUrl(url);
    setActivePage('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (page: PageId) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMarkAlertsRead = async () => {
    try {
      await api.markAlertsRead();
      setUnreadCount(0);
      setAlerts((prev) => prev.map((a) => ({ ...a, is_read: 1 })));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    addToast('info', 'Signed out successfully.');
  };

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        isDark ? 'bg-obsidian text-slate-100 cyber-grid-dark' : 'bg-slate-50 text-slate-900 cyber-grid-light'
      }`}
    >
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        alerts={alerts}
        unreadCount={unreadCount}
        onMarkAlertsRead={handleMarkAlertsRead}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {activePage === 'home' && (
          <HomePage onNavigate={handleNavigate} onQuickScan={handleQuickScan} />
        )}
        {activePage === 'scanner' && (
          <ScannerPage
            initialUrl={quickScanUrl}
            onClearInitialUrl={() => setQuickScanUrl(undefined)}
            onToast={addToast}
            onScanComplete={refreshAlerts}
          />
        )}
        {activePage === 'dashboard' && <DashboardPage />}
        {activePage === 'features' && <FeaturesPage />}
        {activePage === 'about' && <AboutPage />}
        {activePage === 'contact' && <ContactPage onToast={addToast} />}
      </main>

      <Footer onNavigate={handleNavigate} />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          addToast('success', `Welcome back, ${u.full_name}!`);
        }}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-xl text-xs font-medium animate-fade-up ${
              toast.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
                : toast.type === 'error'
                  ? 'bg-rose-950/90 border-rose-500/40 text-rose-100'
                  : toast.type === 'warning'
                    ? 'bg-amber-950/90 border-amber-500/40 text-amber-100'
                    : 'bg-slate-900/90 border-slate-700 text-slate-100'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />}
            {toast.type === 'warning' && <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />}
            {toast.type === 'info' && <Info className="h-4 w-4 text-cyan-400 shrink-0" />}
            <span className="flex-1">{toast.text}</span>
            <button
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;

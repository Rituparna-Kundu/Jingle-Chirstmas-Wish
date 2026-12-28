import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Gift,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  fetchAdminDashboard,
  type AdminDashboardData,
} from '../lib/adminRepository';

interface AdminScreenProps {
  onBackHome: () => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminScreen({ onBackHome }: AdminScreenProps) {
  const [passcode, setPasscode] = useState('');
  const [activePasscode, setActivePasscode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AdminDashboardData | null>(null);

  const loadDashboard = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminDashboard(code);
      setData(result);
      setActivePasscode(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin stats.');
      if (!activePasscode) {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await loadDashboard(passcode);
  };

  const handleLock = () => {
    setActivePasscode(null);
    setData(null);
    setPasscode('');
    setError(null);
  };

  if (!data || !activePasscode) {
    return (
      <div className="screen screen--enter">
        <header className="top-bar">
          <button type="button" className="back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>Back</span>
          </button>
          <span className="step-pill">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Owner Admin</span>
          </span>
        </header>

        <h1 className="page-title">Admin Stats</h1>

        <section className="share-card">
          <form onSubmit={handleSubmit} className="admin-login-form">
            <label htmlFor="admin-passcode" className="field-label">
              Admin passcode
            </label>
            <input
              id="admin-passcode"
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter admin passcode"
              className="text-input"
              autoComplete="current-password"
              required
            />

            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="primary-btn" disabled={loading}>
              <Lock size={17} />
              <span>{loading ? 'Unlocking…' : 'Unlock Admin Stats'}</span>
            </button>
          </form>
        </section>
      </div>
    );
  }

  const { stats, accounts, recent_gifts, recent_events } = data;

  return (
    <div className="screen screen--enter">
      <header className="top-bar">
        <button type="button" className="back-btn" onClick={onBackHome}>
          <ArrowLeft size={18} />
          <span>Home</span>
        </button>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="back-btn"
            onClick={() => loadDashboard(activePasscode)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          <button type="button" className="back-btn" onClick={handleLock}>
            <LogOut size={15} />
            <span>Lock</span>
          </button>
        </div>
      </header>

      <h1 className="page-title">Webapp Admin Stats</h1>

      {error && (
        <div className="error-card" role="alert">
          <p>{error}</p>
        </div>
      )}

      {/* Summary KPIs */}
      <section className="admin-kpi-grid" aria-label="Summary metrics">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Total Accounts</span>
          <strong className="admin-kpi-value">{stats.total_accounts}</strong>
          <span className="admin-kpi-sub">{stats.active_accounts_last_24h} active (24h)</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Total Gifts</span>
          <strong className="admin-kpi-value">{stats.total_gifts}</strong>
          <span className="admin-kpi-sub">{stats.gifts_with_photos} with photo</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Total Opens</span>
          <strong className="admin-kpi-value">{stats.total_gift_opens}</strong>
          <span className="admin-kpi-sub">{stats.gifts_addressed_to_accounts} to accounts</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Total Logins</span>
          <strong className="admin-kpi-value">{stats.total_logins}</strong>
          <span className="admin-kpi-sub">{stats.failed_logins_last_24h} failed (24h)</span>
        </div>
      </section>

      {/* Accounts */}
      <section className="share-card">
        <div className="share-studio-header">
          <div className="share-studio-title">
            <Users size={15} aria-hidden="true" />
            <span>Accounts ({accounts.length})</span>
          </div>
        </div>
        <div className="admin-list">
          {accounts.map((acc) => (
            <div key={acc.username} className="admin-list-row">
              <div>
                <div className="admin-row-title">@{acc.username}</div>
                <div className="admin-row-sub">
                  Created {formatDateTime(acc.created_at)} · Last login {formatDateTime(acc.last_login_at)}
                </div>
              </div>
              <div className="admin-row-metrics">
                <span>{acc.wishes_received} wishes</span>
                <span>{acc.login_count} logins</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Gifts */}
      <section className="share-card">
        <div className="share-studio-header">
          <div className="share-studio-title">
            <Gift size={15} aria-hidden="true" />
            <span>Recent Gifts ({recent_gifts.length})</span>
          </div>
        </div>
        <div className="admin-list">
          {recent_gifts.map((g) => (
            <div key={g.link_code} className="admin-list-row">
              <div>
                <div className="admin-row-title">
                  {g.sender_name} → {g.recipient_username ? `@${g.recipient_username}` : 'Direct link'}
                </div>
                <div className="admin-row-sub">
                  {formatDateTime(g.created_at)} · {g.has_photo ? 'Photo' : 'No photo'} ·{' '}
                  <a href={`/g/${encodeURIComponent(g.link_code)}`} className="ghost-link-btn">
                    Open
                  </a>
                </div>
              </div>
              <div className="admin-row-metrics">
                <span>{g.opened_count} opens</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="share-card">
        <div className="share-studio-header">
          <div className="share-studio-title">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Recent Activity ({recent_events.length})</span>
          </div>
        </div>
        <div className="admin-list">
          {recent_events.map((ev, idx) => (
            <div key={`${ev.created_at}-${idx}`} className="admin-list-row">
              <div>
                <div className="admin-row-title">
                  {ev.event_type}
                  {ev.username ? ` · @${ev.username}` : ''}
                </div>
                <div className="admin-row-sub">{formatDateTime(ev.created_at)}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, TrendingUp, Clock, ShieldCheck, 
  MapPin, Award, Calendar, BarChart2 
} from 'lucide-react';
import axios from 'axios';
import MapPicker from '../components/MapPicker';

interface PublicPortalProps {
  backendUrl: string;
}

export default function PublicPortal({ backendUrl }: PublicPortalProps) {
  const [stats, setStats] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const res = await axios.get(`${backendUrl}/api/public/stats`);
      setStats(res.data);
    } catch (e) {
      console.error('Error fetching public stats:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '6rem' }}>
        <Loader2 className="loader" style={{ width: '40px', height: '40px' }} />
        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading transparency portal data...</p>
      </div>
    );
  }

  const resolvedPercentage = stats?.totalCount > 0 
    ? Math.round((stats.resolvedCount / stats.totalCount) * 100) 
    : 0;

  // Build marker list for the map
  const mapMarkers = stats?.recentComplaints?.map((c: any) => ({
    lat: parseFloat(c.location_lat),
    lng: parseFloat(c.location_lng),
    title: `[${c.status.toUpperCase()}] ${c.title}`,
    category: c.category,
    urgency: c.status === 'resolved' ? 'low' : c.urgency // Force resolved pins to look low urgency (green)
  })) || [];

  return (
    <div className="public-portal">
      <div className="section-header">
        <div>
          <h1 className="section-title">Public Transparency Portal</h1>
          <p className="section-subtitle">Real-time civic performance metrics, resolved complaint coordinates, and service timeline transparency.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--color-resolved)', padding: '0.5rem 1rem', borderRadius: 'var(--border-radius-sm)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
          <ShieldCheck size={18} />
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Citizen Audited Platform</span>
        </div>
      </div>

      {/* Overview Stat Widgets */}
      <div className="grid-4" style={{ marginBottom: '2.5rem' }}>
        <div className="glass-panel info-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Total Filed Complaints</span>
            <Calendar size={18} style={{ color: 'var(--color-primary)' }} />
          </div>
          <span className="stat-value">{stats?.totalCount || 0}</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Registered citizen feedback requests</span>
        </div>

        <div className="glass-panel info-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Resolved Complaints</span>
            <CheckCircle2 size={18} style={{ color: 'var(--color-resolved)' }} />
          </div>
          <span className="stat-value" style={{ color: 'var(--color-resolved)' }}>{stats?.resolvedCount || 0}</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Resolved by municipal actions</span>
        </div>

        <div className="glass-panel info-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Resolution Efficiency Rate</span>
            <TrendingUp size={18} style={{ color: 'var(--color-secondary)' }} />
          </div>
          <span className="stat-value" style={{ color: 'var(--color-secondary)' }}>{resolvedPercentage}%</span>
          <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', marginTop: '0.5rem', overflow: 'hidden' }}>
            <div style={{ width: `${resolvedPercentage}%`, height: '100%', background: 'var(--color-secondary)' }}></div>
          </div>
        </div>

        <div className="glass-panel info-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Average Resolution Time</span>
            <Clock size={18} style={{ color: 'var(--urgency-high)' }} />
          </div>
          <span className="stat-value" style={{ color: 'var(--urgency-high)' }}>
            {stats?.averageResolutionHours || '0'} hrs
          </span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>From filing index to status change</span>
        </div>
      </div>

      <div className="grid-sidebar">
        {/* Left: Complaints Map */}
        <div className="glass-panel info-card" style={{ height: '520px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <MapPin size={18} style={{ color: 'var(--color-primary)' }} />
            Live Issue Ledger
          </h3>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            View locations of active and recently resolved public utility issues. Zoom in and click pins to check case details.
          </p>
          <div style={{ flexGrow: 1, borderRadius: 'var(--border-radius-sm)', overflow: 'hidden' }}>
            <MapPicker 
              interactive={false} 
              markers={mapMarkers} 
              center={[12.9716, 77.5946]} 
              zoom={11} 
            />
          </div>
        </div>

        {/* Right: Breakdown Charts & Lists */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Category breakdown bar charts using CSS */}
          <div className="glass-panel info-card">
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
              <BarChart2 size={18} style={{ color: 'var(--color-primary)' }} />
              Category Breakdown
            </h3>
            {stats?.categoryBreakdown?.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No categorization data recorded.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {stats?.categoryBreakdown?.slice(0, 5).map((cat: any, idx: number) => {
                  const maxCount = stats.categoryBreakdown[0].count;
                  const percentWidth = maxCount > 0 ? (cat.count / maxCount) * 100 : 0;
                  return (
                    <div key={idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                        <span style={{ fontWeight: 600 }}>{cat.category}</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{cat.count} files</span>
                      </div>
                      <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.03)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ 
                          width: `${percentWidth}%`, 
                          height: '100%', 
                          background: `linear-gradient(90deg, var(--color-primary) 0%, var(--color-secondary) 100%)`
                        }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recently Resolved List */}
          <div className="glass-panel info-card">
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Award size={18} style={{ color: 'var(--color-resolved)' }} />
              Recent Resolution Log
            </h3>
            {stats?.resolvedComplaints?.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No recently resolved complaints to display.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '240px', overflowY: 'auto', paddingRight: '4px' }}>
                {stats?.resolvedComplaints?.slice(0, 5).map((c: any) => (
                  <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', alignItems: 'center' }}>
                    <div style={{ maxWidth: '70%' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{c.category}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="badge status-resolved" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>Fixed</span>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {new Date(c.resolved_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Simple internal loader component replacement
function Loader2({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`loader ${className || ''}`} style={style} />;
}

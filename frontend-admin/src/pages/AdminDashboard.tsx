import React, { useState, useEffect } from 'react';
import { 
  Search, Sparkles, ChevronRight, X, AlertTriangle, CheckCircle, 
  MapPin, Clock, RefreshCw, Zap, Layers, TrendingUp 
} from 'lucide-react';
import axios from 'axios';
import MapPicker from '../components/MapPicker';

interface AdminDashboardProps {
  backendUrl: string;
  token: string;
}

export default function AdminDashboard({ backendUrl, token }: AdminDashboardProps) {
  // Tabs: 'complaints' | 'insights'
  const [adminTab, setAdminTab] = useState<'complaints' | 'insights'>('complaints');

  // Data states
  const [complaints, setComplaints] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState<any | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Bulk Actions
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // AI Insights
  const [insights, setInsights] = useState<any | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);

  // SSE Real-time Notification Logs
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Dynamic markers list matching the active complaints queue, ignoring resolved cases by default
  const mapMarkers = complaints
    .filter(c => c.location_lat && c.location_lng)
    .filter(c => statusFilter === 'resolved' || c.status !== 'resolved')
    .map(c => ({
      lat: parseFloat(c.location_lat),
      lng: parseFloat(c.location_lng),
      title: `ID #${c.id}: ${c.title}`,
      category: c.category,
      urgency: c.urgency
    }));

  // Fetch initial complaints list and departments
  const fetchComplaints = async () => {
    try {
      const q = new URLSearchParams();
      if (search) q.append('search', search);
      if (statusFilter) q.append('status', statusFilter);
      if (urgencyFilter) q.append('urgency', urgencyFilter);
      if (categoryFilter) q.append('category', categoryFilter);

      const res = await axios.get(`${backendUrl}/api/complaints?${q.toString()}`);
      setComplaints(res.data);
    } catch (e) {
      console.error('Failed to load complaints:', e);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await axios.get(`${backendUrl}/api/departments`);
      setDepartments(res.data);
    } catch (e) {
      console.error('Failed to load departments:', e);
    }
  };

  const fetchInsights = async (force = false) => {
    setInsightsLoading(true);
    try {
      const url = `${backendUrl}/api/insights${force ? '?force_refresh=true' : ''}`;
      const res = await axios.get(url);
      setInsights(res.data);
    } catch (e) {
      console.error('Failed to load insights:', e);
    } finally {
      setInsightsLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchComplaints(), fetchDepartments()]).finally(() => setLoading(false));
  }, [search, statusFilter, urgencyFilter, categoryFilter]);

  useEffect(() => {
    if (adminTab === 'insights') {
      fetchInsights();
    }
  }, [adminTab]);

  // Real-time updates via Server-Sent Events (SSE)
  useEffect(() => {
    console.log('🔌 Connecting to backend SSE...');
    const eventSource = new EventSource(`${backendUrl}/api/events?token=${token}`);

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        console.log('🔌 SSE Event Received:', payload);

        if (payload.type === 'complaint_created') {
          setComplaints(prev => [payload.data, ...prev]);
          showToast(`🔔 New complaint registered: "${payload.data.title}"`);
        } else if (payload.type === 'complaint_updated') {
          setComplaints(prev => prev.map(c => c.id === payload.data.id ? { ...c, ...payload.data } : c));
          
          // Also update selected drawer details if open
          setSelectedComplaint((prev: any) => {
            if (prev && prev.id === payload.data.id) {
              return { ...prev, ...payload.data };
            }
            return prev;
          });

          showToast(`⚙️ Complaint #${payload.data.id} updated to status "${payload.data.status}"`);
        } else if (payload.type === 'complaints_bulk_updated') {
          const updatedMap = new Map<number, any>(payload.data.map((c: any) => [c.id, c]));
          setComplaints(prev => prev.map(c => updatedMap.has(c.id) ? { ...c, ...(updatedMap.get(c.id) || {}) } : c));
          showToast(`⚙️ Bulk status update completed for ${payload.data.length} items`);
        }
      } catch (err) {
        console.error('Error handling SSE data:', err);
      }
    };

    eventSource.onerror = () => {
      console.warn('SSE disconnected. Reconnecting...');
    };

    return () => {
      eventSource.close();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Checkbox interactions
  const handleSelectId = (id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(complaints.map(c => c.id));
    } else {
      setSelectedIds([]);
    }
  };

  // Actions
  const handleUpdateStatus = async (id: number, status: string) => {
    try {
      await axios.patch(`${backendUrl}/api/complaints/${id}/status`, { status });
      // State updated by SSE automatically
    } catch (e) {
      console.error(e);
    }
  };

  const handleReassignDepartment = async (id: number, deptId: number) => {
    try {
      await axios.patch(`${backendUrl}/api/complaints/${id}/status`, { reassign_department_id: deptId });
      // State updated by SSE automatically
    } catch (e) {
      console.error(e);
    }
  };

  const handleBulkStatusChange = async (status: string) => {
    if (selectedIds.length === 0) return;
    try {
      await axios.post(`${backendUrl}/api/complaints/bulk-status`, { ids: selectedIds, status });
      setSelectedIds([]);
    } catch (e) {
      console.error(e);
    }
  };

  // Safe parsing helper for JSONB fields
  const parseJsonField = (val: any) => {
    if (!val) return [];
    let parsed = val;
    if (typeof val === 'string') {
      try {
        parsed = JSON.parse(val);
      } catch (e) {
        return [];
      }
    }
    return Array.isArray(parsed) ? parsed : [];
  };

  // Insights computations
  const hotspotMarkers = parseJsonField(insights?.hotspots).map((h: any) => ({
    lat: parseFloat(h.lat),
    lng: parseFloat(h.lng),
    title: `Hotspot: ${h.count} complaints`,
    category: h.categories,
    urgency: 'critical'
  }));

  return (
    <div className="admin-dashboard">
      {/* Toast Alert */}
      {toastMessage && (
        <div style={{
          position: 'fixed', top: '90px', right: '24px', zIndex: 9999,
          background: 'var(--bg-tertiary)', borderLeft: '4px solid var(--color-secondary)',
          boxShadow: 'var(--shadow-lg)', padding: '1rem 1.5rem', borderRadius: 'var(--border-radius-sm)',
          display: 'flex', alignItems: 'center', gap: '0.75rem', animation: 'slide-in-right 0.3s'
        }}>
          <Sparkles size={18} style={{ color: 'var(--color-secondary)' }} />
          <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{toastMessage}</span>
        </div>
      )}

      {/* Sub Tabs Navigation */}
      <div className="section-header">
        <div>
          <h1 className="section-title">Admin Control Dashboard</h1>
          <p className="section-subtitle">Manage filed cases, examine routing metrics, and view machine-learned root cause diagnostics.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.03)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <button 
            className={`btn ${adminTab === 'complaints' ? 'btn-secondary' : ''}`} 
            style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', background: adminTab === 'complaints' ? 'rgba(255,255,255,0.08)' : 'transparent', border: 'none' }}
            onClick={() => setAdminTab('complaints')}
          >
            <Layers size={14} /> Complaints Queue
          </button>
          <button 
            className={`btn ${adminTab === 'insights' ? 'btn-secondary' : ''}`}
            style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', background: adminTab === 'insights' ? 'rgba(255,255,255,0.08)' : 'transparent', border: 'none' }}
            onClick={() => setAdminTab('insights')}
          >
            <Zap size={14} /> AI Intelligence
          </button>
        </div>
      </div>

      {adminTab === 'complaints' ? (
        <>
          {/* Action Filters Bar */}
          <div className="dashboard-actions">
            <div className="search-filter-box">
              <div className="search-input-wrapper">
                <Search size={18} />
                <input
                  type="text"
                  placeholder="Search description, title or address..."
                  className="form-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select 
                className="form-select" 
                style={{ width: '140px' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Status (All)</option>
                <option value="filed">Filed</option>
                <option value="assigned">Assigned</option>
                <option value="resolved">Resolved</option>
                <option value="escalated">Escalated</option>
              </select>

              <select 
                className="form-select" 
                style={{ width: '140px' }}
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
              >
                <option value="">Urgency (All)</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>

              <select 
                className="form-select" 
                style={{ width: '160px' }}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">Category (All)</option>
                {departments.map(d => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>
               {/* Bulk options */}
            {selectedIds.length > 0 && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                background: 'rgba(139, 92, 246, 0.08)',
                padding: '0.5rem 1rem',
                border: '1px solid rgba(139, 92, 246, 0.2)',
                borderRadius: 'var(--border-radius-sm)',
              }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{selectedIds.length} Selected:</span>
                <button 
                  className="btn btn-secondary" 
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                  onClick={() => handleBulkStatusChange('resolved')}
                >
                  Mark Resolved
                </button>
                <button 
                  className="btn btn-danger" 
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                  onClick={() => handleBulkStatusChange('escalated')}
                >
                  Escalate
                </button>
              </div>
            )}
          </div>

          {/* Main Map Visualization */}
          {mapMarkers.length > 0 && (
            <div className="glass-panel animate-fade-in" style={{ height: '650px', marginBottom: '1.5rem', borderRadius: 'var(--border-radius-sm)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
              <MapPicker interactive={false} markers={mapMarkers} center={[12.9716, 77.5946]} zoom={11} />
            </div>
          )}

          {/* Table Container */}
          <div className="glass-panel table-container">
            {loading ? (
              <div style={{ textAlign: 'center', padding: '4rem' }}>
                <Loader2 className="loader" />
                <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Retrieving complaints queue...</p>
              </div>
            ) : complaints.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
                No complaints found matching the criteria.
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>
                      <input 
                        type="checkbox"
                        checked={selectedIds.length === complaints.length && complaints.length > 0}
                        onChange={handleSelectAll}
                      />
                    </th>
                    <th>ID</th>
                    <th>Complaint</th>
                    <th>Department</th>
                    <th>Urgency</th>
                    <th>Status</th>
                    <th>Time Filed</th>
                    <th style={{ width: '60px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {complaints.map(c => (
                    <tr 
                      key={c.id} 
                      onClick={() => setSelectedComplaint(c)}
                      style={{ cursor: 'pointer', borderLeft: c.status === 'escalated' ? '3px solid var(--color-escalated)' : '3px solid transparent' }}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="checkbox" 
                          checked={selectedIds.includes(c.id)}
                          onChange={() => handleSelectId(c.id)}
                        />
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>#{c.id}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '320px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {c.description}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.9rem' }}>{c.department_name || c.category || 'Unassigned'}</span>
                      </td>
                      <td>
                        <span className={`badge urgency-${c.urgency}`}>{c.urgency}</span>
                      </td>
                      <td>
                        <span className={`badge status-${c.status}`}>{c.status}</span>
                      </td>
                      <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {new Date(c.created_at).toLocaleDateString()}
                      </td>
                      <td>
                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        /* AI Insights Tab */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Insights Overview Grid */}
          <div className="grid-3">
            <div className="glass-panel info-card" style={{ borderLeft: '4px solid var(--color-primary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="stat-label">AI Diagnostic Analysis</span>
                <Sparkles size={20} style={{ color: 'var(--color-primary)' }} />
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '0.5rem', lineHeight: '1.4' }}>
                Insights are automatically processed using LLM pattern parsing across all complaints submitted.
              </p>
              <button 
                className="btn btn-secondary" 
                style={{ alignSelf: 'flex-start', marginTop: '1rem', padding: '0.4rem 1rem', fontSize: '0.8rem' }}
                onClick={() => fetchInsights(true)}
                disabled={insightsLoading}
              >
                {insightsLoading ? <Loader2 className="loader" style={{ width: '12px', height: '12px' }} /> : <RefreshCw size={12} />}
                <span style={{ marginLeft: '4px' }}>Re-Analyze Catalog</span>
              </button>
            </div>

            <div className="glass-panel info-card" style={{ borderLeft: '4px solid var(--color-secondary)' }}>
              <span className="stat-label">Hotspot Clusters Detected</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginTop: '0.5rem' }}>
                <span className="stat-value" style={{ color: 'var(--color-secondary)' }}>
                  {parseJsonField(insights?.hotspots).length}
                </span>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>critical focus areas</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                Clustered geographically within 100 meters using rounding algorithms.
              </p>
            </div>

            <div className="glass-panel info-card" style={{ borderLeft: '4px solid var(--color-resolved)' }}>
              <span className="stat-label">Active Trends Identified</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginTop: '0.5rem' }}>
                <span className="stat-value" style={{ color: 'var(--color-resolved)' }}>
                  {parseJsonField(insights?.trends).length}
                </span>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>recurring issues</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                Derived dynamically based on topic occurrence thresholds.
              </p>
            </div>
          </div>

          <div className="grid-sidebar">
            {/* Left: AI Detailed Diagnostics */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              {/* Summary */}
              <div className="glass-panel info-card">
                <h3 style={{ fontSize: '1.2rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <TrendingUp size={18} style={{ color: 'var(--color-primary)' }} />
                  Executive Summary
                </h3>
                {insightsLoading ? (
                  <p className="animate-pulse" style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>Generating summary...</p>
                ) : (
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', marginTop: '0.5rem' }}>
                    {insights?.summary || "No complaints summary generated yet. Click 'Re-Analyze Catalog'."}
                  </p>
                )}
              </div>

              {/* Trends */}
              <div className="glass-panel info-card">
                <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '1rem' }}>Trending Issue Topics</h3>
                {insightsLoading ? (
                  <p className="animate-pulse">Analyzing trends...</p>
                ) : !insights?.trends ? (
                  <p style={{ color: 'var(--text-muted)' }}>No trends computed.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {parseJsonField(insights.trends).map((t: any, idx: number) => (
                      <div key={idx} style={{ padding: '1rem', background: 'rgba(255,255,255,0.02)', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                          <span style={{ fontWeight: 600 }}>{t.issue}</span>
                          <span style={{ fontSize: '0.8rem', color: 'var(--color-primary)', fontWeight: 'bold' }}>Count: {t.frequency}</span>
                        </div>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{t.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Root Causes */}
              <div className="glass-panel info-card">
                <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '1rem' }}>Root Cause Diagnosis</h3>
                {insightsLoading ? (
                  <p className="animate-pulse">Isolating root causes...</p>
                ) : !insights?.root_causes ? (
                  <p style={{ color: 'var(--text-muted)' }}>No root cause diagnostics.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {parseJsonField(insights.root_causes).map((r: any, idx: number) => (
                      <div key={idx} style={{ borderLeft: '3px solid var(--color-secondary)', paddingLeft: '1rem' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{r.category}</div>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                          <b>Primary Cause:</b> {r.cause}
                        </p>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', marginTop: '0.25rem' }}>
                          Evidence: {r.evidence}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Preventative Recommendations */}
              <div className="glass-panel info-card">
                <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '1rem' }}>Predictive Recommendations</h3>
                {insightsLoading ? (
                  <p className="animate-pulse">Formulating recommendations...</p>
                ) : !insights?.recommendations ? (
                  <p style={{ color: 'var(--text-muted)' }}>No recommendations calculated.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {parseJsonField(insights.recommendations).map((rec: any, idx: number) => (
                      <div key={idx} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                        <div style={{
                          background: 'rgba(16, 185, 129, 0.1)', color: 'var(--color-resolved)',
                          padding: '0.35rem 0.5rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 'bold'
                        }}>
                          ACT-{idx + 1}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{rec.action}</div>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                            <b>Prevention Outcome:</b> {rec.prevention}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Hotspots map mapping */}
            <div className="glass-panel info-card" style={{ height: '500px', display: 'flex', flexDirection: 'column' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '1rem' }}>Hotspot Geospatial Density</h3>
              <div style={{ flexGrow: 1, borderRadius: 'var(--border-radius-sm)', overflow: 'hidden' }}>
                <MapPicker 
                  interactive={false} 
                  markers={hotspotMarkers} 
                  center={[12.9716, 77.5946]} 
                  zoom={11} 
                />
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '1rem' }}>
                Plotting areas presenting high volumes of overlapping concerns. Larger marker groupings highlight density focal points.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Details Drawer Component */}
      {selectedComplaint && (
        <div className="drawer-backdrop" onClick={() => setSelectedComplaint(null)}>
          <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <h3 style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>Complaint Details</h3>
              <button className="drawer-close" onClick={() => setSelectedComplaint(null)}>
                <X size={24} />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                ID: #{selectedComplaint.id}
              </span>
              <span className={`badge status-${selectedComplaint.status}`}>{selectedComplaint.status}</span>
            </div>

            <div>
              <h4 style={{ fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '0.5rem' }}>{selectedComplaint.title}</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.5' }}>
                {selectedComplaint.description}
              </p>
            </div>

            {/* Attached media details */}
            {selectedComplaint.media_path && (
              <div>
                <h5 style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                  Citizen Attachments
                </h5>
                <div style={{ borderRadius: 'var(--border-radius-sm)', overflow: 'hidden', border: '1px solid var(--border-color)', background: 'black' }}>
                  {selectedComplaint.media_path.endsWith('.mp4') || selectedComplaint.media_path.endsWith('.mov') ? (
                    <video src={`${backendUrl}${selectedComplaint.media_path}`} style={{ width: '100%', maxHeight: '240px' }} controls />
                  ) : (
                    <img src={`${backendUrl}${selectedComplaint.media_path}`} alt="Complaint visual" style={{ width: '100%', maxHeight: '240px', objectFit: 'contain' }} />
                  )}
                </div>
              </div>
            )}

            {/* Address */}
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
              <MapPin size={18} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Address</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{selectedComplaint.location_address}</div>
              </div>
            </div>

            {/* SLA estimations */}
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
              <Clock size={18} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Estimated SLA Expiry</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {new Date(selectedComplaint.estimated_resolution).toLocaleString()}
                </div>
              </div>
            </div>

            {/* AI analysis tags detail */}
            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.02)', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
              <h5 style={{ fontWeight: 600, color: 'var(--color-primary)', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Sparkles size={12} /> AI Heuristics Analysis
              </h5>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.85rem' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Urgency:</span>{' '}
                  <span className={`badge urgency-${selectedComplaint.urgency}`} style={{ padding: '1px 6px', fontSize: '0.75rem' }}>{selectedComplaint.urgency}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Sentiment:</span>{' '}
                  <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{selectedComplaint.sentiment}</span>
                </div>
              </div>
            </div>

            {/* Operations */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
              <div className="form-group">
                <label className="form-label">Reassign Department / Category</label>
                <select 
                  className="form-select"
                  value={selectedComplaint.assigned_department_id || ''}
                  onChange={(e) => handleReassignDepartment(selectedComplaint.id, parseInt(e.target.value))}
                >
                  <option value="" disabled>Select Department</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {selectedComplaint.status !== 'resolved' && (
                  <button 
                    className="btn btn-primary" 
                    style={{ flexGrow: 1 }}
                    onClick={() => handleUpdateStatus(selectedComplaint.id, 'resolved')}
                  >
                    <CheckCircle size={16} /> Mark Resolved
                  </button>
                )}
                {selectedComplaint.status !== 'escalated' && (
                  <button 
                    className="btn btn-danger" 
                    style={{ flexGrow: 1 }}
                    onClick={() => handleUpdateStatus(selectedComplaint.id, 'escalated')}
                  >
                    <AlertTriangle size={16} /> Escalate Case
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Loader helper inside dashboard to avoid compilation error since Loader2 was used
function Loader2({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`loader ${className || ''}`} style={style} />;
}

import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, Upload, CheckCircle2, Loader2, Sparkles, MapPin, 
  Camera, Navigation as NavIcon, RotateCw, Crop, ZoomIn 
} from 'lucide-react';
import axios from 'axios';
import MapPicker from '../components/MapPicker';

interface CitizenPortalProps {
  backendUrl: string;
}

export default function CitizenPortal({ backendUrl }: CitizenPortalProps) {
  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);

  // UI state
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [aiReport, setAiReport] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // My complaints list
  const [myComplaints, setMyComplaints] = useState<any[]>([]);
  const [selectedComplaint, setSelectedComplaint] = useState<any | null>(null);
  const [complaintsLoading, setComplaintsLoading] = useState(true);

  // Geolocation state
  const [locating, setLocating] = useState(false);

  // Camera integration state
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Image Editor / Cropper State
  const [isEditingImage, setIsEditingImage] = useState(false);
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Load user's complaints on mount
  const loadMyComplaints = async () => {
    try {
      const res = await axios.get(`${backendUrl}/api/complaints`);
      setMyComplaints(res.data);
    } catch (err) {
      console.error('Failed to load complaints:', err);
    } finally {
      setComplaintsLoading(false);
    }
  };

  useEffect(() => {
    loadMyComplaints();
  }, []);

  // Geolocation lookup
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setLat(latitude);
        setLng(longitude);
        try {
          // Attempt reverse geocoding via Nominatim
          const res = await axios.get(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          if (res.data && res.data.display_name) {
            setAddress(res.data.display_name);
          } else {
            setAddress(`Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)}`);
          }
        } catch (e) {
          setAddress(`Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)}`);
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        console.error(err);
        alert(`Failed to get location: ${err.message}`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Camera access handlers
  const startCamera = async () => {
    try {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: facingMode } }
      }).catch(async () => {
        // Fallback to non-exact facingMode if exact fails (common on desktop browsers)
        return await navigator.mediaDevices.getUserMedia({ video: { facingMode } });
      });

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setCameraActive(true);
    } catch (err: any) {
      alert('Could not access camera: ' + err.message);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setCameraActive(false);
  };

  const cycleCamera = () => {
    setFacingMode(prev => (prev === 'user' ? 'environment' : 'user'));
  };

  useEffect(() => {
    if (cameraActive) {
      startCamera();
    }
  }, [facingMode]);

  const capturePhoto = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setSourceImage(dataUrl);
        setIsEditingImage(true);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        stopCamera();
      }
    }
  };

  // Image editing (drag & zoom repositioning)
  const handleEditorFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // If it is a video, bypass editor and set directly
      if (file.type.startsWith('video/')) {
        setMediaFile(file);
        setMediaPreview(URL.createObjectURL(file));
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setSourceImage(event.target.result as string);
          setIsEditingImage(true);
          setZoom(1);
          setOffset({ x: 0, y: 0 });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - offset.x,
        y: e.touches[0].clientY - offset.y
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    setOffset({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y
    });
  };

  const applyCrop = () => {
    if (!sourceImage) return;
    const img = new Image();
    img.src = sourceImage;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const cropSize = 500;
      canvas.width = cropSize;
      canvas.height = cropSize;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, cropSize, cropSize);

        // Editor parameters
        const editorBoxSize = 250;
        const containerSize = 300;
        const imgAspect = img.width / img.height;

        let displayWidth = editorBoxSize;
        let displayHeight = editorBoxSize;
        if (imgAspect > 1) {
          displayHeight = editorBoxSize / imgAspect;
        } else {
          displayWidth = editorBoxSize * imgAspect;
        }

        const finalWidth = displayWidth * zoom;
        const finalHeight = displayHeight * zoom;

        // Bounding box offsets relative to display area
        const xOffset = offset.x + (containerSize - finalWidth) / 2 - 25;
        const yOffset = offset.y + (containerSize - finalHeight) / 2 - 25;

        // Transform coordinates back to source image dimensions
        const displayScale = img.width / finalWidth;
        const sX = -xOffset * displayScale;
        const sY = -yOffset * displayScale;
        const sWidth = editorBoxSize * displayScale;
        const sHeight = editorBoxSize * displayScale;

        ctx.drawImage(img, sX, sY, sWidth, sHeight, 0, 0, cropSize, cropSize);

        canvas.toBlob((blob) => {
          if (blob) {
            const croppedFile = new File([blob], 'complaint_photo.jpg', { type: 'image/jpeg' });
            setMediaFile(croppedFile);
            setMediaPreview(URL.createObjectURL(blob));
            setIsEditingImage(false);
          }
        }, 'image/jpeg', 0.9);
      }
    };
  };

  const handleLocationSelect = (selectedLat: number, selectedLng: number) => {
    setLat(selectedLat);
    setLng(selectedLng);
    if (!address) {
      setAddress(`Lat: ${selectedLat.toFixed(4)}, Lng: ${selectedLng.toFixed(4)}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('Please fill in both the title and the detailed description.');
      return;
    }

    setError(null);
    setLoading(true);
    setLoadingStep('Uploading documents and attachments...');

    await new Promise(r => setTimeout(r, 600));
    setLoadingStep('Analyzing text sentiment & urgency levels...');
    await new Promise(r => setTimeout(r, 800));
    setLoadingStep('Routing to responsible department...');
    await new Promise(r => setTimeout(r, 600));

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('location_address', address);
    if (lat !== null) formData.append('location_lat', lat.toString());
    if (lng !== null) formData.append('location_lng', lng.toString());
    if (mediaFile) formData.append('media', mediaFile);

    try {
      const res = await axios.post(`${backendUrl}/api/complaints`, formData);
      setAiReport(res.data);
      loadMyComplaints();

      // Reset form
      setTitle('');
      setDescription('');
      setAddress('');
      setLat(null);
      setLng(null);
      setMediaFile(null);
      setMediaPreview(null);
    } catch (err: any) {
      setError(err.response?.data?.error || 'An error occurred during submission.');
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  return (
    <div className="citizen-portal">
      <div className="section-header">
        <div>
          <h1 className="section-title">Citizen Portal</h1>
          <p className="section-subtitle">File a local complaint and let our AI route it to the right department instantly.</p>
        </div>
      </div>

      <div className="grid-sidebar">
        {/* Left Side: Submit Form */}
        <div className="glass-panel info-card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <Sparkles size={20} style={{ color: 'var(--color-secondary)' }} />
            New Complaint Registration
          </h2>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="form-group">
              <label className="form-label">Issue Title</label>
              <input
                type="text"
                placeholder="e.g. Water logging at central intersection"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Detailed Description</label>
              <textarea
                placeholder="Please describe the issue in detail. The AI analyzes text sentiment and urgency to prioritize its resolution."
                className="form-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label className="form-label" style={{ margin: 0 }}>Location Address / Landmark</label>
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={locating}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.25rem',
                      background: 'rgba(139, 92, 246, 0.1)', border: 'none',
                      color: 'var(--color-primary)', fontSize: '0.75rem',
                      padding: '4px 8px', borderRadius: '4px', cursor: 'pointer',
                      fontWeight: 600
                    }}
                  >
                    {locating ? <Loader2 size={12} className="loader" /> : <NavIcon size={12} />}
                    {locating ? 'Locating...' : 'Locate Me'}
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. Main road crossing, Near ABC Mall"
                  className="form-input"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Coordinate Picking (Map)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', height: '42px', color: 'var(--text-secondary)' }}>
                  <MapPin size={18} style={{ color: lat ? 'var(--color-secondary)' : 'var(--text-muted)' }} />
                  {lat && lng ? (
                    <span style={{ fontSize: '0.85rem' }}>Location set ({lat.toFixed(4)}, {lng.toFixed(4)})</span>
                  ) : (
                    <span style={{ fontSize: '0.85rem' }} className="animate-pulse">Click map to set point</span>
                  )}
                </div>
              </div>
            </div>

            {/* Leaflet Picker Map */}
            <div style={{ height: '300px', borderRadius: 'var(--border-radius-sm)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
              <MapPicker 
                onLocationSelect={handleLocationSelect} 
                center={lat && lng ? [lat, lng] : [12.9716, 77.5946]} 
                selectedPosition={lat && lng ? [lat, lng] : null}
                zoom={11} 
              />
            </div>

            {/* Media Attachment Upload */}
            <div className="form-group">
              <label className="form-label">Attach Media (Image / Video)</label>
              
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    const input = document.getElementById('citizen-file-input');
                    if (input) input.click();
                  }}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                    background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)',
                    padding: '0.50rem', borderRadius: '6px', color: 'var(--text-secondary)',
                    cursor: 'pointer', fontWeight: 500, fontSize: '0.85rem'
                  }}
                >
                  <Upload size={16} />
                  Choose File
                </button>
                <button
                  type="button"
                  onClick={startCamera}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                    background: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.2)',
                    padding: '0.50rem', borderRadius: '6px', color: 'var(--color-primary)',
                    cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem'
                  }}
                >
                  <Camera size={16} />
                  Take Photo
                </button>
              </div>

              <input
                id="citizen-file-input"
                type="file"
                accept="image/*,video/*"
                style={{ display: 'none' }}
                onChange={handleEditorFileChange}
              />

              {mediaPreview && (
                <div style={{
                  position: 'relative', borderRadius: '6px', overflow: 'hidden',
                  border: '1px solid var(--border-color)', background: '#000', maxHeight: '200px'
                }}>
                  {mediaFile?.type.startsWith('video') ? (
                    <video src={mediaPreview} controls style={{ width: '100%', maxHeight: '200px' }} />
                  ) : (
                    <img src={mediaPreview} alt="Preview" style={{ width: '100%', maxHeight: '200px', objectFit: 'contain' }} />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMediaFile(null);
                      setMediaPreview(null);
                    }}
                    style={{
                      position: 'absolute', top: '8px', right: '8px',
                      background: 'rgba(0,0,0,0.6)', border: 'none', color: '#fff',
                      borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer'
                    }}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div style={{ color: 'var(--color-escalated)', fontSize: '0.9rem', padding: '0.5rem', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '4px' }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="loader" style={{ width: '16px', height: '16px' }} />
                  <span style={{ marginLeft: '8px' }}>{loadingStep}</span>
                </>
              ) : (
                <>
                  <Send size={16} />
                  Submit to AI Routing
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Side: Tracking & AI Report */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* AI Submission Feedback */}
          {aiReport && (
            <div className="glass-panel info-card" style={{ borderLeft: '4px solid var(--color-resolved)', background: 'rgba(16, 185, 129, 0.03)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', color: 'var(--color-resolved)' }}>
                <CheckCircle2 size={24} />
                <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>AI Analysis & Assignment Completed!</h3>
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                Your complaint has been successfully registered. The model automatically evaluated your complaint and generated the routing details below.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} className="table-container">
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 600 }}>Reference ID</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', color: 'var(--color-secondary)' }}>#{aiReport.id}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 600 }}>Urgency / Severity</span>
                  <span className={`badge urgency-${aiReport.urgency}`}>{aiReport.urgency}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 600 }}>Detected Category</span>
                  <span style={{ fontWeight: 500 }}>{aiReport.category}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 600 }}>Sentiment Profile</span>
                  <span style={{ textTransform: 'capitalize' }}>{aiReport.sentiment}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 600 }}>SLA Estimated Resolution</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    {new Date(aiReport.estimated_resolution).toLocaleString()}
                  </span>
                </div>

                <div style={{ marginTop: '1rem', background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
                  <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.5rem', fontWeight: 'bold' }}>
                    Auto-Generated Acknowledgement
                  </h4>
                  <p style={{ fontStyle: 'italic', fontSize: '0.9rem', lineHeight: '1.4' }}>
                    "{aiReport.ack_message}"
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* My Complaints List */}
          <div className="glass-panel info-card">
            <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '1rem' }}>My Complaints</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              All complaints you have filed are shown below. Click any to view details.
            </p>

            {complaintsLoading ? (
              <div style={{ textAlign: 'center', padding: '2rem' }}>
                <Loader2 className="loader" style={{ width: '24px', height: '24px' }} />
                <p style={{ marginTop: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Loading your complaints...</p>
              </div>
            ) : myComplaints.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '2rem' }}>
                You haven't filed any complaints yet.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '500px', overflowY: 'auto', paddingRight: '4px' }}>
                {myComplaints.map((c: any) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedComplaint(selectedComplaint?.id === c.id ? null : c)}
                    style={{
                      padding: '1rem',
                      background: selectedComplaint?.id === c.id ? 'rgba(139, 92, 246, 0.06)' : 'rgba(255,255,255,0.02)',
                      border: selectedComplaint?.id === c.id ? '1px solid rgba(139, 92, 246, 0.3)' : '1px solid var(--border-color)',
                      borderRadius: 'var(--border-radius-sm)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{c.title}</span>
                      <span className={`badge status-${c.status}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>{c.status}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <span>#{c.id} · {c.category}</span>
                      <span>{new Date(c.created_at).toLocaleDateString()}</span>
                    </div>

                    {/* Expanded Detail */}
                    {selectedComplaint?.id === c.id && (
                      <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Urgency</span>
                          <span className={`badge urgency-${c.urgency}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>{c.urgency}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Department</span>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{c.department_name || c.category}</span>
                        </div>
                        {/* Timeline */}
                        <div className="timeline" style={{ marginTop: '0.5rem' }}>
                          <div className="timeline-item completed">
                            <div className="timeline-title">Filed & Analyzed</div>
                            <div className="timeline-time">{new Date(c.created_at).toLocaleString()}</div>
                          </div>
                          <div className={`timeline-item ${['assigned', 'resolved', 'escalated'].includes(c.status) ? 'completed' : 'active'}`}>
                            <div className="timeline-title">Assigned to Department</div>
                            <div className="timeline-time">{c.department_name || c.category}</div>
                          </div>
                          {c.status === 'escalated' && (
                            <div className="timeline-item active" style={{ color: 'var(--color-escalated)' }}>
                              <div className="timeline-title">SLA Breached - Escalated</div>
                              <div className="timeline-time">Pending critical intervention</div>
                            </div>
                          )}
                          <div className={`timeline-item ${c.status === 'resolved' ? 'completed' : ''}`}>
                            <div className="timeline-title">Resolved & Completed</div>
                            {c.resolved_at ? (
                              <div className="timeline-time">{new Date(c.resolved_at).toLocaleString()}</div>
                            ) : (
                              <div className="timeline-time" style={{ color: 'var(--text-muted)' }}>Est: {new Date(c.estimated_resolution).toLocaleString()}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Camera Viewport Modal */}
      {cameraActive && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.95)', zIndex: 1000,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '450px', padding: '1.5rem', textAlign: 'center' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              <Camera size={20} />
              Take Photo
            </h3>
            <div style={{
              position: 'relative', width: '100%', height: '300px',
              borderRadius: '8px', overflow: 'hidden', background: '#000', marginBottom: '1.5rem'
            }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button onClick={capturePhoto} className="btn btn-primary" style={{ padding: '0.6rem 1.25rem' }}>
                Capture Frame
              </button>
              <button
                type="button"
                onClick={cycleCamera}
                className="btn btn-secondary"
                style={{ padding: '0.6rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title="Switch Camera"
              >
                <RotateCw size={16} />
              </button>
              <button onClick={stopCamera} className="btn btn-danger" style={{ padding: '0.6rem 1.25rem' }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Reposition & Crop Editor Modal */}
      {isEditingImage && sourceImage && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.95)', zIndex: 1000,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', padding: '1.5rem', textAlign: 'center' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              <Crop size={20} />
              Reposition & Crop Photo
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
              Drag to reposition and use the slider to adjust zoom levels.
            </p>

            {/* Cropping Viewport */}
            <div 
              style={{
                position: 'relative', width: '300px', height: '300px',
                background: '#0a0f1d', border: '1px solid var(--border-color)',
                borderRadius: '8px', overflow: 'hidden', margin: '0 auto 1.5rem',
                cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none'
              }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleMouseUp}
            >
              {/* Image element scaled by zoom and offset */}
              <img
                src={sourceImage}
                alt="Source preview"
                draggable={false}
                style={{
                  position: 'absolute',
                  transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  maxHeight: '100%',
                  maxWidth: '100%',
                  top: 0, left: 0, right: 0, bottom: 0,
                  margin: 'auto',
                  pointerEvents: 'none',
                  objectFit: 'contain'
                }}
              />

              {/* Square Bounding Box Overlay */}
              <div style={{
                position: 'absolute', top: '25px', left: '25px',
                width: '250px', height: '250px',
                border: '2px dashed var(--color-primary)',
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.6)',
                pointerEvents: 'none',
                borderRadius: '4px'
              }} />
            </div>

            {/* Zoom Slider Control */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', padding: '0 0.5rem' }}>
              <ZoomIn size={14} style={{ color: 'var(--text-secondary)' }} />
              <input
                type="range"
                min="1"
                max="4"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                style={{ flex: 1, accentColor: 'var(--color-primary)', height: '4px', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', minWidth: '35px' }}>
                {Math.round(zoom * 100)}%
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button onClick={applyCrop} className="btn btn-primary" style={{ padding: '0.6rem 1.25rem' }}>
                Apply Crop
              </button>
              <button 
                onClick={() => {
                  setIsEditingImage(false);
                  setSourceImage(null);
                }} 
                className="btn btn-danger" 
                style={{ padding: '0.6rem 1.25rem' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface MapPickerProps {
  onLocationSelect?: (lat: number, lng: number) => void;
  center?: [number, number];
  zoom?: number;
  interactive?: boolean;
  selectedPosition?: [number, number] | null;
  markers?: Array<{
    lat: number;
    lng: number;
    title?: string;
    category?: string;
    urgency?: string;
  }>;
}

export default function MapPicker({
  onLocationSelect,
  center = [12.9716, 77.5946], // Bangalore default
  zoom = 13,
  interactive = true,
  selectedPosition = null,
  markers = []
}: MapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const selectedMarkerRef = useRef<L.Marker | null>(null);
  const clusterMarkersRef = useRef<L.Marker[]>([]);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Create Map
    const map = L.map(mapContainerRef.current).setView(center, zoom);
    mapRef.current = map;

    // OpenStreetMap tile layer (dark themed via index.css styling of .leaflet-tile)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    // Custom marker icon (glowing pin)
    const createMarkerIcon = (colorVar = 'var(--color-primary)') => {
      return L.divIcon({
        html: `<div style="
          background-color: ${colorVar}; 
          width: 16px; 
          height: 16px; 
          border-radius: 50%; 
          border: 2px solid white; 
          box-shadow: 0 0 12px ${colorVar};
          transform-origin: center;
        "></div>`,
        className: 'custom-leaflet-marker',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });
    };

    // If interactive, listen for map clicks to place a pin
    if (interactive && onLocationSelect) {
      map.on('click', (e) => {
        const { lat, lng } = e.latlng;

        if (selectedMarkerRef.current) {
          selectedMarkerRef.current.setLatLng(e.latlng);
        } else {
          selectedMarkerRef.current = L.marker(e.latlng, {
            icon: createMarkerIcon('var(--color-secondary)')
          }).addTo(map);
        }

        onLocationSelect(lat, lng);
      });
    }

    // Clean up
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        selectedMarkerRef.current = null;
      }
    };
  }, []);

  // Update center if it changes externally
  useEffect(() => {
    if (mapRef.current && center) {
      mapRef.current.setView(center, mapRef.current.getZoom());
    }
  }, [center]);

  // Update selected marker if provided externally
  useEffect(() => {
    if (mapRef.current && selectedPosition) {
      if (selectedMarkerRef.current) {
        selectedMarkerRef.current.setLatLng(selectedPosition);
      } else {
        selectedMarkerRef.current = L.marker(selectedPosition, {
          icon: L.divIcon({
            html: `<div style="
              background-color: var(--color-secondary); 
              width: 16px; 
              height: 16px; 
              border-radius: 50%; 
              border: 2px solid white; 
              box-shadow: 0 0 12px var(--color-secondary);
              transform-origin: center;
            "></div>`,
            className: 'custom-leaflet-marker',
            iconSize: [16, 16],
            iconAnchor: [8, 8]
          })
        }).addTo(mapRef.current);
      }
      mapRef.current.setView(selectedPosition, 16);
    }
  }, [selectedPosition]);

  // Handle external markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove old markers
    clusterMarkersRef.current.forEach(m => m.remove());
    clusterMarkersRef.current = [];

    // Helper to get urgency color
    const getUrgencyColor = (urgency?: string) => {
      switch (urgency?.toLowerCase()) {
        case 'critical': return '#ef4444';
        case 'high': return '#f59e0b';
        case 'medium': return '#3b82f6';
        case 'low': return '#10b981';
        default: return 'var(--color-primary)';
      }
    };

    // Custom marker icon (glowing pin)
    const createMarkerIcon = (color: string) => {
      return L.divIcon({
        html: `<div style="
          background-color: ${color}; 
          width: 16px; 
          height: 16px; 
          border-radius: 50%; 
          border: 2px solid white; 
          box-shadow: 0 0 12px ${color};
        "></div>`,
        className: 'custom-leaflet-marker',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });
    };

    // Draw new markers
    markers.forEach(m => {
      const color = getUrgencyColor(m.urgency);
      const marker = L.marker([m.lat, m.lng], {
        icon: createMarkerIcon(color)
      }).addTo(map);

      if (m.title) {
        marker.bindPopup(`
          <div style="font-family: sans-serif; font-size: 13px;">
            <b style="color: var(--text-primary);">${m.title}</b><br/>
            <span style="color: var(--text-secondary);">${m.category || ''}</span><br/>
            <span class="badge" style="
              margin-top: 5px; 
              display: inline-block;
              font-size: 10px; 
              padding: 2px 6px; 
              border-radius: 4px; 
              background: ${color}22; 
              color: ${color}; 
              border: 1px solid ${color}44;
            ">${m.urgency || 'medium'}</span>
          </div>
        `);
      }

      clusterMarkersRef.current.push(marker);
    });

    if (markers.length > 0) {
      const bounds = L.latLngBounds(markers.map(m => [m.lat, m.lng]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }, [markers]);

  return (
    <div 
      ref={mapContainerRef} 
      className="map-container"
      style={{ height: '100%', minHeight: '300px' }}
    />
  );
}

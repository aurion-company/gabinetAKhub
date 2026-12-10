'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, ExternalLink } from 'lucide-react';

export default function DemandLocationMap({ lat, lng, address = '', mapsUrl = '' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || lat == null || lng == null) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'ak-demand-pin-icon',
      html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#16A34A;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,0.45);"></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28]
    });

    const marker = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
    if (address) {
      marker.bindPopup(`<strong>Local da Demanda</strong><br/>${address}`);
    }

    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
    };
  }, [lat, lng, address]);

  const resolvedMapsUrl = mapsUrl || `https://maps.google.com/?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;

  return (
    <div style={{ border: '1px solid #334155', borderRadius: 12, overflow: 'hidden', background: '#0B1120' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '7px 10px',
          background: '#111B2E',
          borderBottom: '1px solid #1E293B',
          fontSize: '0.75rem'
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#4ADE80', fontWeight: 700 }}>
          <MapPin size={13} /> Localização Exata da Demanda
        </span>
        <a
          href={resolvedMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: '#93C5FD',
            textDecoration: 'none',
            fontWeight: 700
          }}
        >
          Abrir no Google Maps <ExternalLink size={12} />
        </a>
      </div>

      <div ref={containerRef} style={{ width: '100%', height: 210 }} />

      {address && (
        <div style={{ padding: '7px 10px', fontSize: '0.76rem', color: '#CBD5E1', borderTop: '1px solid #1E293B' }}>
          {address}
        </div>
      )}
    </div>
  );
}

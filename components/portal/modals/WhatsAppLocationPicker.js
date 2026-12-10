'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Crosshair, Search, Loader2, Check, X } from 'lucide-react';

const DEFAULT_DF_CENTER = { lat: -15.793889, lng: -47.882778 };

export default function WhatsAppLocationPicker({
  isOpen,
  onClose,
  onConfirm,
  initialCoords = null,
  initialQuery = ''
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const debounceRef = useRef(null);

  const [center, setCenter] = useState(initialCoords || DEFAULT_DF_CENTER);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [resolving, setResolving] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  const reverseGeocode = useCallback(async (lat, lng) => {
    setResolving(true);
    try {
      const res = await fetch(`/api/public/geocode?lat=${lat}&lng=${lng}`);
      const data = await res.json();
      if (res.ok && data.address) {
        setResolvedAddress(data.address);
        setMapsUrl(data.mapsUrl || `https://maps.google.com/?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`);
      } else {
        setResolvedAddress(`Coordenadas: ${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`);
        setMapsUrl(`https://maps.google.com/?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`);
      }
    } catch {
      setResolvedAddress(`Coordenadas: ${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`);
      setMapsUrl(`https://maps.google.com/?q=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`);
    } finally {
      setResolving(false);
    }
  }, []);

  const moveMapTo = useCallback(
    (lat, lng, zoom = 17) => {
      const latN = Number(lat);
      const lngN = Number(lng);
      setCenter({ lat: latN, lng: lngN });
      if (mapRef.current) {
        mapRef.current.setView([latN, lngN], zoom, { animate: true });
      }
      reverseGeocode(latN, lngN);
    },
    [reverseGeocode]
  );

  const requestLiveGps = useCallback(
    (silent = false) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        if (!silent) setGpsStatus('GPS indisponível neste navegador. Arraste o mapa ou busque o endereço.');
        return;
      }
      setLocatingGps(true);
      setGpsStatus('');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocatingGps(false);
          moveMapTo(pos.coords.latitude, pos.coords.longitude, 17);
        },
        () => {
          setLocatingGps(false);
          if (!silent) {
            setGpsStatus('Permissão de GPS negada. Arraste o pino no mapa ou digite a quadra/rua acima.');
          }
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    },
    [moveMapTo]
  );

  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    const start = initialCoords || DEFAULT_DF_CENTER;
    const map = L.map(mapContainerRef.current, {
      center: [start.lat, start.lng],
      zoom: initialCoords ? 17 : 13,
      zoomControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19
    }).addTo(map);

    map.on('moveend', () => {
      const c = map.getCenter();
      setCenter({ lat: c.lat, lng: c.lng });
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        reverseGeocode(c.lat, c.lng);
      }, 350);
    });

    map.on('click', (e) => {
      map.panTo(e.latlng, { animate: true });
    });

    mapRef.current = map;

    // Garante cálculo correto do tamanho do mapa dentro da modal
    setTimeout(() => {
      map.invalidateSize();
    }, 120);

    // Tenta localizar em tempo real ao abrir (como o WhatsApp)
    if (initialCoords) {
      reverseGeocode(initialCoords.lat, initialCoords.lng);
    } else {
      reverseGeocode(start.lat, start.lng);
      requestLiveGps(true);
    }

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      map.remove();
      mapRef.current = null;
    };
  }, [isOpen, initialCoords, reverseGeocode, requestLiveGps]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (searchText.trim().length < 3) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/public/geocode?q=${encodeURIComponent(searchText.trim())}`);
      const data = await res.json();
      setSearchResults(Array.isArray(data.results) ? data.results : []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 34, 78, 0.62)',
        backdropFilter: 'blur(4px)',
        zIndex: 160,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0.85rem'
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 560,
          background: '#FFFFFF',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 25px 65px rgba(10, 34, 78, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header estilo WhatsApp */}
        <div
          style={{
            background: '#0A224E',
            color: '#FFFFFF',
            padding: '0.9rem 1.15rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MapPin size={18} color="#4ADE80" />
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>Selecionar Localização</div>
              <div style={{ fontSize: '0.72rem', color: '#CBD5E1' }}>
                Arraste o mapa ou toque no ponto exato do problema
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.12)',
              border: 'none',
              color: '#FFFFFF',
              width: 32,
              height: 32,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Barra de busca de endereço */}
        <form
          onSubmit={handleSearch}
          style={{
            padding: '0.65rem 0.9rem',
            background: '#F8FAFC',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            gap: 6,
            position: 'relative'
          }}
        >
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={initialQuery ? `Buscar em ${initialQuery} (ex: QNM 18, Rua...)` : 'Buscar rua, quadra ou local no DF...'}
            style={{
              flex: 1,
              border: '1px solid #CBD5E1',
              borderRadius: 10,
              padding: '0.5rem 0.75rem',
              fontSize: '0.84rem',
              color: '#0A224E',
              outline: 'none'
            }}
          />
          <button
            type="submit"
            disabled={searching}
            style={{
              background: '#0052CC',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 10,
              padding: '0 0.9rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5
            }}
          >
            {searching ? <Loader2 size={14} /> : <Search size={14} />}
            Buscar
          </button>
        </form>

        {/* Sugestões de busca */}
        {searchResults.length > 0 && (
          <div
            style={{
              maxHeight: 150,
              overflowY: 'auto',
              background: '#FFFFFF',
              borderBottom: '1px solid #E2E8F0'
            }}
          >
            {searchResults.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  moveMapTo(item.lat, item.lng, 17);
                  setSearchResults([]);
                  setSearchText('');
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '0.55rem 0.9rem',
                  border: 'none',
                  borderBottom: '1px solid #F1F5F9',
                  background: '#FFFFFF',
                  color: '#0A224E',
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <MapPin size={13} color="#0052CC" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.address}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Mapa Interativo com Pino Central Fixo (igual WhatsApp) */}
        <div style={{ position: 'relative', width: '100%', height: 310, background: '#E2E8F0' }}>
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

          {/* Pino central fixo */}
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -100%)',
              zIndex: 500,
              pointerEvents: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}
          >
            <div
              style={{
                background: '#16A34A',
                color: '#FFFFFF',
                width: 38,
                height: 38,
                borderRadius: '50% 50% 50% 0',
                transform: 'rotate(-45deg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
                border: '3px solid #FFFFFF'
              }}
            >
              <MapPin size={18} style={{ transform: 'rotate(45deg)' }} />
            </div>
            <div
              style={{
                width: 10,
                height: 4,
                borderRadius: '50%',
                background: 'rgba(0,0,0,0.35)',
                marginTop: 2
              }}
            />
          </div>

          {/* Botão flutuante GPS em tempo real */}
          <button
            type="button"
            onClick={() => requestLiveGps(false)}
            disabled={locatingGps}
            title="Usar minha localização atual"
            style={{
              position: 'absolute',
              right: 12,
              bottom: 14,
              zIndex: 500,
              background: '#FFFFFF',
              color: '#0A224E',
              border: '1px solid #CBD5E1',
              borderRadius: 999,
              padding: '0.5rem 0.85rem',
              fontSize: '0.76rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 4px 14px rgba(0,0,0,0.2)',
              cursor: 'pointer'
            }}
          >
            {locatingGps ? <Loader2 size={15} /> : <Crosshair size={15} color="#0052CC" />}
            <span>{locatingGps ? 'Localizando...' : 'Minha localização atual'}</span>
          </button>
        </div>

        {/* Rodapé com endereço resolvido automaticamente + Confirmar */}
        <div style={{ padding: '0.95rem 1.15rem', background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {gpsStatus && (
            <div style={{ fontSize: '0.75rem', color: '#B45309', background: '#FEF3C7', padding: '0.45rem 0.7rem', borderRadius: 8 }}>
              {gpsStatus}
            </div>
          )}

          <div
            style={{
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: 12,
              padding: '0.65rem 0.85rem'
            }}
          >
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: 3 }}>
              Endereço detectado no pino:
            </div>
            <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0A224E', lineHeight: 1.4 }}>
              {resolving ? 'Obtendo endereço exato...' : resolvedAddress || 'Mova o mapa para selecionar o local'}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: 3, fontFamily: 'monospace' }}>
              GPS: {center.lat.toFixed(6)}, {center.lng.toFixed(6)}
            </div>
          </div>

          <button
            type="button"
            disabled={resolving}
            onClick={() =>
              onConfirm({
                address: resolvedAddress || `${center.lat.toFixed(6)}, ${center.lng.toFixed(6)}`,
                lat: center.lat,
                lng: center.lng,
                mapsUrl: mapsUrl || `https://maps.google.com/?q=${center.lat.toFixed(6)},${center.lng.toFixed(6)}`
              })
            }
            style={{
              width: '100%',
              background: '#16A34A',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 999,
              padding: '0.82rem 1rem',
              fontSize: '0.9rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              cursor: 'pointer'
            }}
          >
            <Check size={17} />
            <span>Confirmar esta localização</span>
          </button>
        </div>
      </div>
    </div>
  );
}

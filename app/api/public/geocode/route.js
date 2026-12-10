import { NextResponse } from 'next/server';

const NOMINATIM_HEADERS = {
  'User-Agent': 'GabinetAK-HUB/3.0 (contato@gabinetak.df.gov.br)',
  'Accept-Language': 'pt-BR,pt;q=0.9'
};

function formatBrAddress(data, lat, lng) {
  const addr = data?.address || {};
  const parts = [];
  const street = addr.road || addr.pedestrian || addr.footway || addr.path || addr.residential || '';
  const houseNumber = addr.house_number || '';
  if (street) {
    parts.push(houseNumber ? `${street}, ${houseNumber}` : street);
  }
  const area = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || '';
  if (area && !parts.includes(area)) parts.push(area);
  const city = addr.city || addr.town || addr.village || addr.municipality || 'Brasília';
  if (city && !parts.includes(city)) parts.push(city);
  if (addr.state_code || addr.state) {
    parts.push(addr.state === 'Distrito Federal' ? 'DF' : addr.state_code || addr.state);
  }
  if (addr.postcode) parts.push(`CEP ${addr.postcode}`);

  if (parts.length > 0) return parts.join(' - ');
  if (data?.display_name) return data.display_name;
  return `Coordenadas: ${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = searchParams.get('lat');
    const lng = searchParams.get('lng');
    const q = searchParams.get('q');

    if (q && q.trim().length >= 3) {
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&countrycodes=br&q=${encodeURIComponent(
        `${q.trim()}, Distrito Federal, Brasil`
      )}`;
      const res = await fetch(searchUrl, { headers: NOMINATIM_HEADERS, cache: 'no-store' });
      if (!res.ok) {
        return NextResponse.json({ results: [] });
      }
      const items = await res.json();
      const results = (Array.isArray(items) ? items : []).map((item) => ({
        lat: Number(item.lat),
        lng: Number(item.lon),
        address: formatBrAddress(item, item.lat, item.lon),
        displayName: item.display_name,
        mapsUrl: `https://maps.google.com/?q=${Number(item.lat).toFixed(6)},${Number(item.lon).toFixed(6)}`
      }));
      return NextResponse.json({ success: true, results });
    }

    if (lat && lng) {
      const latNum = Number(lat);
      const lngNum = Number(lng);
      if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
        return NextResponse.json({ error: 'Coordenadas inválidas.' }, { status: 400 });
      }

      const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&zoom=18&lat=${latNum}&lon=${lngNum}`;
      const res = await fetch(revUrl, { headers: NOMINATIM_HEADERS, cache: 'no-store' });
      const data = res.ok ? await res.json() : null;
      const address = formatBrAddress(data, latNum, lngNum);

      return NextResponse.json({
        success: true,
        lat: latNum,
        lng: lngNum,
        address,
        mapsUrl: `https://maps.google.com/?q=${latNum.toFixed(6)},${lngNum.toFixed(6)}`
      });
    }

    return NextResponse.json({ error: 'Informe lat/lng ou q.' }, { status: 400 });
  } catch (err) {
    console.error('[GET /api/public/geocode] erro:', err);
    return NextResponse.json({ error: 'Falha ao consultar endereço.' }, { status: 500 });
  }
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import { filterNepalLocations } from '../../data/nepalLocations';

const LEAFLET_CSS_ID = 'leaflet-css-cdn';
const LEAFLET_SCRIPT_ID = 'leaflet-js-cdn';
const DEFAULT_CENTER = [28.3949, 84.1240];

const ensureLeaflet = () => {
  return new Promise((resolve, reject) => {
    if (window.L) {
      resolve(window.L);
      return;
    }

    if (!document.getElementById(LEAFLET_CSS_ID)) {
      const link = document.createElement('link');
      link.id = LEAFLET_CSS_ID;
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const existingScript = document.getElementById(LEAFLET_SCRIPT_ID);
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.L), { once: true });
      existingScript.addEventListener('error', () => reject(new Error('Leaflet failed to load')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = LEAFLET_SCRIPT_ID;
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error('Leaflet failed to load'));
    document.body.appendChild(script);
  });
};

export default function NepalLocationPicker({
  label = 'Pickup Location',
  value,
  onChange,
  placeholder = 'Search a place in Nepal or drop a pin on the map...',
  helper = 'Type a Nepal place name or click the map to set a pin.',
  compact = false
}) {
  const [query, setQuery] = useState(value || '');
  const [mapReady, setMapReady] = useState(false);
  const [loadingMap, setLoadingMap] = useState(true);
  const [mapError, setMapError] = useState('');
  const [coords, setCoords] = useState(null);
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  const suggestions = useMemo(() => filterNepalLocations(query), [query]);

  useEffect(() => {
    let mounted = true;

    const initMap = async () => {
      try {
        const L = await ensureLeaflet();
        if (!mounted || !mapRef.current || mapInstanceRef.current) return;

        const map = L.map(mapRef.current, {
          center: DEFAULT_CENTER,
          zoom: 7,
          scrollWheelZoom: false
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        map.on('click', async (event) => {
          const { lat, lng } = event.latlng;
          setCoords({ lat, lng });

          if (!markerRef.current) {
            markerRef.current = L.marker([lat, lng]).addTo(map);
          } else {
            markerRef.current.setLatLng([lat, lng]);
          }

          try {
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=en`);
            const data = await response.json();
            const placeName = data.display_name ? `${data.display_name} (Pinned on map)` : `${lat.toFixed(5)}, ${lng.toFixed(5)} (Pinned on map)`;
            setQuery(placeName);
            onChange?.(placeName);
          } catch (_error) {
            const fallback = `${lat.toFixed(5)}, ${lng.toFixed(5)} (Pinned on map)`;
            setQuery(fallback);
            onChange?.(fallback);
          }
        });

        mapInstanceRef.current = map;
        setMapReady(true);
      } catch (_error) {
        if (mounted) {
          setMapError('Map picker is unavailable right now. You can still type a pickup place.');
        }
      } finally {
        if (mounted) {
          setLoadingMap(false);
        }
      }
    };

    initMap();

    return () => {
      mounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [onChange]);

  const handleInputChange = (nextValue) => {
    setQuery(nextValue);
    onChange?.(nextValue);
  };

  return (
    <div className="space-y-3 md:col-span-2">
      <div>
        <span className="mb-2 block text-sm font-semibold text-slate-700">{label}</span>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            list="nepal-pickup-suggestions"
            value={query}
            onChange={(event) => handleInputChange(event.target.value)}
            placeholder={placeholder}
            className="w-full rounded-2xl border border-slate-200 px-11 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <datalist id="nepal-pickup-suggestions">
            {suggestions.map((place) => (
              <option key={place} value={place} />
            ))}
          </datalist>
        </div>
        <p className="mt-2 text-xs text-slate-500">{helper}</p>
      </div>

      <div className={`overflow-hidden rounded-[24px] border border-slate-200 bg-slate-50 ${compact ? '' : 'shadow-sm'}`}>
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <MapPin className="h-4 w-4 text-blue-600" />
            Map Pickup Picker
          </div>
          {coords ? <div className="text-xs text-slate-500">{coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}</div> : null}
        </div>

        {loadingMap ? (
          <div className="flex h-56 items-center justify-center bg-slate-50 text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading map...
          </div>
        ) : mapError ? (
          <div className="flex h-56 items-center justify-center px-6 text-center text-sm text-slate-500">
            {mapError}
          </div>
        ) : (
          <div ref={mapRef} className="h-56 w-full" />
        )}

        {mapReady ? (
          <div className="border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
            Click anywhere in Nepal to drop a pickup pin. You can still edit the place text above.
          </div>
        ) : null}
      </div>
    </div>
  );
}

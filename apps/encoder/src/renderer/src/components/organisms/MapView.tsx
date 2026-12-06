import { useEffect, useRef, useState } from 'react';
import { addProtocol, AttributionControl, Map as MapLibre, ScaleControl, setWorkerUrl } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { DEMO_CENTER, MAP_BBOX } from '../../domain/region';
import { buildStyle, mapAvailable } from '../../map/style';
import { Icon } from '../atoms/Icon';

let protocolRegistered = false;
function ensureProtocol() {
  if (protocolRegistered) return;
  // MapLibre cannot locate its worker when the page is served from file:// (packaged app).
  setWorkerUrl(new URL(mapWorkerUrl, document.baseURI).href);
  addProtocol('pmtiles', new Protocol().tile);
  protocolRegistered = true;
}

export function MapView({ children }: { children?: React.ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const [missing, setMissing] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    ensureProtocol();
    void mapAvailable().then((ok) => {
      if (cancelled || !container.current) return;
      if (!ok) {
        setMissing(true);
        return;
      }
      const [w, s, e, n] = MAP_BBOX;
      const map = new MapLibre({
        container: container.current,
        style: buildStyle(),
        center: [DEMO_CENTER.lon, DEMO_CENTER.lat],
        zoom: 13,
        minZoom: 9,
        maxZoom: 18,
        maxBounds: [
          [w - 0.1, s - 0.05],
          [e + 0.1, n + 0.05],
        ],
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
      map.addControl(new AttributionControl({ compact: false }), 'bottom-left');
      map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left');
      map.touchZoomRotate.disableRotation();
      mapRef.current = map;
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  const runSearch = () => {
    const map = mapRef.current;
    const q = search.trim().toLowerCase();
    if (!map || !q) return;
    for (const layer of ['roads', 'places', 'pois']) {
      const hit = map
        .querySourceFeatures('protomaps', { sourceLayer: layer })
        .find((f) => String(f.properties['name'] ?? '').toLowerCase().includes(q));
      if (hit) {
        const g = hit.geometry;
        const coord = g.type === 'Point' ? g.coordinates : g.type === 'LineString' ? g.coordinates[Math.floor(g.coordinates.length / 2)] : null;
        if (coord) map.flyTo({ center: coord as [number, number], zoom: 16 });
        return;
      }
    }
  };

  return (
    <div className="map-area">
      <div ref={container} className="map" />
      {missing ? (
        <div className="map-missing">
          <div className="map-missing-card">
            <h2 className="section-title">Brak mapy offline</h2>
            <p className="section-sub">
              Mapa wektorowa nie jest jeszcze pobrana. Uruchom raz z katalogu repo (potrzebny internet), potem uruchom konsolę ponownie:
            </p>
            <code>npm run map:warsaw -w @fala/encoder</code>
          </div>
        </div>
      ) : (
        <>
          <label className="map-search">
            <Icon name="search" size={18} />
            <span hidden>Szukaj</span>
            <input
              type="search"
              placeholder="Szukaj ulicy albo miejsca"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            />
          </label>
          <div className="map-zoom">
            <button type="button" aria-label="Przybliż" onClick={() => mapRef.current?.zoomIn()}>
              <Icon name="plus" size={18} />
            </button>
            <hr />
            <button type="button" aria-label="Oddal" onClick={() => mapRef.current?.zoomOut()}>
              <Icon name="minus" size={18} />
            </button>
          </div>
        </>
      )}
      {children}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  addProtocol,
  AttributionControl,
  Map as MapLibre,
  Marker,
  ScaleControl,
  setWorkerUrl,
  type MapMouseEvent,
} from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { PointKind } from '@fala/tokens';
import type { LatLon } from '../../domain/state';
import { DEMO_REGION } from '../../domain/region';
import { buildStyle, mapAvailable } from '../../map/style';
import { MapPin, type PinVariant } from '../molecules/MapPin';
import { PIN_DRAG_TYPE } from '../molecules/PinCard';
import { Icon } from '../atoms/Icon';

let protocolRegistered = false;
function ensureProtocol() {
  if (protocolRegistered) return;
  // MapLibre cannot locate its worker when the page is served from file:// (packaged app).
  setWorkerUrl(new URL(mapWorkerUrl, document.baseURI).href);
  addProtocol('pmtiles', new Protocol().tile);
  protocolRegistered = true;
}

export type MapPinData = { id: string; kind: PointKind; position: LatLon; variant: PinVariant };

type Props = {
  pins: MapPinData[];
  showInactive: boolean;
  showStreetNames: boolean;
  picking?: boolean;
  focus?: LatLon | null;
  onPick?: (p: LatLon) => void;
  onDrop?: (kind: PointKind, p: LatLon) => void;
  onPinClick?: (id: string) => void;
  children?: React.ReactNode;
};

const toLngLat = (p: LatLon): [number, number] => [p.lon, p.lat];

export function MapView(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const markers = useRef<{ marker: Marker; root: Root }[]>([]);
  const latest = useRef(props);
  latest.current = props;
  const [ready, setReady] = useState(false);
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
      const [w, s, e, n] = DEMO_REGION.bbox;
      const map = new MapLibre({
        container: container.current,
        style: buildStyle(),
        center: toLngLat(DEMO_REGION.center),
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
      map.on('load', () => {
        setReady(true);
      });
      map.on('click', (e: MapMouseEvent) => {
        const p = latest.current;
        if (p.picking) p.onPick?.({ lat: e.lngLat.lat, lon: e.lngLat.lng });
      });
      mapRef.current = map;
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const m of markers.current) {
      m.marker.remove();
      queueMicrotask(() => m.root.unmount());
    }
    markers.current = props.pins
      .filter((p) => props.showInactive || p.variant !== 'inactive')
      .map((pin) => {
        const el = document.createElement('div');
        const root = createRoot(el);
        root.render(<MapPin kind={pin.kind} variant={pin.variant} />);
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          latest.current.onPinClick?.(pin.id);
        });
        const marker = new Marker({ element: el, anchor: 'bottom' }).setLngLat(toLngLat(pin.position)).addTo(map);
        return { marker, root };
      });
  }, [props.pins, props.showInactive, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const layer of map.getStyle().layers) {
      if (layer.type === 'symbol' && layer.id.startsWith('roads')) {
        map.setLayoutProperty(layer.id, 'visibility', props.showStreetNames ? 'visible' : 'none');
      }
    }
  }, [props.showStreetNames, ready]);

  useEffect(() => {
    if (props.focus && mapRef.current) mapRef.current.flyTo({ center: toLngLat(props.focus), zoom: Math.max(mapRef.current.getZoom(), 15) });
  }, [props.focus]);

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
    <div
      className="map-area"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(PIN_DRAG_TYPE)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(e) => {
        const kind = e.dataTransfer.getData(PIN_DRAG_TYPE) as PointKind;
        const map = mapRef.current;
        if (!kind || !map) return;
        e.preventDefault();
        const rect = map.getCanvasContainer().getBoundingClientRect();
        const ll = map.unproject([e.clientX - rect.left, e.clientY - rect.top]);
        props.onDrop?.(kind, { lat: ll.lat, lon: ll.lng });
      }}
    >
      <div ref={container} className={`map ${props.picking ? 'picking' : ''}`} />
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
      {props.children}
    </div>
  );
}

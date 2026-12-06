import { layers, namedFlavor, type Flavor } from '@protomaps/basemaps';
import type { StyleSpecification } from 'maplibre-gl';
import { colors } from '@fala/tokens';

export const MAP_BASE = 'fala://map';
export const MAP_ARCHIVE = `${MAP_BASE}/region.pmtiles`;

const flavor: Flavor = {
  ...namedFlavor('dark'),
  background: colors.mapBg,
  earth: colors.mapBg,
  water: '#0E2233',
  buildings: '#1F2A32',
};

export function buildStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: `${MAP_BASE}/fonts/{fontstack}/{range}.pbf`,
    sprite: `${MAP_BASE}/sprites/v4/dark`,
    sources: {
      protomaps: {
        type: 'vector',
        url: `pmtiles://${MAP_ARCHIVE}`,
        attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    },
    layers: layers('protomaps', flavor, { lang: 'pl' }),
  } as StyleSpecification;
}

export async function mapAvailable(): Promise<boolean> {
  try {
    const res = await fetch(MAP_ARCHIVE, { headers: { Range: 'bytes=0-15' } });
    return res.ok;
  } catch {
    return false;
  }
}

import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { mapColors } from './tokens';

const SOURCE = 'protomaps';

export function buildMapStyle(tilesUrl: string): StyleSpecification {
  return {
    version: 8,
    sources: {
      [SOURCE]: {
        type: 'vector',
        url: tilesUrl,
        attribution: '© OpenStreetMap',
      },
    },
    layers: [
      { id: 'void', type: 'background', paint: { 'background-color': mapColors.void } },
      {
        id: 'earth',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'earth',
        paint: { 'fill-color': mapColors.land },
      },
      {
        id: 'landuse-park',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'landuse',
        filter: ['in', ['get', 'kind'], ['literal', ['park', 'forest', 'wood', 'grass', 'cemetery', 'garden', 'nature_reserve', 'meadow', 'allotments']]],
        paint: { 'fill-color': mapColors.park },
      },
      {
        id: 'landuse-other',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'landuse',
        filter: ['!', ['in', ['get', 'kind'], ['literal', ['park', 'forest', 'wood', 'grass', 'cemetery', 'garden', 'nature_reserve', 'meadow', 'allotments']]]],
        paint: { 'fill-color': mapColors.landAlt },
      },
      {
        id: 'water',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'water',
        paint: { 'fill-color': mapColors.water, 'fill-outline-color': mapColors.waterEdge },
      },
      {
        id: 'buildings',
        type: 'fill',
        source: SOURCE,
        'source-layer': 'buildings',
        minzoom: 14,
        paint: { 'fill-color': mapColors.building },
      },
      {
        id: 'roads-minor',
        type: 'line',
        source: SOURCE,
        'source-layer': 'roads',
        filter: ['in', ['get', 'kind'], ['literal', ['minor_road', 'path', 'other']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': mapColors.road,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 0.5, 16, 4, 18, 10],
        },
      },
      {
        id: 'roads-major',
        type: 'line',
        source: SOURCE,
        'source-layer': 'roads',
        filter: ['in', ['get', 'kind'], ['literal', ['highway', 'major_road']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': mapColors.roadMajor,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, 1, 16, 8, 18, 18],
        },
      },
      {
        id: 'boundaries',
        type: 'line',
        source: SOURCE,
        'source-layer': 'boundaries',
        paint: { 'line-color': mapColors.boundary, 'line-dasharray': [3, 2], 'line-width': 1 },
      },
    ],
  };
}

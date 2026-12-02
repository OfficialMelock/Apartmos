/**
 * ============================================================================
 * Apartmos — Open-Source 3D-Karten-Engine ()
 * ============================================================================
 * Copyright (c) 2026 OfficialMelock
 * Publisher: OfficialMelock
 *
 * Basis:
 * - MapLibre GL JS v6 (Open Source, BSD-3, kein API-Key nötig)
 * - OpenFreeMap Vektorkarten (OpenStreetMap-Daten, 100 % kostenlos & ohne Key)
 * ============================================================================
 */

import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerCode from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';

// MapLibre v6 Web Worker als explizite JavaScript-Blob-URL registrieren
// (garantiert 100 % Funktion unter Electron file://)
let workerRegistered = false;
export function ensureMapLibreWorker(): void {
  if (workerRegistered) return;
  workerRegistered = true;
  const blobUrl = URL.createObjectURL(
    new Blob([workerCode], { type: 'application/javascript' })
  );
  setWorkerUrl(blobUrl);
}

/** Kostenlose OpenFreeMap Style-URLs — KEIN API-Key erforderlich! */
export const OPENFREEMAP_STYLES = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

/** Erzeugt ein GeoJSON-Kreispolygon für Radius-Anzeigen (z. B. Max. Arbeitsweg) */
export function createGeoCircle(
  centerLng: number,
  centerLat: number,
  radiusKm: number,
  steps = 64
) {
  const coords: [number, number][] = [];
  const earthRadiusKm = 6371;
  const latRad = (centerLat * Math.PI) / 180;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const dLat = (radiusKm / earthRadiusKm) * Math.cos(angle);
    const dLng = (radiusKm / (earthRadiusKm * Math.cos(latRad))) * Math.sin(angle);
    coords.push([
      centerLng + (dLng * 180) / Math.PI,
      centerLat + (dLat * 180) / Math.PI,
    ]);
  }
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'Polygon' as const,
      coordinates: [coords],
    },
  };
}

/** Aktiviert dezente 3D-Gebäude-Extrusionen auf dem OpenFreeMap-Vektor-Layer */
export function enable3DBuildingsLayer(map: MapLibreMap, theme: 'dark' | 'light'): void {
  try {
    if (map.getLayer('apartmos-3d-buildings')) return;
    const style = map.getStyle();
    if (!style?.sources || !style.layers) return;

    // OpenFreeMap nutzt die Vektorquelle "openmaptiles" mit source-layer "building"
    const sourceId = Object.keys(style.sources).find(
      (k) => k === 'openmaptiles' || style.sources[k]?.type === 'vector'
    );
    if (!sourceId) return;

    const firstLabelLayer = style.layers.find(
      (l) => l.type === 'symbol' && (l.layout as Record<string, unknown> | undefined)?.['text-field']
    );

    map.addLayer(
      {
        id: 'apartmos-3d-buildings',
        source: sourceId,
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 13.5,
        paint: {
          'fill-extrusion-color': theme === 'dark' ? '#1e2c4a' : '#d5dce8',
          'fill-extrusion-height': [
            'coalesce',
            ['get', 'render_height'],
            ['get', 'height'],
            12,
          ],
          'fill-extrusion-base': [
            'coalesce',
            ['get', 'render_min_height'],
            ['get', 'min_height'],
            0,
          ],
          'fill-extrusion-opacity': theme === 'dark' ? 0.68 : 0.6,
        },
      },
      firstLabelLayer?.id
    );
  } catch {
    // Falls Vektorquelle im aktuellen Style anders heißt, einfach 2D-Gebäude nutzen
  }
}

export {
  AttributionControl,
  LngLatBounds,
  MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  type GeoJSONSource,
};

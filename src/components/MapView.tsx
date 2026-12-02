import React, { useEffect, useRef, useState } from 'react';
import { Box, Crosshair } from 'lucide-react';
import { ApartmentListing, CostcoWarehouse, GeoPoint, Supermarket } from '../../shared/types';
import { formatMoney, haversineKm } from '../utils/format';
import {
  AttributionControl,
  createGeoCircle,
  enable3DBuildingsLayer,
  ensureMapLibreWorker,
  MapLibreMap,
  Marker,
  NavigationControl,
  OPENFREEMAP_STYLES,
  Popup,
  ScaleControl,
  type GeoJSONSource,
} from '../map/apartmosMapEngine';

interface MapViewProps {
  listings: ApartmentListing[];
  cityCenter: GeoPoint;
  workplace: GeoPoint | null;
  costcos: CostcoWarehouse[];
  supermarkets: Supermarket[];
  showCostco: boolean;
  showSupermarketsOnMap: boolean;
  favorites: Set<string>;
  hoveredId: string | null;
  maxWorkKm: number;
  theme: 'dark' | 'light';
  onSelectListing: (listing: ApartmentListing) => void;
  onHoverListing: (id: string | null) => void;
}

const WORK_RADIUS_SOURCE = 'apartmos-work-radius-src';
const WORK_RADIUS_FILL = 'apartmos-work-radius-fill';
const WORK_RADIUS_LINE = 'apartmos-work-radius-line';

export const MapView: React.FC<MapViewProps> = ({
  listings,
  cityCenter,
  workplace,
  costcos,
  supermarkets,
  showCostco,
  showSupermarketsOnMap,
  favorites,
  hoveredId,
  maxWorkKm,
  theme,
  onSelectListing,
  onHoverListing,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const styleReadyRef = useRef(false);
  const currentThemeRef = useRef(theme);
  const listingMarkersRef = useRef<Map<string, { marker: Marker; pillEl: HTMLElement }>>(new Map());
  const specialMarkersRef = useRef<Marker[]>([]);
  const workplaceRef = useRef(workplace);
  const maxWorkKmRef = useRef(maxWorkKm);

  const [is3D, setIs3D] = useState(true);

  workplaceRef.current = workplace;
  maxWorkKmRef.current = maxWorkKm;

  const syncWorkRadiusLayer = (map: MapLibreMap) => {
    if (!styleReadyRef.current) return;
    const wp = workplaceRef.current;
    const km = maxWorkKmRef.current;
    const data =
      wp && km > 0
        ? {
            type: 'FeatureCollection' as const,
            features: [createGeoCircle(wp.lng, wp.lat, km / 1.24)],
          }
        : {
            type: 'FeatureCollection' as const,
            features: [],
          };

    const existing = map.getSource(WORK_RADIUS_SOURCE) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(data);
      return;
    }

    try {
      map.addSource(WORK_RADIUS_SOURCE, { type: 'geojson', data });
      map.addLayer({
        id: WORK_RADIUS_FILL,
        type: 'fill',
        source: WORK_RADIUS_SOURCE,
        paint: {
          'fill-color': '#fbbf24',
          'fill-opacity': 0.08,
        },
      });
      map.addLayer({
        id: WORK_RADIUS_LINE,
        type: 'line',
        source: WORK_RADIUS_SOURCE,
        paint: {
          'line-color': '#fbbf24',
          'line-width': 2,
          'line-dasharray': [4, 4],
          'line-opacity': 0.85,
        },
      });
    } catch {
      // style not ready yet
    }
  };

  // Initialize MapLibre + OpenFreeMap once (zero API key!)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    ensureMapLibreWorker();

    const map = new MapLibreMap({
      container: containerRef.current,
      style: OPENFREEMAP_STYLES[theme],
      center: [cityCenter.lng, cityCenter.lat],
      zoom: 11.8,
      pitch: 38,
      bearing: -10,
      maxPitch: 70,
      minZoom: 3,
      maxZoom: 19,
      dragRotate: true,
      pitchWithRotate: true,
      attributionControl: false,
    });

    map.addControl(new NavigationControl({ showCompass: true, visualizePitch: true }), 'top-left');
    map.addControl(new ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');
    map.addControl(new AttributionControl({ compact: true }), 'bottom-right');

    map.getCanvas().addEventListener('contextmenu', (e) => e.preventDefault());

    map.on('style.load', () => {
      styleReadyRef.current = true;
      enable3DBuildingsLayer(map, currentThemeRef.current);
      syncWorkRadiusLayer(map);
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      listingMarkersRef.current.forEach(({ marker }) => marker.remove());
      listingMarkersRef.current.clear();
      specialMarkersRef.current.forEach((m) => m.remove());
      specialMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
      styleReadyRef.current = false;
    };
  }, []);

  // Switch OpenFreeMap Dark/Light style cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || currentThemeRef.current === theme) return;
    currentThemeRef.current = theme;
    styleReadyRef.current = false;
    map.setStyle(OPENFREEMAP_STYLES[theme]);
  }, [theme]);

  // Recenter smoothly when city changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [cityCenter.lng, cityCenter.lat],
      zoom: 11.8,
      duration: 900,
    });
  }, [cityCenter.lat, cityCenter.lng]);

  // Sync Work Radius Circle + Supermarkets + Optional Costco & Workplace Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    syncWorkRadiusLayer(map);

    specialMarkersRef.current.forEach((m) => m.remove());
    specialMarkersRef.current = [];

    // Nearby Supermarkets (all brands: Trader Joe's, Whole Foods, Star Market, H Mart, Market Basket, etc.)
    if (showSupermarketsOnMap && supermarkets.length > 0) {
      const refPoint = workplace || cityCenter;
      const nearbyMarkets = supermarkets
        .filter((s) => !s.isCostco)
        .map((s) => ({ s, d: haversineKm(refPoint.lat, refPoint.lng, s.lat, s.lng) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 50);

      for (const { s } of nearbyMarkets) {
        const el = document.createElement('div');
        el.className = 'apartmos-market-pin cursor-pointer';
        el.textContent = `🛒 ${s.brand.slice(0, 18)}`;
        const popup = new Popup({ offset: 14, closeButton: false }).setHTML(
          `<div style="min-width:170px;padding:2px">
            <div style="font-weight:800;color:#34d399;font-size:12.5px">${s.name}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px">${s.address}</div>
          </div>`
        );
        const marker = new Marker({ element: el, anchor: 'center' })
          .setLngLat([s.lng, s.lat])
          .setPopup(popup)
          .addTo(map);
        marker.getElement().style.zIndex = '8';
        specialMarkersRef.current.push(marker);
      }
    }

    // Optional Costco Warehouses
    if (showCostco) {
      for (const c of costcos) {
        const el = document.createElement('div');
        el.className = 'apartmos-costco-pin cursor-pointer';
        el.textContent = `🛒 ${c.name}`;
        const popup = new Popup({ offset: 16, closeButton: false }).setHTML(
          `<div style="min-width:175px;padding:2px">
            <div style="font-weight:800;color:#f87171;font-size:13px">${c.name}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:3px">${c.address}</div>
          </div>`
        );
        const marker = new Marker({ element: el, anchor: 'center' })
          .setLngLat([c.lng, c.lat])
          .setPopup(popup)
          .addTo(map);
        marker.getElement().style.zIndex = '25';
        specialMarkersRef.current.push(marker);
      }
    }

    if (workplace) {
      const el = document.createElement('div');
      el.className = 'apartmos-work-pin cursor-pointer';
      el.textContent = '💼 Arbeit';
      const popup = new Popup({ offset: 18, closeButton: false }).setHTML(
        `<div style="min-width:175px;padding:2px">
          <div style="font-weight:800;color:#fbbf24;font-size:13px">Deine Arbeitsstelle</div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:3px">${workplace.label}</div>
        </div>`
      );
      const marker = new Marker({ element: el, anchor: 'center' })
        .setLngLat([workplace.lng, workplace.lat])
        .setPopup(popup)
        .addTo(map);
      marker.getElement().style.zIndex = '30';
      specialMarkersRef.current.push(marker);
    }
  }, [costcos, supermarkets, showCostco, showSupermarketsOnMap, workplace, maxWorkKm, cityCenter]);

  // Sync Apartment Listing Price Pills (capped at 240 for silky 60fps WebGL rendering)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    listingMarkersRef.current.forEach(({ marker }) => marker.remove());
    listingMarkersRef.current.clear();

    const visible = listings.slice(0, 240);
    for (const apt of visible) {
      const isFav = favorites.has(apt.id);
      const wrapper = document.createElement('div');
      wrapper.style.cursor = 'pointer';
      const pill = document.createElement('div');
      pill.className = `apartmos-price-pin ${isFav ? 'is-favorite' : ''}`;
      pill.textContent = `${isFav ? '♥ ' : ''}${formatMoney(apt.priceMin, apt.currency)}`;
      wrapper.appendChild(pill);

      wrapper.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectListing(apt);
      });
      wrapper.addEventListener('mouseenter', () => onHoverListing(apt.id));
      wrapper.addEventListener('mouseleave', () => onHoverListing(null));

      const marker = new Marker({ element: wrapper, anchor: 'center' })
        .setLngLat([apt.lng, apt.lat])
        .addTo(map);
      marker.getElement().style.zIndex = isFav ? '15' : '10';
      listingMarkersRef.current.set(apt.id, { marker, pillEl: pill });
    }
  }, [listings, favorites, onSelectListing, onHoverListing]);

  // Highlight hovered marker smoothly
  useEffect(() => {
    listingMarkersRef.current.forEach(({ marker, pillEl }, id) => {
      if (id === hoveredId) {
        pillEl.classList.add('is-hovered');
        marker.getElement().style.zIndex = '40';
      } else {
        pillEl.classList.remove('is-hovered');
        marker.getElement().style.zIndex = favorites.has(id) ? '15' : '10';
      }
    });
  }, [hoveredId, favorites]);

  const handleRecenter = () => {
    mapRef.current?.flyTo({
      center: [cityCenter.lng, cityCenter.lat],
      zoom: 11.8,
      pitch: is3D ? 38 : 0,
      bearing: is3D ? -10 : 0,
      duration: 800,
    });
  };

  const handleToggle3D = () => {
    const next = !is3D;
    setIs3D(next);
    mapRef.current?.easeTo({
      pitch: next ? 45 : 0,
      bearing: next ? -12 : 0,
      duration: 500,
    });
  };

  return (
    <div className="relative isolate z-0 w-full h-full overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />

      {/* Map Floating Legend */}
      <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/80 text-[11px] font-semibold text-slate-200 shadow-xl pointer-events-auto">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
          Wohnungen ({Math.min(listings.length, 240)})
        </span>
        {showSupermarketsOnMap && (
          <>
            <span className="text-slate-600">·</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Supermärkte
            </span>
          </>
        )}
        {showCostco && (
          <>
            <span className="text-slate-600">·</span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
              Costco ({costcos.length})
            </span>
          </>
        )}
        {workplace && (
          <>
            <span className="text-slate-600">·</span>
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Arbeit
            </span>
          </>
        )}
      </div>

      {/* Top Right Map Controls: 2D/3D + Recenter */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleToggle3D}
          title="Zwischen 3D-Gebäudeansicht und 2D-Karte wechseln"
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl backdrop-blur-md border text-xs font-bold shadow-lg transition-colors ${
            is3D
              ? 'bg-teal-500/25 border-teal-400/60 text-teal-200'
              : 'bg-slate-950/85 border-slate-700/80 text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          {is3D ? '3D' : '2D'}
        </button>

        <button
          type="button"
          onClick={handleRecenter}
          title="Auf Stadtzentrum zentrieren"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-900 backdrop-blur-md border border-slate-700/80 text-xs font-semibold text-slate-200 shadow-lg transition-colors"
        >
          <Crosshair className="w-3.5 h-3.5 text-teal-400" />
          Zentrieren
        </button>
      </div>
    </div>
  );
};

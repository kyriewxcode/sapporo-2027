import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  Layers,
  MapPin,
  Navigation,
  Plus,
  Edit3,
  Trash2,
  X,
  AlertTriangle,
  Crosshair,
  Download,
  Check,
  Loader2,
} from 'lucide-react';
import type {
  TimelineItem,
  TravelerId,
  TripDay,
  TripState,
  WishlistCategory,
  WishlistItem,
} from '../types/trip';
import {
  DAY_ROUTE_COLORS,
  HOKKAIDO_GEO_HUBS,
  REGION_PRESETS,
  estimateTransitBetween,
  resolveTimelineItemCoords,
  resolveWishlistCoords,
  type RegionPreset,
} from '../data/placeCoords';
import { getWishlistScene } from '../lib/scenes';
import {
  TILE_CACHE_NAME,
  getCachedTileCount,
  precacheHokkaidoTiles,
  type PrecacheProgress,
} from '../lib/mapTileCache';
import { ScenePicture } from './ScenePicture';

export type MapBasemap = 'osm' | 'arcgis-topo' | 'arcgis-street';
export type CandidateFilter = '全部' | '双方心动' | WishlistCategory;

export type MapSelection =
  | { type: 'timeline'; dayId: string; itemId: string }
  | { type: 'wishlist'; wishId: string }
  | null;

interface TripMapPaneProps {
  trip: TripState;
  activeTraveler: TravelerId;
  viewMode: 'day' | 'overview';
  selectedDay: TripDay;
  selection: MapSelection;
  onSelect: (sel: MapSelection) => void;
  onSelectDay: (dayId: string) => void;
  onPromoteWishlistToDay: (wish: WishlistItem, dayId: string) => void;
  onToggleWishlistVote: (wishId: string) => void;
  onEditTimelineItem: (dayId: string, item: TimelineItem) => void;
  onDeleteTimelineItem: (dayId: string, itemId: string) => void;
  focusRequest?: {
    lat: number;
    lng: number;
    zoom?: number;
    nonce: number;
  } | null;
  regionRequest?: {
    regionId: RegionPreset['id'];
    nonce: number;
  } | null;
  className?: string;
  compactControls?: boolean;
}

const BASEMAP_CONFIG: Record<
  MapBasemap,
  { label: string; url: string; attribution: string; maxZoom: number }
> = {
  osm: {
    label: '极速街道',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  'arcgis-topo': {
    label: '地形浅图',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 19,
  },
  'arcgis-street': {
    label: '街道详图',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 19,
  },
};

/**
 * Custom Leaflet TileLayer backed directly by browser CacheStorage.
 * Serves cached Hokkaido tiles in <2ms without waiting for Service Worker claim,
 * and falls back cleanly to network + background caching on miss.
 */
class CachedTileLayer extends L.TileLayer {
  private objectUrls = new WeakMap<HTMLImageElement, string>();

  createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
    const tile = document.createElement('img');
    tile.alt = '';
    tile.setAttribute('role', 'presentation');
    tile.decoding = 'async';

    const tileUrl = this.getTileUrl(coords);

    const loadFromNetwork = () => {
      if (this.options.crossOrigin || this.options.crossOrigin === '') {
        tile.crossOrigin =
          this.options.crossOrigin === true ? '' : this.options.crossOrigin;
      }
      L.DomEvent.on(tile, 'load', () => done(undefined, tile));
      L.DomEvent.on(tile, 'error', (e) => done(e as unknown as Error, tile));
      tile.src = tileUrl;
    };

    if (typeof window === 'undefined' || !('caches' in window)) {
      loadFromNetwork();
      return tile;
    }

    const renderFromResponse = (res: Response) =>
      res.blob().then((blob) => {
        const objUrl = URL.createObjectURL(blob);
        this.objectUrls.set(tile, objUrl);
        L.DomEvent.on(tile, 'load', () => done(undefined, tile));
        L.DomEvent.on(tile, 'error', () => {
          URL.revokeObjectURL(objUrl);
          this.objectUrls.delete(tile);
          loadFromNetwork();
        });
        tile.src = objUrl;
      });

    caches
      .open(TILE_CACHE_NAME)
      .then(async (cache) => {
        const matched = await cache.match(tileUrl);
        if (matched && matched.type !== 'opaque') {
          await renderFromResponse(matched);
          return;
        }
        const netRes = await fetch(tileUrl, { mode: 'cors' });
        if (!netRes.ok) {
          loadFromNetwork();
          return;
        }
        cache.put(tileUrl, netRes.clone()).catch(() => {});
        await renderFromResponse(netRes);
      })
      .catch(() => {
        loadFromNetwork();
      });

    return tile;
  }

  protected _removeTile(key: string): void {
    const tileEntry = (this as unknown as { _tiles?: Record<string, { el?: HTMLImageElement }> })
      ._tiles?.[key];
    if (tileEntry?.el) {
      const objUrl = this.objectUrls.get(tileEntry.el);
      if (objUrl) {
        URL.revokeObjectURL(objUrl);
        this.objectUrls.delete(tileEntry.el);
      }
    }
    // @ts-expect-error Leaflet internal method
    super._removeTile(key);
  }
}

const CATEGORY_COLORS: Record<WishlistCategory, string> = {
  美食: '#C25934',
  雪景: '#2B5972',
  温泉: '#2B5C4D',
  体验: '#52606D',
  伴手礼: '#9B6B2F',
};

const CANDIDATE_FILTERS: CandidateFilter[] = [
  '全部',
  '双方心动',
  '美食',
  '雪景',
  '温泉',
  '体验',
  '伴手礼',
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const TripMapPane: React.FC<TripMapPaneProps> = ({
  trip,
  activeTraveler,
  viewMode,
  selectedDay,
  selection,
  onSelect,
  onSelectDay,
  onPromoteWishlistToDay,
  onToggleWishlistVote,
  onEditTimelineItem,
  onDeleteTimelineItem,
  focusRequest,
  regionRequest,
  className = '',
  compactControls = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const hubLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const candidateLayerRef = useRef<L.LayerGroup | null>(null);
  const scheduledLayerRef = useRef<L.LayerGroup | null>(null);

  const hasInitialFramedRef = useRef(false);
  const precacheAbortRef = useRef<AbortController | null>(null);
  const [basemap, setBasemap] = useState<MapBasemap>('osm');
  const [showCandidates, setShowCandidates] = useState(true);
  const [showHubs, setShowHubs] = useState(true);
  const [candidateFilter, setCandidateFilter] = useState<CandidateFilter>('全部');
  const [activeRegion, setActiveRegion] = useState<RegionPreset['id']>('sapporo');
  const [zoomLevel, setZoomLevel] = useState<number>(13);
  const [cachedCount, setCachedCount] = useState<number>(0);
  const [precaching, setPrecaching] = useState<PrecacheProgress | null>(null);

  // Resolve geocoded stops per day
  const geocodedByDay = useMemo(() => {
    const out: Record<
      string,
      {
        day: TripDay;
        stops: {
          item: TimelineItem;
          seq: number;
          lat: number;
          lng: number;
          stationHint: string;
        }[];
      }
    > = {};

    trip.days.forEach((day) => {
      let seq = 0;
      const stops: {
        item: TimelineItem;
        seq: number;
        lat: number;
        lng: number;
        stationHint: string;
      }[] = [];

      day.items.forEach((item) => {
        const coords = resolveTimelineItemCoords(item, trip.wishlist);
        if (!coords) return;
        seq += 1;
        stops.push({
          item,
          seq,
          lat: coords.lat,
          lng: coords.lng,
          stationHint: coords.stationHint,
        });
      });

      out[day.id] = { day, stops };
    });

    return out;
  }, [trip.days, trip.wishlist]);

  const activeDayStops = geocodedByDay[selectedDay.id]?.stops || [];

  // Map of wishlistOriginId -> scheduled day label
  const scheduledWishlistIds = useMemo(() => {
    const map = new Map<string, { dayId: string; dateLabel: string }>();
    trip.days.forEach((day) => {
      day.items.forEach((item) => {
        if (item.wishlistOriginId) {
          map.set(item.wishlistOriginId, { dayId: day.id, dateLabel: day.dateLabel });
        }
      });
    });
    return map;
  }, [trip.days]);

  const filteredCandidates = useMemo(() => {
    if (!showCandidates) return [];
    return trip.wishlist.filter((w) => {
      // Hide ones already placed on the currently visible day(s) so pins don't collide
      const sched = scheduledWishlistIds.get(w.id);
      if (viewMode === 'day' && sched?.dayId === selectedDay.id) return false;
      if (viewMode === 'overview' && sched) return false;

      if (candidateFilter === '全部') return true;
      if (candidateFilter === '双方心动') return w.votes.length === 2;
      return w.category === candidateFilter;
    });
  }, [trip.wishlist, showCandidates, candidateFilter, scheduledWishlistIds, viewMode, selectedDay.id]);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [43.0585, 141.348],
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    hubLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    candidateLayerRef.current = L.layerGroup().addTo(map);
    scheduledLayerRef.current = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    map.on('click', () => {
      onSelect(null);
    });

    mapRef.current = map;

    // Handle container resizes cleanly (e.g. mobile collapse/expand or split resize)
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      hubLayerRef.current = null;
      routeLayerRef.current = null;
      candidateLayerRef.current = null;
      scheduledLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap tile layer when basemap changes (using CacheStorage-backed fast tile layer)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }
    const cfg = BASEMAP_CONFIG[basemap];
    const layer = new CachedTileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
      keepBuffer: 4,
      updateWhenZooming: false,
      updateWhenIdle: false,
      crossOrigin: 'anonymous',
    });
    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [basemap]);

  // Read cached tile count & gently warm core Hokkaido overview + Sapporo + Otaru tiles in idle time
  useEffect(() => {
    let cancelled = false;
    getCachedTileCount().then((n) => {
      if (!cancelled) setCachedCount(n);
    });

    if (compactControls) return () => { cancelled = true; };

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      precacheHokkaidoTiles(basemap, 'light', undefined, controller.signal).then(() => {
        if (!cancelled) {
          getCachedTileCount().then((n) => {
            if (!cancelled) setCachedCount(n);
          });
        }
      });
    }, 1800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [basemap, compactControls]);

  const handleFullPrecache = async () => {
    if (precaching) {
      precacheAbortRef.current?.abort();
      setPrecaching(null);
      return;
    }
    const controller = new AbortController();
    precacheAbortRef.current = controller;
    setPrecaching({ done: 0, total: 1, cached: 0 });
    await precacheHokkaidoTiles(
      basemap,
      'full',
      (p) => setPrecaching(p),
      controller.signal,
    );
    const totalNow = await getCachedTileCount();
    setCachedCount(totalNow);
    setPrecaching(null);
  };

  // Safe camera movement helpers (guard against 0x0 hidden containers in Leaflet)
  const safeMoveTo = (center: [number, number], zoom: number, animate = true) => {
    const map = mapRef.current;
    if (!map) return;
    map.invalidateSize({ animate: false });
    const size = map.getSize();
    if (!animate || size.x < 20 || size.y < 20) {
      map.setView(center, zoom, { animate: false });
      return;
    }
    try {
      map.flyTo(center, zoom, { duration: 0.6 });
    } catch {
      map.setView(center, zoom, { animate: false });
    }
  };

  const safeFitPoints = (points: [number, number][], maxZoom = 15) => {
    const map = mapRef.current;
    if (!map || points.length === 0) return;
    if (points.length === 1) {
      safeMoveTo(points[0], Math.min(13, maxZoom));
      return;
    }
    map.invalidateSize({ animate: false });
    const size = map.getSize();
    const bounds = L.latLngBounds(points);
    if (size.x < 20 || size.y < 20) {
      map.setView(bounds.getCenter(), Math.min(11, maxZoom), { animate: false });
      return;
    }
    try {
      map.flyToBounds(bounds, {
        paddingTopLeft: [48, 110],
        paddingBottomRight: [48, 120],
        maxZoom,
        duration: 0.65,
      });
    } catch {
      map.fitBounds(bounds, { maxZoom, animate: false });
    }
  };

  // Helper to fly to region
  const flyToRegion = (regionId: RegionPreset['id'], animate = true) => {
    const preset = REGION_PRESETS.find((r) => r.id === regionId);
    if (!preset) return;
    setActiveRegion(regionId);
    safeMoveTo(preset.center, preset.zoom, animate);
  };

  // Fit bounds to current day or all days
  const fitActiveRoute = () => {
    const points: [number, number][] = [];
    if (viewMode === 'overview') {
      Object.values(geocodedByDay).forEach(({ stops }) => {
        stops.forEach((s) => points.push([s.lat, s.lng]));
      });
    } else {
      activeDayStops.forEach((s) => points.push([s.lat, s.lng]));
    }

    if (points.length === 0) {
      // Smart default camera based on the selected day's natural Hokkaido region
      if (selectedDay.id === '2026-12-31') {
        flyToRegion('otaru');
      } else if (selectedDay.id === '2027-01-02') {
        flyToRegion('jozankei');
      } else if (selectedDay.id === '2026-12-30' || selectedDay.id === '2027-01-03') {
        flyToRegion('all');
      } else {
        flyToRegion('sapporo');
      }
      return;
    }

    safeFitPoints(points, 15);
  };

  // Auto-frame map gently when day or viewMode switches
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const animate = hasInitialFramedRef.current;
    hasInitialFramedRef.current = true;

    const points: [number, number][] = [];
    if (viewMode === 'overview') {
      const nonFlightPoints: [number, number][] = [];
      Object.values(geocodedByDay).forEach(({ stops }) => {
        stops.forEach((s) => {
          points.push([s.lat, s.lng]);
          if (s.item.kind !== 'flight') {
            nonFlightPoints.push([s.lat, s.lng]);
          }
        });
      });
      setActiveRegion('all');
      if (nonFlightPoints.length >= 1 && points.length >= 2) {
        safeFitPoints(points, 14);
      } else {
        flyToRegion('all', animate);
      }
      return;
    }

    // Single-day mode
    activeDayStops.forEach((s) => points.push([s.lat, s.lng]));
    if (points.length >= 2) {
      safeFitPoints(points, 15);
    } else if (points.length === 1) {
      // If the only point is the airport flight (CTS), frame CTS + Sapporo corridor together
      if (activeDayStops[0]?.item.kind === 'flight') {
        setActiveRegion('all');
        safeMoveTo([42.93, 141.48], 10, animate);
      } else {
        safeMoveTo(points[0], 14, animate);
      }
    } else {
      // Helpful orientation when a day is still blank
      if (selectedDay.id === '2026-12-31') {
        flyToRegion('otaru', animate);
      } else if (selectedDay.id === '2027-01-01') {
        flyToRegion('sapporo', animate);
      } else if (selectedDay.id === '2027-01-02') {
        flyToRegion('jozankei', animate);
      } else {
        flyToRegion('all', animate);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay.id, viewMode]);

  // External focus requests (clicking an item in the left list)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusRequest) return;
    safeMoveTo([focusRequest.lat, focusRequest.lng], focusRequest.zoom ?? Math.max(14, map.getZoom()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  // External region jump requests (e.g. clicking a region button in empty day state)
  useEffect(() => {
    if (!regionRequest) return;
    flyToRegion(regionRequest.regionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionRequest]);

  // Render Geographic Hubs Layer
  useEffect(() => {
    const group = hubLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showHubs || compactControls) return;

    HOKKAIDO_GEO_HUBS.forEach((hub) => {
      if (hub.minZoom && zoomLevel < hub.minZoom) return;
      if (hub.maxZoom && zoomLevel > hub.maxZoom) return;

      const icon = L.divIcon({
        className: 'hokkaido-hub-icon',
        html: `<div class="hokkaido-hub-badge hokkaido-hub-${hub.kind}">
          <span class="hokkaido-hub-dot"></span>
          <span class="hokkaido-hub-text">
            <strong>${escapeHtml(hub.name)}</strong>
            <small>${escapeHtml(hub.sublabel)}</small>
          </span>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      L.marker([hub.lat, hub.lng], {
        icon,
        interactive: false,
        zIndexOffset: -200,
      }).addTo(group);
    });
  }, [showHubs, zoomLevel, compactControls]);

  // Render Routes & Scheduled Stops
  useEffect(() => {
    const routeGroup = routeLayerRef.current;
    const stopGroup = scheduledLayerRef.current;
    if (!routeGroup || !stopGroup) return;

    routeGroup.clearLayers();
    stopGroup.clearLayers();

    const daysToRender = viewMode === 'overview' ? trip.days : [selectedDay];

    daysToRender.forEach((day) => {
      const entry = geocodedByDay[day.id];
      if (!entry || entry.stops.length === 0) return;

      const color =
        viewMode === 'overview'
          ? DAY_ROUTE_COLORS[day.id] || '#2B5972'
          : '#171A1D';

      // Draw polyline connecting stops in order
      if (entry.stops.length >= 2) {
        const latlngs = entry.stops.map((s) => [s.lat, s.lng] as [number, number]);
        L.polyline(latlngs, {
          color: viewMode === 'overview' ? color : '#2B5972',
          weight: viewMode === 'overview' ? 2.5 : 3,
          opacity: viewMode === 'overview' ? 0.78 : 0.85,
          dashArray: '6 7',
          lineCap: 'round',
        }).addTo(routeGroup);
      }

      // Draw numbered markers
      entry.stops.forEach((stop) => {
        const isSelected =
          selection?.type === 'timeline' &&
          selection.dayId === day.id &&
          selection.itemId === stop.item.id;
        const isFlight = stop.item.kind === 'flight';

        const badgeLabel = viewMode === 'overview' ? `D${day.dayNumber}` : String(stop.seq);
        const icon = L.divIcon({
          className: 'hokkaido-stop-icon',
          html: `<div class="hokkaido-stop-pin ${isSelected ? 'is-selected' : ''} ${
            isFlight ? 'is-flight' : ''
          }" style="--pin-bg:${color};">
            <span class="hokkaido-stop-num">${escapeHtml(badgeLabel)}</span>
          </div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });

        const marker = L.marker([stop.lat, stop.lng], {
          icon,
          zIndexOffset: isSelected ? 1000 : 500 + stop.seq,
        });

        marker.bindTooltip(
          `<div class="hokkaido-tooltip">
            <span class="hokkaido-tooltip-meta">${escapeHtml(day.dateLabel)} · ${escapeHtml(
              stop.item.time,
            )}</span>
            <strong>${escapeHtml(stop.item.title)}</strong>
          </div>`,
          {
            direction: 'top',
            offset: [0, -14],
            opacity: 1,
            className: 'hokkaido-leaflet-tooltip',
          },
        );

        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelect({ type: 'timeline', dayId: day.id, itemId: stop.item.id });
        });

        marker.addTo(stopGroup);
      });
    });
  }, [geocodedByDay, viewMode, trip.days, selectedDay, selection, onSelect]);

  // Render Wishlist Candidate Discovery Dots
  useEffect(() => {
    const group = candidateLayerRef.current;
    if (!group) return;
    group.clearLayers();

    filteredCandidates.forEach((wish) => {
      const coords = resolveWishlistCoords(wish);
      const isSelected = selection?.type === 'wishlist' && selection.wishId === wish.id;
      const isMutual = wish.votes.length === 2;
      const isScheduledOtherDay = scheduledWishlistIds.has(wish.id);
      const dotColor = isMutual ? '#B4342B' : CATEGORY_COLORS[wish.category] || '#2B5972';

      const icon = L.divIcon({
        className: 'hokkaido-wish-icon',
        html: `<div class="hokkaido-wish-dot ${isSelected ? 'is-selected' : ''} ${
          isMutual ? 'is-mutual' : ''
        } ${isScheduledOtherDay ? 'is-other-day' : ''}" style="--dot-color:${dotColor};">
          <span class="hokkaido-wish-core"></span>
        </div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = L.marker([coords.lat, coords.lng], {
        icon,
        zIndexOffset: isSelected ? 950 : isMutual ? 320 : 180,
      });

      marker.bindTooltip(
        `<div class="hokkaido-tooltip">
          <span class="hokkaido-tooltip-meta">${escapeHtml(wish.area)} · ${escapeHtml(
            wish.category,
          )}${isMutual ? ' · 双方心动' : ''}</span>
          <strong>${escapeHtml(wish.title)}</strong>
        </div>`,
        {
          direction: 'top',
          offset: [0, -10],
          opacity: 1,
          className: 'hokkaido-leaflet-tooltip',
        },
      );

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelect({ type: 'wishlist', wishId: wish.id });
      });

      marker.addTo(group);
    });
  }, [filteredCandidates, selection, scheduledWishlistIds, onSelect]);

  // Compute Selected Place Inspector details
  const inspector = useMemo(() => {
    if (!selection) return null;

    // Reference anchor for distance: last stop of selectedDay, or JR Sapporo Station
    const lastStop = activeDayStops.length > 0 ? activeDayStops[activeDayStops.length - 1] : null;
    const refPoint = lastStop
      ? { lat: lastStop.lat, lng: lastStop.lng, label: `上一站「${lastStop.item.title}」` }
      : { lat: 43.0686, lng: 141.3508, label: 'JR 札幌站' };

    if (selection.type === 'wishlist') {
      const wish = trip.wishlist.find((w) => w.id === selection.wishId);
      if (!wish) return null;
      const coords = resolveWishlistCoords(wish);
      const dist = estimateTransitBetween(refPoint, coords);
      const sched = scheduledWishlistIds.get(wish.id);
      return {
        kind: 'wishlist' as const,
        wish,
        coords,
        dist,
        refLabel: refPoint.label,
        scheduled: sched,
        scene: getWishlistScene(wish.id, wish.area, wish.category),
      };
    }

    const day = trip.days.find((d) => d.id === selection.dayId);
    const stop = geocodedByDay[selection.dayId]?.stops.find(
      (s) => s.item.id === selection.itemId,
    );
    if (!day || !stop) return null;
    const originWish = stop.item.wishlistOriginId
      ? trip.wishlist.find((w) => w.id === stop.item.wishlistOriginId)
      : undefined;

    return {
      kind: 'timeline' as const,
      day,
      stop,
      scene: originWish
        ? getWishlistScene(originWish.id, originWish.area, originWish.category)
        : null,
    };
  }, [selection, activeDayStops, trip.wishlist, trip.days, scheduledWishlistIds, geocodedByDay]);

  const cycleBasemap = () => {
    const order: MapBasemap[] = ['osm', 'arcgis-topo', 'arcgis-street'];
    const next = order[(order.indexOf(basemap) + 1) % order.length];
    setBasemap(next);
  };

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#E5E8E2] select-none ${className}`}
    >
      {/* Leaflet Canvas */}
      <div ref={containerRef} className="h-full w-full" aria-label="北海道互动行程地图" />

      {/* TOP FLOATING CONTROLS: Region Presets + Candidate Filter */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-[400] flex flex-col gap-2">
        {/* Row 1: Region Quick Jump + Route Focus + Basemap Toggle */}
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-[10px] border border-[#D8DBD4]/95 bg-[#FFFFFF]/95 p-1 shadow-[0_2px_10px_rgba(23,26,29,0.08)] backdrop-blur-md">
            <Compass className="mr-0.5 ml-1.5 h-3.5 w-3.5 shrink-0 text-[#2B5972]" />
            {REGION_PRESETS.map((preset) => {
              const active = activeRegion === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => flyToRegion(preset.id)}
                  title={preset.shortHint}
                  className={`shrink-0 rounded-[7px] px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    active
                      ? 'bg-[#171A1D] text-[#FFFFFF]'
                      : 'text-[#4C5459] hover:bg-[#ECEEE8] hover:text-[#171A1D]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            {(viewMode === 'overview' || activeDayStops.length > 0) && (
              <>
                <span className="mx-0.5 h-3.5 w-px shrink-0 bg-[#E0E3DC]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={fitActiveRoute}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[7px] px-2.5 py-1 text-[11.5px] font-medium text-[#2B5972] transition-colors hover:bg-[#EAF1F5]"
                >
                  <Crosshair className="h-3 w-3" />
                  <span>{viewMode === 'overview' ? '全览动线' : '聚焦当日'}</span>
                </button>
              </>
            )}
          </div>

          {/* Right utility pills: Hubs + Basemap + Offline Cache */}
          {!compactControls && (
            <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-[10px] border border-[#D8DBD4]/95 bg-[#FFFFFF]/95 p-1 shadow-[0_2px_10px_rgba(23,26,29,0.08)] backdrop-blur-md">
              <button
                type="button"
                onClick={handleFullPrecache}
                title={
                  precaching
                    ? '点击取消离线缓存'
                    : '预先把札幌、小樽、定山溪、登别、新千岁核心底图存到本机浏览器，二次打开与切换片区 0 延迟且离线可用'
                }
                className={`inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] transition-colors ${
                  precaching
                    ? 'bg-[#EEF4F7] font-medium text-[#2B5972]'
                    : cachedCount >= 70
                      ? 'bg-[#EEF5F1] font-medium text-[#2B5C4D] hover:bg-[#E2EFE8]'
                      : 'text-[#4C5459] hover:bg-[#ECEEE8] hover:text-[#171A1D]'
                }`}
              >
                {precaching ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span className="tabular">
                      缓存 {precaching.done}/{precaching.total}
                    </span>
                  </>
                ) : cachedCount >= 70 ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span className="tabular">已缓存 {cachedCount}</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3 w-3" />
                    <span>离线缓存</span>
                  </>
                )}
              </button>
              <span className="h-3.5 w-px bg-[#E0E3DC]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setShowHubs((v) => !v)}
                title="显示或隐藏交通枢纽与车程参考"
                className={`inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] transition-colors ${
                  showHubs
                    ? 'bg-[#F0F4F6] font-medium text-[#2B5972]'
                    : 'text-[#616A70] hover:bg-[#ECEEE8]'
                }`}
              >
                <Navigation className="h-3 w-3" />
                <span>枢纽</span>
              </button>
              <button
                type="button"
                onClick={cycleBasemap}
                title="切换地图底图风格（极速街道 / 地形浅图 / 街道详图）"
                className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] text-[#4C5459] transition-colors hover:bg-[#ECEEE8] hover:text-[#171A1D]"
              >
                <Layers className="h-3 w-3" />
                <span>{BASEMAP_CONFIG[basemap].label}</span>
              </button>
            </div>
          )}
        </div>

        {/* Row 2: Wishlist Candidate Overlay Filter */}
        {!compactControls && (
          <div className="pointer-events-auto no-scrollbar flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[10px] border border-[#D8DBD4]/95 bg-[#FFFFFF]/92 px-1.5 py-1 shadow-[0_2px_8px_rgba(23,26,29,0.06)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => setShowCandidates((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] font-medium transition-colors ${
                showCandidates
                  ? 'bg-[#F4F6F2] text-[#171A1D]'
                  : 'text-[#616A70] hover:bg-[#ECEEE8]'
              }`}
            >
              {showCandidates ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>候选点 ({filteredCandidates.length})</span>
            </button>

            {showCandidates && (
              <>
                <span className="mx-0.5 h-3.5 w-px shrink-0 bg-[#E0E3DC]" aria-hidden="true" />
                {CANDIDATE_FILTERS.map((cat) => {
                  const active = candidateFilter === cat;
                  const dotColor =
                    cat === '双方心动'
                      ? '#B4342B'
                      : cat === '全部'
                        ? null
                        : CATEGORY_COLORS[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCandidateFilter(cat)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] transition-colors ${
                        active
                          ? 'bg-[#171A1D] font-medium text-[#FFFFFF]'
                          : 'text-[#525A60] hover:bg-[#ECEEE8] hover:text-[#171A1D]'
                      }`}
                    >
                      {dotColor && (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: active && cat !== '双方心动' ? '#FFFFFF' : dotColor,
                          }}
                        />
                      )}
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>

      {/* OVERVIEW DAY LEGEND (Bottom-Left when no inspector is open) */}
      {viewMode === 'overview' && !inspector && !compactControls && (
        <div className="pointer-events-auto absolute bottom-4 left-3 z-[400] max-w-[calc(100%-64px)] rounded-[12px] border border-[#D8DBD4] bg-[#FFFFFF]/95 px-3 py-2.5 shadow-[0_4px_16px_rgba(23,26,29,0.08)] backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px]">
            {trip.days.map((day) => {
              const count = geocodedByDay[day.id]?.stops.length || 0;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => onSelectDay(day.id)}
                  className="inline-flex items-center gap-1.5 text-[#4C5459] transition-colors hover:text-[#171A1D]"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: DAY_ROUTE_COLORS[day.id] || '#2B5972' }}
                  />
                  <span className="font-numeral text-[12.5px] text-[#171A1D]">
                    {day.dateLabel.replace('/', '.')}
                  </span>
                  <span className="text-[#616A70]">
                    {day.tag}
                    {count > 0 ? ` (${count})` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* QUIET ORIENTATION HINT (Single-day mode when nothing is selected) */}
      {viewMode === 'day' && !inspector && !compactControls && (
        <div className="pointer-events-none absolute bottom-4 left-3 z-[400] hidden max-w-[440px] rounded-[10px] border border-[#D8DBD4]/90 bg-[#FFFFFF]/92 px-3 py-2 text-[11.5px] text-[#4C5459] shadow-[0_2px_10px_rgba(23,26,29,0.07)] backdrop-blur-md sm:block">
          {activeDayStops.length === 0 ? (
            <span>
              点击地图上任意彩色圆点查看详情，可一键排入{' '}
              <strong className="font-medium text-[#171A1D]">
                {selectedDay.dateLabel} {selectedDay.tag}
              </strong>
              （红环为双方心动）。
            </span>
          ) : (
            <span>
              已标出 {selectedDay.dateLabel} 共{' '}
              <strong className="font-medium text-[#171A1D]">{activeDayStops.length}</strong>{' '}
              个行程节点动线；点击周边小圆点可顺路加点。
            </span>
          )}
        </div>
      )}

      {/* FLOATING PLACE INSPECTOR CARD */}
      {inspector && (
        <div className="pointer-events-auto absolute right-3 bottom-3 left-3 z-[450] max-w-[430px] overflow-hidden rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF]/98 shadow-[0_10px_30px_rgba(23,26,29,0.14)] backdrop-blur-md sm:right-auto sm:bottom-4 sm:left-4">
          {inspector.kind === 'wishlist' ? (
            <div className="flex flex-col">
              <div className="flex gap-3 p-3.5">
                <div className="h-[78px] w-[78px] shrink-0 overflow-hidden rounded-[10px] bg-[#ECEEE8]">
                  <ScenePicture
                    scene={inspector.scene}
                    variant="card"
                    alt={inspector.wish.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#616A70]">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{
                            backgroundColor:
                              CATEGORY_COLORS[inspector.wish.category] || '#2B5972',
                          }}
                        />
                        <span>{inspector.wish.area}</span>
                        <span>·</span>
                        <span>{inspector.wish.category}</span>
                        {inspector.wish.duration && (
                          <>
                            <span>·</span>
                            <span>建议 {inspector.wish.duration}</span>
                          </>
                        )}
                      </div>
                      <h4 className="font-editorial mt-0.5 truncate text-[16px] leading-snug font-normal text-[#171A1D]">
                        {inspector.wish.title}
                      </h4>
                      {inspector.wish.jpName && (
                        <p className="truncate text-[11.5px] text-[#616A70]">
                          {inspector.wish.jpName}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelect(null)}
                      aria-label="关闭地点卡片"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#616A70] hover:bg-[#ECEEE8] hover:text-[#171A1D]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Transit + Relative Distance */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#2B5972]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {inspector.coords.stationHint}
                    </span>
                    <span className="text-[#C3C7C2]">·</span>
                    <span className="text-[#4C5459]">
                      距{inspector.refLabel} {inspector.dist.distanceText}（{inspector.dist.modeText}）
                    </span>
                  </div>
                </div>
              </div>

              {/* Holiday warning & notes */}
              {(inspector.wish.holidayNote || inspector.wish.notes) && (
                <div className="border-t border-[#ECEEE9] bg-[#F9FAF7] px-3.5 py-2.5 text-[12px] leading-[1.6]">
                  {inspector.wish.holidayNote && (
                    <p className="mb-1 flex items-start gap-1.5 font-medium text-[#9E2B23]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4342B]" />
                      <span>{inspector.wish.holidayNote}</span>
                    </p>
                  )}
                  <p className="line-clamp-2 text-[#4C5459]">{inspector.wish.notes}</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between gap-2 border-t border-[#ECEEE9] bg-[#FFFFFF] px-3.5 py-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onPromoteWishlistToDay(inspector.wish, selectedDay.id);
                      onSelect(null);
                    }}
                    className="btn-ink inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 text-[12px] font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>排入 {selectedDay.dateLabel}</span>
                  </button>

                  {inspector.scheduled && inspector.scheduled.dayId !== selectedDay.id && (
                    <button
                      type="button"
                      onClick={() => onSelectDay(inspector.scheduled!.dayId)}
                      className="rounded-[8px] border border-[#D8DBD4] px-2.5 py-1.5 text-[11.5px] text-[#2B5C4D] hover:bg-[#F4F6F2]"
                    >
                      已排 {inspector.scheduled.dateLabel}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleWishlistVote(inspector.wish.id)}
                    aria-label="切换心动"
                    className={`inline-flex h-8 items-center gap-1 rounded-[7px] border px-2 text-[11.5px] transition-colors ${
                      inspector.wish.votes.includes(activeTraveler)
                        ? 'border-[#E7CFCB] bg-[#FCF4F2] text-[#B4342B]'
                        : 'border-[#DCE0D8] text-[#525A60] hover:border-[#171A1D]'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        inspector.wish.votes.includes(activeTraveler) ? 'fill-current' : ''
                      }`}
                    />
                    <span>
                      {inspector.wish.votes.length === 2
                        ? '双方心动'
                        : inspector.wish.votes.length === 1
                          ? '1人心动'
                          : '心动'}
                    </span>
                  </button>
                  {inspector.wish.mapUrl && (
                    <a
                      href={inspector.wish.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="在 Google Maps 中打开"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[#DCE0D8] text-[#2B5972] hover:bg-[#F2F6F8]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Scheduled Timeline Stop Inspector */
            <div className="flex flex-col">
              <div className="flex items-start justify-between gap-3 p-3.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className="font-numeral mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-medium text-[#FFFFFF]"
                    style={{
                      backgroundColor:
                        viewMode === 'overview'
                          ? DAY_ROUTE_COLORS[inspector.day.id] || '#171A1D'
                          : '#171A1D',
                    }}
                  >
                    {inspector.stop.seq}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#616A70]">
                      <span className="font-numeral text-[12.5px] text-[#171A1D]">
                        {inspector.day.dateLabel} · {inspector.stop.item.time}
                      </span>
                      {inspector.stop.item.area && inspector.stop.item.area !== '其他' && (
                        <>
                          <span>·</span>
                          <span>{inspector.stop.item.area}</span>
                        </>
                      )}
                    </div>
                    <h4 className="font-editorial mt-0.5 text-[16px] leading-snug font-normal text-[#171A1D]">
                      {inspector.stop.item.title}
                    </h4>
                    {inspector.stop.stationHint && (
                      <p className="mt-0.5 text-[11.5px] text-[#2B5972]">
                        {inspector.stop.stationHint}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect(null)}
                  aria-label="关闭卡片"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#616A70] hover:bg-[#ECEEE8]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {inspector.stop.item.notes && (
                <div className="border-t border-[#ECEEE9] bg-[#F9FAF7] px-3.5 py-2 text-[12px] leading-[1.6] text-[#4C5459]">
                  <p className="line-clamp-2">{inspector.stop.item.notes}</p>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-[#ECEEE9] px-3.5 py-2.5 text-[12px]">
                <div className="flex items-center gap-1.5">
                  {viewMode === 'overview' && (
                    <button
                      type="button"
                      onClick={() => onSelectDay(inspector.day.id)}
                      className="btn-ink rounded-[7px] px-2.5 py-1 text-[11.5px]"
                    >
                      编辑 {inspector.day.dateLabel}
                    </button>
                  )}
                  {inspector.stop.item.kind !== 'flight' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onEditTimelineItem(inspector.day.id, inspector.stop.item)
                        }
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[#DCE0D8] px-2.5 py-1 text-[#171A1D] hover:bg-[#F4F6F2]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTimelineItem(inspector.day.id, inspector.stop.item.id);
                          onSelect(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-[7px] border border-[#E7CFCB] px-2.5 py-1 text-[#B4342B] hover:bg-[#FCF4F2]"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>移出</span>
                      </button>
                    </>
                  )}
                </div>

                {inspector.stop.item.mapUrl && (
                  <a
                    href={inspector.stop.item.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11.5px] text-[#2B5972] hover:underline"
                  >
                    <span>Google 地图</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

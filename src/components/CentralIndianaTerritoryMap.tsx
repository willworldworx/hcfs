import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  Polygon,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Crosshair,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  PhoneCall,
  RotateCcw,
} from 'lucide-react';
import type { AuditedAccount, TerritorySlot, TerritoryStatus } from '../types';
import {
  BUSINESS_TYPE_LIST,
  CENTRAL_INDIANA_BOUNDS,
  CENTRAL_INDIANA_CENTER,
  CENTRAL_INDIANA_COUNTIES,
  COUNTY_LIST,
  buildMappedBusinessPins,
  buildMappedSlotPins,
  type BusinessTypeKey,
  type LatLngPoint,
  type MappedBusinessPin,
  type MappedSlotPin,
} from '../data/centralIndianaGeo';

const GOOGLE_MAPS_API_KEY: string =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
  (typeof __GOOGLE_MAPS_API_KEY__ !== 'undefined' ? __GOOGLE_MAPS_API_KEY__ : '');

export type MapPinLayer = 'businesses' | 'slots';

interface VerifiedPlaceRecord {
  position: LatLngPoint;
  formattedAddress: string;
  googleMapsURI?: string;
}

interface CentralIndianaTerritoryMapProps {
  accounts: AuditedAccount[];
  slots: TerritorySlot[];
  countyFilter: string;
  statusFilter: TerritoryStatus | 'all';
  selectedSlotId: string;
  focusedAccountCrmId: string | null;
  darkMode: boolean;
  onSelectCounty: (county: string) => void;
  onSelectSlot: (slot: TerritorySlot) => void;
  onUpdateSlotStatus: (id: string, status: TerritoryStatus, partnerNotes: string) => void;
  onJumpToCountyCalls: (county: string) => void;
  onJumpToAccountCall: (company: string) => void;
  onClearFocusedAccount: () => void;
}

const SLOT_STATUS_LABELS: Record<TerritoryStatus, string> = {
  open: 'Open',
  pending: 'Pending Hold',
  claimed: 'Claimed Exclusive',
};

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err ?? '');
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceededError') ||
    text.includes('429')
  );
}

interface CameraControllerProps {
  countyFilter: string;
  panTarget: LatLngPoint | null;
  resetSignal: number;
}

const CameraController: React.FC<CameraControllerProps> = ({
  countyFilter,
  panTarget,
  resetSignal,
}) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (countyFilter === 'All') {
      map.fitBounds(CENTRAL_INDIANA_BOUNDS, 28);
      return;
    }
    const county = CENTRAL_INDIANA_COUNTIES[countyFilter];
    if (county) {
      map.fitBounds(county.bounds, 44);
    }
  }, [map, countyFilter, resetSignal]);

  useEffect(() => {
    if (!map || !panTarget) return;
    map.panTo(panTarget);
    const currentZoom = map.getZoom() ?? 9;
    if (currentZoom < 11) {
      map.setZoom(11);
    }
  }, [map, panTarget]);

  return null;
};

interface BusinessPinMarkerProps {
  item: MappedBusinessPin;
  isSelected: boolean;
  zIndex: number;
  onClickPin: (
    item: MappedBusinessPin,
    markerEl: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
}

const BusinessPinMarker: React.FC<BusinessPinMarkerProps> = ({
  item,
  isSelected,
  zIndex,
  onClickPin,
}) => {
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  return (
    <AdvancedMarker
      ref={markerRef}
      position={item.position}
      zIndex={zIndex}
      title={`${item.account.company} (${item.businessType.shortLabel} - ${item.account.county} Co.)`}
      onClick={() => onClickPin(item, markerRef.current)}
    >
      <Pin
        background={item.businessType.pinColor}
        borderColor={isSelected ? '#FFFFFF' : item.businessType.borderColor}
        glyphColor={item.businessType.glyphColor}
        glyphText={item.businessType.glyph}
        scale={isSelected ? 1.28 : 0.96}
      />
    </AdvancedMarker>
  );
};

interface SlotPinMarkerProps {
  item: MappedSlotPin;
  isSelected: boolean;
  zIndex: number;
  onClickPin: (
    item: MappedSlotPin,
    markerEl: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
}

const SlotPinMarker: React.FC<SlotPinMarkerProps> = ({
  item,
  isSelected,
  zIndex,
  onClickPin,
}) => {
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const statusBorder =
    item.slot.status === 'claimed'
      ? '#0F172A'
      : item.slot.status === 'pending'
      ? '#F59E0B'
      : item.businessType.borderColor;

  return (
    <AdvancedMarker
      ref={markerRef}
      position={item.position}
      zIndex={zIndex}
      title={`${item.slot.county} County - ${item.slot.trade} (${SLOT_STATUS_LABELS[item.slot.status]})`}
      onClick={() => onClickPin(item, markerRef.current)}
    >
      <Pin
        background={item.businessType.pinColor}
        borderColor={isSelected ? '#FFFFFF' : statusBorder}
        glyphColor={item.businessType.glyphColor}
        glyphText={item.businessType.glyph}
        scale={isSelected ? 1.28 : 1.04}
      />
    </AdvancedMarker>
  );
};

interface InnerTerritoryMapProps extends CentralIndianaTerritoryMapProps {
  layerMode: MapPinLayer;
  selectedBusinessType: BusinessTypeKey | 'all';
  resetSignal: number;
  verifiedPlaces: Record<string, VerifiedPlaceRecord>;
  onVerifiedPlace: (crmId: string, record: VerifiedPlaceRecord) => void;
}

const InnerTerritoryMap: React.FC<InnerTerritoryMapProps> = ({
  accounts,
  slots,
  countyFilter,
  statusFilter,
  selectedSlotId,
  focusedAccountCrmId,
  darkMode,
  layerMode,
  selectedBusinessType,
  resetSignal,
  verifiedPlaces,
  onVerifiedPlace,
  onSelectCounty,
  onSelectSlot,
  onUpdateSlotStatus,
  onJumpToCountyCalls,
  onJumpToAccountCall,
  onClearFocusedAccount,
}) => {
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const [hoveredCounty, setHoveredCounty] = useState<string | null>(null);
  const [activeBusinessPin, setActiveBusinessPin] = useState<MappedBusinessPin | null>(null);
  const [activeSlotPin, setActiveSlotPin] = useState<MappedSlotPin | null>(null);
  const [anchorEl, setAnchorEl] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [panTarget, setPanTarget] = useState<LatLngPoint | null>(null);
  const [pinpointingCrmId, setPinpointingCrmId] = useState<string | null>(null);
  const [pinpointNote, setPinpointNote] = useState<string | null>(null);

  const verifiedPositions = useMemo(() => {
    const out: Record<string, LatLngPoint> = {};
    for (const [crmId, rec] of Object.entries(verifiedPlaces)) {
      out[crmId] = rec.position;
    }
    return out;
  }, [verifiedPlaces]);

  const allBusinessPins = useMemo(
    () => buildMappedBusinessPins(accounts, verifiedPositions),
    [accounts, verifiedPositions]
  );

  const allSlotPins = useMemo(() => buildMappedSlotPins(slots), [slots]);

  const visibleBusinessPins = useMemo(() => {
    return allBusinessPins.filter((p) => {
      if (countyFilter !== 'All' && p.account.county !== countyFilter) return false;
      if (selectedBusinessType !== 'all' && p.businessType.key !== selectedBusinessType) {
        return false;
      }
      return true;
    });
  }, [allBusinessPins, countyFilter, selectedBusinessType]);

  const visibleSlotPins = useMemo(() => {
    return allSlotPins.filter((p) => {
      if (countyFilter !== 'All' && p.slot.county !== countyFilter) return false;
      if (statusFilter !== 'all' && p.slot.status !== statusFilter) return false;
      if (selectedBusinessType !== 'all' && p.businessType.key !== selectedBusinessType) {
        return false;
      }
      return true;
    });
  }, [allSlotPins, countyFilter, statusFilter, selectedBusinessType]);

  const countyStats = useMemo(() => {
    const stats: Record<
      string,
      { open: number; pending: number; claimed: number; businesses: number }
    > = {};
    for (const c of COUNTY_LIST) {
      stats[c.name] = { open: 0, pending: 0, claimed: 0, businesses: 0 };
    }
    for (const s of slots) {
      const entry = stats[s.county];
      if (!entry) continue;
      entry[s.status] += 1;
    }
    for (const p of allBusinessPins) {
      const entry = stats[p.account.county];
      if (entry) entry.businesses += 1;
    }
    return stats;
  }, [slots, allBusinessPins]);

  // Keep activeSlotPin synchronized when slot status/notes change
  useEffect(() => {
    if (!activeSlotPin) return;
    const updated = allSlotPins.find((p) => p.slot.id === activeSlotPin.slot.id);
    if (updated) {
      setActiveSlotPin(updated);
    }
  }, [allSlotPins, activeSlotPin]);

  // Keep activeBusinessPin synchronized when verified position updates
  useEffect(() => {
    if (!activeBusinessPin) return;
    const updated = allBusinessPins.find(
      (p) => p.account.crmId === activeBusinessPin.account.crmId
    );
    if (updated) {
      setActiveBusinessPin(updated);
    }
  }, [allBusinessPins, activeBusinessPin]);

  // Pan & open InfoWindow when user clicks a business from the list below the map
  useEffect(() => {
    if (!focusedAccountCrmId) return;
    const found = allBusinessPins.find((p) => p.account.crmId === focusedAccountCrmId);
    if (found) {
      setActiveSlotPin(null);
      setAnchorEl(null);
      setActiveBusinessPin(found);
      setPanTarget(found.position);
      setPinpointNote(null);
    }
    onClearFocusedAccount();
  }, [focusedAccountCrmId, allBusinessPins, onClearFocusedAccount]);

  const handleCountyClick = useCallback(
    (countyName: string) => {
      setActiveBusinessPin(null);
      setActiveSlotPin(null);
      setAnchorEl(null);
      setPanTarget(null);
      setPinpointNote(null);
      onSelectCounty(countyFilter === countyName ? 'All' : countyName);
    },
    [countyFilter, onSelectCounty]
  );

  const handleBusinessPinClick = useCallback(
    (item: MappedBusinessPin, markerEl: google.maps.marker.AdvancedMarkerElement | null) => {
      setActiveSlotPin(null);
      setActiveBusinessPin(item);
      setAnchorEl(markerEl);
      setPinpointNote(null);
    },
    []
  );

  const handleSlotPinClick = useCallback(
    (item: MappedSlotPin, markerEl: google.maps.marker.AdvancedMarkerElement | null) => {
      setActiveBusinessPin(null);
      setActiveSlotPin(item);
      setAnchorEl(markerEl);
      onSelectSlot(item.slot);
    },
    [onSelectSlot]
  );

  const handlePinpointBusiness = useCallback(
    async (account: AuditedAccount) => {
      if (!placesLib) {
        setPinpointNote('Places library is still loading. Try again in a moment.');
        return;
      }
      setPinpointingCrmId(account.crmId);
      setPinpointNote(null);
      try {
        const queryLocation = account.location.includes('IN')
          ? account.location
          : `${account.county} County, Indiana`;
        const response = await placesLib.Place.searchByText({
          textQuery: `${account.company} ${queryLocation}`,
          fields: ['displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          locationBias: CENTRAL_INDIANA_COUNTIES[account.county]?.bounds ?? CENTRAL_INDIANA_BOUNDS,
          maxResultCount: 1,
        });
        const match = response?.places?.[0];
        const loc = match?.location;
        if (!match || !loc) {
          setPinpointNote('No exact storefront address returned for this business.');
          return;
        }
        const exactPos: LatLngPoint = {
          lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
          lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
        };
        onVerifiedPlace(account.crmId, {
          position: exactPos,
          formattedAddress: match.formattedAddress ?? queryLocation,
          googleMapsURI: match.googleMapsURI ?? undefined,
        });
        setPanTarget(exactPos);
        setPinpointNote(null);
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setPinpointNote('Google Maps quota limit reached. Showing county placement.');
        } else {
          setPinpointNote('Could not verify exact street address right now.');
        }
      } finally {
        setPinpointingCrmId(null);
      }
    },
    [placesLib, onVerifiedPlace]
  );

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-[#070707]">
        <MapPin className="w-7 h-7 text-slate-400 dark:text-zinc-500 mb-2" />
        <p className="text-sm font-semibold text-slate-800 dark:text-white">
          Unable to load Google Maps right now
        </p>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-md">
          Check your network connection or Google Maps Platform API key configuration. You can still
          manage all 7 counties and 42 territory slots below.
        </p>
      </div>
    );
  }

  const activeCountyGeo =
    countyFilter !== 'All' ? CENTRAL_INDIANA_COUNTIES[countyFilter] ?? null : null;
  const activeCountyStats = activeCountyGeo ? countyStats[activeCountyGeo.name] : null;
  const hoveredCountyStats = hoveredCounty ? countyStats[hoveredCounty] : null;

  return (
    <div className="relative h-full w-full">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={CENTRAL_INDIANA_CENTER}
        defaultZoom={9}
        colorScheme={darkMode ? ColorScheme.DARK : ColorScheme.LIGHT}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        clickableIcons={false}
        onClick={() => {
          setActiveBusinessPin(null);
          setActiveSlotPin(null);
          setAnchorEl(null);
        }}
        className="w-full h-full"
      >
        <CameraController
          countyFilter={countyFilter}
          panTarget={panTarget}
          resetSignal={resetSignal}
        />

        {/* 7 Clickable Central Indiana County Polygons */}
        {COUNTY_LIST.map((county) => {
          const isSelected = countyFilter === county.name;
          const isHovered = hoveredCounty === county.name;
          const isDimmed = countyFilter !== 'All' && !isSelected;

          const fillColor = isSelected
            ? darkMode
              ? '#FFFFFF'
              : '#B91C1C'
            : isHovered
            ? darkMode
              ? '#D4D4D8'
              : '#DC2626'
            : darkMode
            ? '#27272A'
            : '#991B1B';

          const fillOpacity = isSelected ? 0.16 : isHovered ? 0.2 : isDimmed ? 0.03 : 0.07;
          const strokeColor = isSelected
            ? darkMode
              ? '#FFFFFF'
              : '#B91C1C'
            : isHovered
            ? darkMode
              ? '#E4E4E7'
              : '#DC2626'
            : darkMode
            ? '#71717A'
            : '#64748B';
          const strokeWeight = isSelected ? 3 : isHovered ? 2.5 : 1.5;

          return (
            <Polygon
              key={county.name}
              paths={county.polygon}
              clickable={true}
              fillColor={fillColor}
              fillOpacity={fillOpacity}
              strokeColor={strokeColor}
              strokeOpacity={isDimmed ? 0.35 : 0.9}
              strokeWeight={strokeWeight}
              zIndex={isSelected ? 4 : isHovered ? 3 : 1}
              onClick={() => handleCountyClick(county.name)}
              onMouseOver={() => setHoveredCounty(county.name)}
              onMouseOut={() =>
                setHoveredCounty((prev) => (prev === county.name ? null : prev))
              }
            />
          );
        })}

        {/* Clickable County Name Labels when viewing all 7 counties */}
        {countyFilter === 'All' &&
          COUNTY_LIST.map((county) => {
            const st = countyStats[county.name];
            return (
              <AdvancedMarker
                key={`label-${county.name}`}
                position={county.labelPosition}
                zIndex={2}
                onClick={() => handleCountyClick(county.name)}
              >
                <div className="px-2 py-0.5 rounded dark:rounded-xs bg-white/92 dark:bg-[#0E0E0E]/95 border border-slate-300/90 dark:border-zinc-700 shadow-xs text-[11px] font-semibold text-slate-900 dark:text-white whitespace-nowrap select-none cursor-pointer hover:border-[#B91C1C] dark:hover:border-white transition-colors">
                  <span>{county.name}</span>
                  <span className="text-slate-400 dark:text-zinc-600 mx-1">·</span>
                  <span className="font-mono-tabular text-slate-600 dark:text-zinc-300">
                    {layerMode === 'businesses' ? st?.businesses ?? 0 : `${st?.open ?? 0}/6`}
                  </span>
                </div>
              </AdvancedMarker>
            );
          })}

        {/* Business Pins (Color-coded by Business Type) */}
        {layerMode === 'businesses' &&
          visibleBusinessPins.map((item, idx) => {
            const isSelected = activeBusinessPin?.account.crmId === item.account.crmId;
            return (
              <BusinessPinMarker
                key={item.account.crmId}
                item={item}
                isSelected={isSelected}
                zIndex={isSelected ? 1000 : 20 + idx}
                onClickPin={handleBusinessPinClick}
              />
            );
          })}

        {/* Territory Trade Slot Pins (Color-coded by Commercial Trade) */}
        {layerMode === 'slots' &&
          visibleSlotPins.map((item, idx) => {
            const isSelected =
              activeSlotPin?.slot.id === item.slot.id || selectedSlotId === item.slot.id;
            return (
              <SlotPinMarker
                key={item.slot.id}
                item={item}
                isSelected={isSelected}
                zIndex={isSelected ? 1000 : 20 + idx}
                onClickPin={handleSlotPinClick}
              />
            );
          })}

        {/* Anchored InfoWindow for Selected Business Pin */}
        {layerMode === 'businesses' && activeBusinessPin && (
          <InfoWindow
            anchor={anchorEl ?? undefined}
            position={anchorEl ? undefined : activeBusinessPin.position}
            maxWidth={310}
            onCloseClick={() => {
              setActiveBusinessPin(null);
              setAnchorEl(null);
            }}
          >
            <div className="p-1 text-slate-900 space-y-2 min-w-[240px]">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeBusinessPin.businessType.pinColor }}
                  />
                  <span>{activeBusinessPin.businessType.label}</span>
                </div>
                <div className="text-sm font-bold text-slate-900 leading-snug">
                  {activeBusinessPin.account.company}
                </div>
                <div className="text-xs text-slate-600">
                  {activeBusinessPin.account.vertical} · {activeBusinessPin.account.county} County
                </div>
              </div>

              <div className="text-xs text-slate-700 space-y-1 border-t border-slate-200 pt-2">
                <div>
                  <span className="font-semibold text-slate-900">Area: </span>
                  {verifiedPlaces[activeBusinessPin.account.crmId]?.formattedAddress ??
                    `${activeBusinessPin.account.location} (County territory pin)`}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Contact: </span>
                  {activeBusinessPin.account.decisionMaker}
                </div>
                <div className="font-mono-tabular">
                  <span className="font-sans font-semibold text-slate-900">Phone: </span>
                  {activeBusinessPin.account.phone}
                </div>
                <div className="text-[11px] text-slate-600 leading-relaxed pt-0.5">
                  {activeBusinessPin.account.auditFinding}
                </div>
              </div>

              {pinpointNote && (
                <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                  {pinpointNote}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onJumpToAccountCall(activeBusinessPin.account.company)}
                  className="px-2.5 py-1.5 rounded-md bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  Open in Calls
                </button>

                {verifiedPlaces[activeBusinessPin.account.crmId]?.googleMapsURI ? (
                  <a
                    href={verifiedPlaces[activeBusinessPin.account.crmId].googleMapsURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={pinpointingCrmId === activeBusinessPin.account.crmId}
                    onClick={() => handlePinpointBusiness(activeBusinessPin.account)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {pinpointingCrmId === activeBusinessPin.account.crmId ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Crosshair className="w-3 h-3" />
                    )}
                    <span>Pinpoint Address</span>
                  </button>
                )}
              </div>
            </div>
          </InfoWindow>
        )}

        {/* Anchored InfoWindow for Selected Territory Slot Pin */}
        {layerMode === 'slots' && activeSlotPin && (
          <InfoWindow
            anchor={anchorEl ?? undefined}
            position={anchorEl ? undefined : activeSlotPin.position}
            maxWidth={300}
            onCloseClick={() => {
              setActiveSlotPin(null);
              setAnchorEl(null);
            }}
          >
            <div className="p-1 text-slate-900 space-y-2.5 min-w-[235px]">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeSlotPin.businessType.pinColor }}
                  />
                  <span>{activeSlotPin.slot.county} County Slot</span>
                </div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {activeSlotPin.slot.trade}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Status: <span className="font-semibold text-slate-900">{SLOT_STATUS_LABELS[activeSlotPin.slot.status]}</span>
                </div>
              </div>

              {activeSlotPin.slot.partnerNotes && (
                <p className="text-xs text-slate-600 border-t border-slate-200 pt-1.5">
                  {activeSlotPin.slot.partnerNotes}
                </p>
              )}

              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(['open', 'pending', 'claimed'] as TerritoryStatus[]).map((st) => {
                  const active = activeSlotPin.slot.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        onUpdateSlotStatus(
                          activeSlotPin.slot.id,
                          st,
                          activeSlotPin.slot.partnerNotes
                        )
                      }
                      className={`px-2 py-1 rounded text-[11px] font-semibold capitalize border cursor-pointer ${
                        active
                          ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onJumpToCountyCalls(activeSlotPin.slot.county)}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Dial {activeSlotPin.slot.county} County Accounts
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Top-Left Contextual County Overlay Card */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-[300px]">
        {activeCountyGeo && activeCountyStats ? (
          <div className="pointer-events-auto rounded-lg dark:rounded-xs bg-white/95 dark:bg-[#0E0E0E]/95 backdrop-blur border border-slate-200 dark:border-zinc-700 shadow-sm px-3.5 py-2.5 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeCountyGeo.name} County
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {activeCountyGeo.keyCities}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectCounty('All')}
                className="text-[11px] font-semibold text-[#B91C1C] dark:text-white hover:underline whitespace-nowrap cursor-pointer"
              >
                All 7
              </button>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums dark:font-mono-tabular text-slate-600 dark:text-zinc-300">
              <span>
                <strong className="text-slate-900 dark:text-white">
                  {activeCountyStats.businesses}
                </strong>{' '}
                businesses
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-emerald-700 dark:text-white">
                  {activeCountyStats.open}
                </strong>{' '}
                open
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-amber-700 dark:text-zinc-300">
                  {activeCountyStats.pending}
                </strong>{' '}
                pending
              </span>
            </div>
            <button
              type="button"
              onClick={() => onJumpToCountyCalls(activeCountyGeo.name)}
              className="w-full px-3 py-1.5 rounded-md dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Dial {activeCountyGeo.name} County
            </button>
          </div>
        ) : hoveredCounty && hoveredCountyStats ? (
          <div className="rounded-lg dark:rounded-xs bg-white/95 dark:bg-[#0E0E0E]/95 backdrop-blur border border-slate-200 dark:border-zinc-700 shadow-sm px-3 py-2">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              {hoveredCounty} County
            </div>
            <div className="text-[11px] text-slate-600 dark:text-zinc-400 tabular-nums dark:font-mono-tabular mt-0.5">
              {hoveredCountyStats.businesses} businesses · {hoveredCountyStats.open} open slots · Click to zoom
            </div>
          </div>
        ) : (
          <div className="rounded-lg dark:rounded-xs bg-white/92 dark:bg-[#0E0E0E]/95 backdrop-blur border border-slate-200 dark:border-zinc-700 shadow-xs px-3 py-2 text-xs text-slate-700 dark:text-zinc-300">
            Click any county to focus or click a colored pin for details
          </div>
        )}
      </div>
    </div>
  );
};

export const CentralIndianaTerritoryMap: React.FC<CentralIndianaTerritoryMapProps> = (props) => {
  const [layerMode, setLayerMode] = useState<MapPinLayer>('businesses');
  const [selectedBusinessType, setSelectedBusinessType] = useState<BusinessTypeKey | 'all'>('all');
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [verifiedPlaces, setVerifiedPlaces] = useState<Record<string, VerifiedPlaceRecord>>({});

  const verifiedPositions = useMemo(() => {
    const out: Record<string, LatLngPoint> = {};
    for (const [crmId, rec] of Object.entries(verifiedPlaces)) {
      out[crmId] = rec.position;
    }
    return out;
  }, [verifiedPlaces]);

  const allBusinessPins = useMemo(
    () => buildMappedBusinessPins(props.accounts, verifiedPositions),
    [props.accounts, verifiedPositions]
  );

  const allSlotPins = useMemo(() => buildMappedSlotPins(props.slots), [props.slots]);

  // Count pins per business type in the active county scope
  const countsByType = useMemo(() => {
    const counts: Record<BusinessTypeKey, number> = {
      roofing: 0,
      hvac: 0,
      electrical: 0,
      plumbing: 0,
      paving: 0,
      janitorial: 0,
      fireSecurity: 0,
      industrial: 0,
    };
    if (layerMode === 'businesses') {
      for (const p of allBusinessPins) {
        if (props.countyFilter !== 'All' && p.account.county !== props.countyFilter) continue;
        counts[p.businessType.key] += 1;
      }
    } else {
      for (const p of allSlotPins) {
        if (props.countyFilter !== 'All' && p.slot.county !== props.countyFilter) continue;
        if (props.statusFilter !== 'all' && p.slot.status !== props.statusFilter) continue;
        counts[p.businessType.key] += 1;
      }
    }
    return counts;
  }, [layerMode, allBusinessPins, allSlotPins, props.countyFilter, props.statusFilter]);

  const legendTypes = useMemo(() => {
    if (layerMode === 'slots') {
      return BUSINESS_TYPE_LIST.filter((t) => Boolean(t.tradeName));
    }
    return BUSINESS_TYPE_LIST;
  }, [layerMode]);

  const activePinCount = useMemo(() => {
    if (selectedBusinessType === 'all') {
      return Object.values(countsByType).reduce((sum, n) => sum + n, 0);
    }
    return countsByType[selectedBusinessType] ?? 0;
  }, [countsByType, selectedBusinessType]);

  const handleResetView = () => {
    props.onSelectCounty('All');
    setSelectedBusinessType('all');
    setResetSignal((n) => n + 1);
  };

  return (
    <section
      aria-label="Central Indiana Territories Map"
      className="bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden"
    >
      {/* Map Controls Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#070707] border border-slate-200 dark:border-zinc-800 rounded-lg dark:rounded-xs">
            <button
              type="button"
              onClick={() => {
                setLayerMode('businesses');
                setSelectedBusinessType('all');
              }}
              className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                layerMode === 'businesses'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Businesses ({allBusinessPins.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLayerMode('slots');
                setSelectedBusinessType('all');
              }}
              className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                layerMode === 'slots'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Territory Slots ({allSlotPins.length})</span>
            </button>
          </div>

          <div className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums dark:font-mono-tabular">
            Showing <strong className="text-slate-800 dark:text-white">{activePinCount}</strong>{' '}
            {layerMode === 'businesses' ? 'business pins' : 'slot pins'}
            {props.countyFilter !== 'All' ? ` in ${props.countyFilter} County` : ' across 7 counties'}
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="px-3 py-1.5 rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-900 text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Map</span>
        </button>
      </div>

      {/* Interactive Google Map Canvas (Explicit CSS Height per CF2) */}
      <div className="h-[460px] sm:h-[520px] lg:h-[560px] w-full bg-slate-100 dark:bg-[#070707]">
        {GOOGLE_MAPS_API_KEY ? (
          <APIProvider
            apiKey={GOOGLE_MAPS_API_KEY}
            libraries={['marker', 'places']}
            language="en"
            region="US"
          >
            <InnerTerritoryMap
              {...props}
              layerMode={layerMode}
              selectedBusinessType={selectedBusinessType}
              resetSignal={resetSignal}
              verifiedPlaces={verifiedPlaces}
              onVerifiedPlace={(crmId, rec) =>
                setVerifiedPlaces((prev) => ({ ...prev, [crmId]: rec }))
              }
            />
          </APIProvider>
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
            <MapPin className="w-7 h-7 text-slate-400 dark:text-zinc-500 mb-2" />
            <p className="text-sm font-semibold text-slate-800 dark:text-white">
              Google Maps API key not detected
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-md">
              Configure VITE_GOOGLE_MAPS_API_KEY in your environment to render the interactive
              Central Indiana county map.
            </p>
          </div>
        )}
      </div>

      {/* Color-Coded Business Type Pin Legend & Filter Bar */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-[#090909] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300 dark:font-mono-tabular dark:uppercase dark:tracking-wider">
            Business Type Color Pins
          </span>
          {selectedBusinessType !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedBusinessType('all')}
              className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline cursor-pointer"
            >
              Show all types
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedBusinessType('all')}
            className={`px-2.5 py-1.5 rounded-md dark:rounded-xs border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              selectedBusinessType === 'all'
                ? 'bg-[#B91C1C] text-white border-[#B91C1C] dark:bg-white dark:text-black dark:border-white'
                : 'bg-white dark:bg-[#141414] text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:border-slate-300 dark:hover:border-zinc-500'
            }`}
          >
            All Types
          </button>

          {legendTypes.map((type) => {
            const active = selectedBusinessType === type.key;
            const count = countsByType[type.key] ?? 0;
            return (
              <button
                key={type.key}
                type="button"
                onClick={() =>
                  setSelectedBusinessType((prev) => (prev === type.key ? 'all' : type.key))
                }
                className={`px-2.5 py-1.5 rounded-md dark:rounded-xs border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-black dark:border-white'
                    : 'bg-white dark:bg-[#141414] text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:border-slate-400 dark:hover:border-zinc-500'
                }`}
              >
                <span
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold text-white shrink-0"
                  style={{ backgroundColor: type.pinColor }}
                  aria-hidden="true"
                >
                  {type.glyph}
                </span>
                <span>{type.shortLabel}</span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    active ? 'opacity-80' : 'text-slate-400 dark:text-zinc-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

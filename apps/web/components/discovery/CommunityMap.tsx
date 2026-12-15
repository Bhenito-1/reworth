"use client";

import { useEffect, useRef, useState } from "react";

type LatLng = { lat: number; lng: number };
type GoogleMapApi = {
  Map: new (element: HTMLElement, options: Record<string, unknown>) => { fitBounds: (bounds: unknown, padding?: number) => void };
  importLibrary: (name: "geocoding") => Promise<Record<string, unknown>>;
  Geocoder: new () => {
    geocode: (
      request: { address: string },
      callback: (results: Array<{ geometry: { location: { lat: () => number; lng: () => number } } }> | null, status: string) => void,
    ) => void;
  };
  Marker: new (options: Record<string, unknown>) => { setMap: (map: unknown | null) => void };
  LatLngBounds: new () => { extend: (point: LatLng) => void };
};

type GoogleWindow = Window & {
  google?: { maps: GoogleMapApi };
  rewWorthMapsReady?: () => void;
};

let mapsScript: Promise<void> | null = null;

function ensureMapsScript(): Promise<void> {
  if ((window as GoogleWindow).google?.maps?.Map) return Promise.resolve();
  if (mapsScript) return mapsScript;
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error("Google Maps is not configured"));
  mapsScript = new Promise<void>((resolve, reject) => {
    const script = document.querySelector<HTMLScriptElement>("script[data-google-places]");
    if (script) {
      script.addEventListener("load", () => {
        if ((window as GoogleWindow).google?.maps?.Map) resolve();
        else reject(new Error("Google Maps loaded without its map library"));
      }, { once: true });
      script.addEventListener("error", () => reject(new Error("Google Maps could not load")), { once: true });
      return;
    }
    const googleWindow = window as GoogleWindow;
    const timeout = window.setTimeout(() => {
      mapsScript = null;
      reject(new Error("Google Maps did not finish initializing. Check the browser console for a Google API key or billing error."));
    }, 15_000);
    googleWindow.rewWorthMapsReady = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    const tag = document.createElement("script");
    tag.dataset.googlePlaces = "true";
    tag.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places,geocoding,marker&loading=async&callback=rewWorthMapsReady`;
    tag.async = true;
    tag.onerror = () => {
      window.clearTimeout(timeout);
      mapsScript = null;
      reject(new Error("Google Maps script could not load. Check the browser console and API key restrictions."));
    };
    document.head.appendChild(tag);
  });
  return mapsScript;
}

export function CommunityMap({ communities }: { communities: string[] }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const communityKey = communities.join("|");

  useEffect(() => {
    if (!mapElement.current) return;
    let cancelled = false;
    const markers: Array<{ setMap: (map: unknown | null) => void }> = [];
    void ensureMapsScript()
      .then(async () => {
        const google = (window as GoogleWindow).google;
        if (cancelled) return;
        if (!mapElement.current || !google?.maps?.Map) {
          throw new Error("Google Maps loaded, but the map library is unavailable. Check the browser console for a Google API error.");
        }
        const maps = google.maps;
        const geocodingLibrary = await maps.importLibrary("geocoding") as { Geocoder: GoogleMapApi["Geocoder"] };
        if (cancelled) return;
        const map = new maps.Map(mapElement.current, {
          center: { lat: 6.5244, lng: 3.3792 },
          zoom: 10,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: false,
          gestureHandling: "cooperative",
        });
        const geocoder = new geocodingLibrary.Geocoder();
        const bounds = new maps.LatLngBounds();
        let resolved = 0;
        const visibleCommunities = communityKey ? communityKey.split("|").slice(0, 5) : [];
        const finish = () => {
          resolved += 1;
          if (resolved === visibleCommunities.length && markers.length > 0) map.fitBounds(bounds, 36);
        };
        visibleCommunities.forEach((community) => {
          geocoder.geocode({ address: `${community}, Lagos, Nigeria` }, (results, status) => {
            if (cancelled) return;
            const location = status === "OK" ? results?.[0]?.geometry.location : undefined;
            if (location) {
              const point = { lat: location.lat(), lng: location.lng() };
              bounds.extend(point);
              markers.push(new maps.Marker({ map, position: point, title: community }));
            }
            finish();
          });
        });
      })
      .catch((error: unknown) => {
        console.error("[CommunityMap] Google Maps initialization failed", error);
        if (!cancelled) setMapError(error instanceof Error ? error.message : "Google Maps could not initialize");
      });
    return () => {
      cancelled = true;
      markers.forEach((marker) => marker.setMap(null));
    };
  }, [communityKey]);

  return (
    <div className="relative min-h-48 overflow-hidden rounded-3xl border border-[var(--rw-border)] bg-[#e4efe4]">
      <div ref={mapElement} className="absolute inset-0 h-full w-full" aria-label="Map of active ReWorth communities in Lagos" />
      {mapError ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[#e4efe4] px-5 text-center text-sm text-[var(--rw-ink-muted)]">
          Map unavailable: {mapError}
        </div>
      ) : null}
      <p className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-[var(--rw-bg-elevated)]/95 px-3 py-1 text-xs font-semibold shadow-sm">
        {communities.length ? `Active communities: ${communities.slice(0, 5).join(" · ")}` : "Lagos communities"}
      </p>
    </div>
  );
}

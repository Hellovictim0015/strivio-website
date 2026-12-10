"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { distanceKm } from "@/lib/geo";

const LocationContext = createContext({ location: null, status: "idle", refresh: () => {} });
const STORAGE_KEY = "striveo_user_location";

// Tracks the device's live location (browser geolocation watch) so "nearby"
// results follow the user as they move, instead of using a fixed city.
export function LocationProvider({ children }) {
  const [location, setLocation] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | locating | granted | denied | unsupported | error
  const watchRef = useRef(null);

  const start = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unsupported");
      return;
    }
    if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    setStatus("locating");
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setStatus("granted");
        setLocation((prev) => {
          const next = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, at: Date.now() };
          // Ignore tiny GPS jitter (< 50 m) so lists don't re-sort constantly.
          if (prev && distanceKm(prev.lat, prev.lng, next.lat, next.lng) < 0.05) return prev;
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      },
      (err) => setStatus(err.code === 1 ? "denied" : "error"),
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 }
    );
  }, []);

  useEffect(() => {
    // Show the last known position immediately while a fresh fix is acquired.
    try {
      const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (cached && Number.isFinite(cached.lat) && Number.isFinite(cached.lng)) setLocation(cached);
    } catch {}
    start();
    return () => {
      if (watchRef.current != null && navigator.geolocation) navigator.geolocation.clearWatch(watchRef.current);
    };
  }, [start]);

  return <LocationContext.Provider value={{ location, status, refresh: start }}>{children}</LocationContext.Provider>;
}

export function useUserLocation() {
  return useContext(LocationContext);
}

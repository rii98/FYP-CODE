import { useEffect, useRef, useState } from "react";

const LEAFLET_CSS_ID = "leaflet-css";
const LEAFLET_JS_ID = "leaflet-js";

const ensureLeaflet = () =>
  new Promise((resolve, reject) => {
    if (window.L) {
      resolve(window.L);
      return;
    }

    if (!document.getElementById(LEAFLET_CSS_ID)) {
      const link = document.createElement("link");
      link.id = LEAFLET_CSS_ID;
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    const existing = document.getElementById(LEAFLET_JS_ID);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.L));
      existing.addEventListener("error", () => reject(new Error("Failed to load Leaflet")));
      return;
    }

    const script = document.createElement("script");
    script.id = LEAFLET_JS_ID;
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error("Failed to load Leaflet"));
    document.body.appendChild(script);
  });

const toLatLng = (point) => {
  if (!point) return null;
  const lat = Number(point.lat ?? point.latitude);
  const lng = Number(point.lng ?? point.longitude);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return [lat, lng];
};

const interpolate = (start, end, t) => [
  start[0] + (end[0] - start[0]) * t,
  start[1] + (end[1] - start[1]) * t
];

const sqDist = (a, b) => {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
};

const snapToRoute = (point, routePoints) => {
  if (!point || !Array.isArray(routePoints) || routePoints.length === 0) {
    return point;
  }

  let closest = routePoints[0];
  let best = sqDist(point, closest);

  for (let i = 1; i < routePoints.length; i += 1) {
    const d = sqDist(point, routePoints[i]);
    if (d < best) {
      best = d;
      closest = routePoints[i];
    }
  }

  return closest;
};

const fetchOsrmRoute = async (from, to) => {
  if (!from || !to) return null;
  const url = `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`;
  const response = await fetch(url);
  if (!response.ok) return null;
  const data = await response.json();
  const coordinates = data?.routes?.[0]?.geometry?.coordinates;
  if (!Array.isArray(coordinates)) return null;
  return coordinates.map(([lng, lat]) => [lat, lng]);
};

export default function LiveGoogleBusMap({ currentLocation, source, destination, history = [] }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const routeRef = useRef(null);
  const historyRef = useRef(null);
  const animationRef = useRef(null);
  const markerPosRef = useRef(null);
  const routePointsRef = useRef([]);
  const [error, setError] = useState("");

  useEffect(() => {
    ensureLeaflet()
      .then((L) => {
        if (!mapContainerRef.current || mapRef.current) return;

        const center = toLatLng(currentLocation) || toLatLng(source) || [27.7172, 85.324];
        mapRef.current = L.map(mapContainerRef.current).setView(center, 11);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap contributors"
        }).addTo(mapRef.current);

        const busIcon = L.divIcon({
          className: "",
          html: `<div style="width:18px;height:18px;border-radius:9999px;background:#ef4444;border:3px solid #fff;box-shadow:0 0 0 2px rgba(17,24,39,.25);"></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        });

        markerRef.current = L.marker(center, { icon: busIcon }).addTo(mapRef.current);
        markerPosRef.current = center;
        routeRef.current = L.polyline([], { color: "#1d4ed8", weight: 5, opacity: 0.8 }).addTo(mapRef.current);
        historyRef.current = L.polyline([], { color: "#0ea5e9", weight: 4, opacity: 0.65 }).addTo(mapRef.current);
      })
      .catch((err) => setError(err.message || "Failed to initialize map"));

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeRef.current;
    if (!map || !routeLayer) return;

    const from = toLatLng(source);
    const to = toLatLng(destination);
    if (!from || !to) return;

    fetchOsrmRoute(from, to)
      .then((routePoints) => {
        if (!routePoints || !routeRef.current || !mapRef.current) return;
        routeRef.current.setLatLngs(routePoints);
        routePointsRef.current = routePoints;
      })
      .catch(() => {});
  }, [source, destination]);

  useEffect(() => {
    const historyLayer = historyRef.current;
    if (!historyLayer) return;
    const points = history.map((p) => toLatLng(p)).filter(Boolean);
    historyLayer.setLatLngs(points);
  }, [history]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const rawNext = toLatLng(currentLocation);
    const next = snapToRoute(rawNext, routePointsRef.current);
    if (!next) return;

    if (!markerPosRef.current) {
      marker.setLatLng(next);
      markerPosRef.current = next;
      map.panTo(next);
      return;
    }

    const start = markerPosRef.current;
    const startedAt = performance.now();
    const durationMs = 1300;

    if (animationRef.current) cancelAnimationFrame(animationRef.current);

    const animate = (now) => {
      const t = Math.min((now - startedAt) / durationMs, 1);
      const pos = interpolate(start, next, t);
      marker.setLatLng(pos);
      if (t < 1) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        markerPosRef.current = next;
      }
    };

    animationRef.current = requestAnimationFrame(animate);
    map.panTo(next, { animate: true, duration: 1.2 });
  }, [currentLocation]);

  if (error) {
    return (
      <div className="h-96 rounded-xl border border-red-200 bg-red-50 flex items-center justify-center text-red-700 px-4 text-center">
        {error}
      </div>
    );
  }

  return <div ref={mapContainerRef} className="w-full h-96 rounded-xl border border-gray-200 overflow-hidden bg-gray-100" />;
}

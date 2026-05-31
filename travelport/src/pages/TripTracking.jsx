import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { trackingAPI } from "../utils/api";
import LiveGoogleBusMap from "../components/tracking/LiveGoogleBusMap";

export default function TripTracking() {
  const { tripId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchTracking = async () => {
    try {
      const response = await trackingAPI.getTripTracking(tripId);
      setData(response.data);
      setLastUpdated(new Date());
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load live tracking");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTracking();
    const timer = setInterval(fetchTracking, 15000);
    return () => clearInterval(timer);
  }, [tripId]);

  const etaText = useMemo(() => {
    if (data?.trip?.status === "completed") return "Trip completed";
    const mins = data?.tracking?.etaMinutes;
    if (mins === null || mins === undefined) return "N/A";
    if (mins <= 0) return "Arriving now";
    return `${mins} min`;
  }, [data]);

  const busStatusLabel = useMemo(() => {
    const raw = String(data?.tracking?.busStatus || '');
    const labels = {
      'SCHEDULED':       '🕐 At Departure Station',
      'MOVING':          '🚌 En Route',
      'ON_TIME':         '🚌 En Route — On Time',
      'ARRIVED':         '📍 Arrived at Destination',
      'DELAYED':         '⚠️ Running Delayed',
      'WAITING_AT_STOP': '⏳ Boarding — Waiting for Passengers',
      'COMPLETED':       '✅ Trip Completed',
      'CANCELLED':       '❌ Booking Cancelled',
    };
    return labels[raw] || raw;
  }, [data]);

  const pickupStage = useMemo(() => {
    if (data?.trip?.status === "completed") {
      return "Trip completed";
    }

    const waitingStage = data?.tracking?.waitingStage;
    if (waitingStage?.isWaiting) {
      return `Boarding — bus waiting for passengers (${waitingStage.remainingWaitMinutes} min left)`;
    }

    const mins = data?.tracking?.etaToPickupMinutes;
    if (mins === null || mins === undefined) {
      return "Arrival ETA unavailable";
    }

    if (mins <= 30 && mins > 0) {
      return `Approaching destination (${mins} min away)`;
    }

    if (mins <= 0) {
      return "Bus reached destination";
    }

    return `En route (${mins} min to destination)`;
  }, [data]);

  const isCompleted = data?.trip?.status === "completed";

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">Loading live tracking...</div>;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-3xl mx-auto bg-white border border-red-100 rounded-xl p-6">
          <h1 className="text-xl font-bold text-red-600">Tracking unavailable</h1>
          <p className="mt-2 text-gray-700">{error}</p>
          <Link to="/profile" className="mt-4 inline-block text-blue-600 hover:underline">
            Back to profile
          </Link>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-3xl mx-auto bg-white border border-emerald-100 rounded-xl p-6">
          <h1 className="text-xl font-bold text-emerald-700">Tracking not available</h1>
          <p className="mt-2 text-gray-700">Trip completed.</p>
          <p className="mt-3 text-sm text-gray-500">
            Trip #{data.trip.id} | {data.trip.route.source} -&gt; {data.trip.route.destination}
          </p>
          <Link to="/profile?tab=bookings&section=history" className="mt-4 inline-block text-blue-600 hover:underline">
            Back to booking history
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h1 className="text-2xl font-bold text-gray-900">Live Bus Tracking</h1>
          <p className="text-gray-600 mt-1">
            Trip #{data.trip.id} | {data.trip.route.source} -> {data.trip.route.destination}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-gray-500 text-sm">Bus</div>
            <div className="font-semibold text-gray-900 mt-1">
              {data.trip.bus.busNumber} - {data.trip.bus.busName}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-gray-500 text-sm">ETA</div>
            <div className="font-semibold text-gray-900 mt-1">{etaText}</div>
            <div className="text-xs mt-1 text-gray-500">
              To drop-off ({data.tracking.pickupPoint?.label || `${data.trip.route.destination} Bus Park`}):{" "}
              {data.tracking.etaToPickupMinutes !== null && data.tracking.etaToPickupMinutes !== undefined
                ? `${data.tracking.etaToPickupMinutes} min`
                : "N/A"}
            </div>
          </div>
          <div className={`rounded-xl border p-4 ${
            data.tracking.busStatus === 'DELAYED' ? 'bg-orange-50 border-orange-200' :
            data.tracking.busStatus === 'ARRIVED' || data.tracking.busStatus === 'COMPLETED' ? 'bg-emerald-50 border-emerald-200' :
            data.tracking.busStatus === 'WAITING_AT_STOP' ? 'bg-amber-50 border-amber-200' :
            data.tracking.busStatus === 'MOVING' || data.tracking.busStatus === 'ON_TIME' ? 'bg-blue-50 border-blue-200' :
            'bg-white border-gray-200'
          }`}>
            <div className="text-gray-500 text-sm">Status</div>
            <div className="font-semibold text-gray-900 mt-1">{busStatusLabel}</div>
            <div className={`text-xs mt-1 ${isCompleted || data.tracking.gpsOnline ? "text-green-600" : "text-orange-600"}`}>
              GPS: {isCompleted ? "Completed" : data.tracking.gpsOnline ? "Online" : `Offline (${data.tracking.gpsStaleMinutes || 0} min stale)`}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-gray-500 text-sm">Progress</div>
            <div className="font-semibold text-gray-900 mt-1">
              {data.tracking.progressPct !== null && data.tracking.progressPct !== undefined
                ? (
                  <>
                    {Math.round(data.tracking.progressPct)}%
                    <div className="mt-1 h-1.5 w-full rounded-full bg-gray-200">
                      <div
                        className="h-1.5 rounded-full bg-blue-500 transition-all"
                        style={{ width: `${Math.round(data.tracking.progressPct)}%` }}
                      />
                    </div>
                  </>
                )
                : <span className="text-gray-400 text-xs">Unavailable</span>
              }
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-blue-200 p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-700">
                {data.tracking.waitingStage?.isWaiting ? "Boarding Stage" : "Arrival Stage"}
              </p>
              <h2 className="mt-1 text-xl font-bold text-gray-900">{pickupStage}</h2>
              <p className="mt-2 text-sm text-gray-600">
                Boarding: {data.tracking.boardingPoint?.label || data.trip.route.source} • Drop-off: {data.tracking.pickupPoint?.label || `${data.trip.route.destination} Bus Park`}
              </p>
            </div>
            <div className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
              data.tracking.waitingStage?.isWaiting ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"
            }`}>
              {isCompleted
                ? "Tracking closed after completion"
                : data.tracking.waitingStage?.isWaiting
                ? `Bus is boarding at ${data.trip.route.source} for up to ${data.tracking.waitingStage.waitWindowMinutes} minutes`
                : "Trip ends on arrival at drop-off"}
            </div>
          </div>

          {data.tracking.waitingStage?.isWaiting && (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl bg-amber-50 px-4 py-3">
                <div className="text-xs uppercase tracking-wide text-amber-700">Waiting Started</div>
                <div className="mt-1 font-semibold text-gray-900">
                  {data.tracking.waitingStage.startedAt ? new Date(data.tracking.waitingStage.startedAt).toLocaleTimeString() : "N/A"}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 px-4 py-3">
                <div className="text-xs uppercase tracking-wide text-amber-700">Waiting Ends</div>
                <div className="mt-1 font-semibold text-gray-900">
                  {data.tracking.waitingStage.endsAt ? new Date(data.tracking.waitingStage.endsAt).toLocaleTimeString() : "N/A"}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 px-4 py-3">
                <div className="text-xs uppercase tracking-wide text-amber-700">Minutes Left</div>
                <div className="mt-1 font-semibold text-gray-900">
                  {data.tracking.waitingStage.remainingWaitMinutes}
                </div>
              </div>
            </div>
          )}
        </div>

        <LiveGoogleBusMap
          currentLocation={data.tracking.currentLocation}
          source={data.tracking.routeLine.source}
          destination={data.tracking.routeLine.destination}
          history={data.tracking.history}
        />

        <div className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-600">
          Last refresh: {lastUpdated ? lastUpdated.toLocaleTimeString() : "-"} | Polling every 15 seconds
        </div>
      </div>
    </div>
  );
}

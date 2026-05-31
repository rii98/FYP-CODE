# Admin Module Migration Notes

## 1. Prisma Model Shift
- Legacy scheduling/booking relations were replaced with normalized `Route -> Trip -> Booking -> BookingSeat`.
- `Bus` now has first-class seat layout via `BusSeat` and immutable `busNumber` uniqueness.
- Status fields migrated from loose strings to constrained enums:
  - `BusStatus`, `RouteStatus`, `TripStatus`, `BookingStatus`, `PaymentStatus`.
- Seat double-book protection added with database uniqueness:
  - `BookingSeat @@unique([tripId, seatNumber])`.

## 2. Auth/Role Shift
- Roles moved to enum (`ADMIN`, `PASSENGER`, `STAFF`).
- Admin-only checks must compare against uppercase enum values.
- Auth provider also uses enum (`LOCAL`, `GOOGLE`).

## 3. Data Migration Checklist (old -> new)
1. Backup existing database.
2. Run schema migration to create/update `Trip`, `BookingSeat`, `PasswordResetToken`, `Payment` and enum columns.
3. Map legacy schedule rows to `Trip` rows:
   - carry bus/route/date/time/fare/seat counts.
4. Map legacy booking seat data into `BookingSeat`.
5. Convert legacy status strings to enum-safe values:
   - `active` -> `ACTIVE`, `cancelled` -> `CANCELLED`, etc.
6. Normalize user roles to uppercase enum values.
7. Verify uniqueness constraints before final apply:
   - duplicate bus numbers
   - duplicate route pairs (`source`,`destination`)
   - duplicate `tripId + seatNumber`

## 4. API Refactor Notes
- New modular admin API is mounted at `/api/admin`.
- Legacy `routes/admin.js` now only forwards to new modular routes for compatibility.
- New modules implemented first:
  - `/api/admin/auth`
  - `/api/admin/dashboard`
  - `/api/admin/buses`

## 5. Rollout Order
1. Deploy schema migration.
2. Deploy backend modules.
3. Update frontend admin API calls to new endpoints.
4. Remove old admin code paths after endpoint parity is confirmed.


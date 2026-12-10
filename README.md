# Agronat Task Force

Next.js App Router, React, TypeScript, Supabase and Leaflet. Uses the supplied Agronat logo.

## Run

```sh
npm install
npm run dev
```

Open http://localhost:3000. Without Supabase configuration, the app uses a browser-local demo workspace. Do not enter actual farmer personal information in demo mode.

## Connect Supabase

1. Create a Supabase project and run `supabase/schema.sql` in its SQL editor.
2. Copy `.env.example` to `.env.local`, set the project URL and public anon key, and restart Next.js. Never put a service-role key in the client.
3. Provision staff users in Supabase Auth. Insert each user's UUID into `public.staff_members` using the SQL editor. Public signup does not grant database access.
4. Approved staff sign in with their email and password. Database row-level policies restrict operations to the staff allowlist. Shift overlap is also enforced in Postgres, including concurrent inserts.

## Available workflows

- General: live model forecasts for representative coordinates in all 20 administrative atolls, rainfall ranking, official warning links, local news feed.
- Impact map: standalone default tab (`/#map`) with Esri satellite imagery only, no atoll-name map labels, atoll selection, island search, gridded impact / wind / rainfall overlays, wind direction vectors and a shared weather forecast timeline. A hamburger drawer provides all workspace tabs on desktop and mobile. The wind view uses a smooth interpolated colour field and animated flow streaks, with play/pause and step controls on the shared forecast timeline. The underlying feed remains ECMWF via MSRO; it is not Windguru GFS. Flow streak speeds are illustrative, and reduced-motion preferences disable animation. Nominatim search is user-triggered; its public-service usage limits apply. Use a dedicated geocoder before scaling deployment.
- Farmers: first / last name, atoll, island, ID, mobile, farm size in square metres, crop and all seven requested growing stages.
- Hotline: call notes, staff attribution and resolution status for 3030440.
- Roster: dated staff shifts in Maldives time; overlapping shifts rejected. Overnight shifts must be split at midnight.

## Weather and cyclone limitations

The General dashboard uses Open-Meteo daily forecasts at representative atoll coordinates. The standalone impact map uses MSRO-processed ECMWF ensemble median gridded wind (km/h) and rainfall (mm over 3 hours), with wind direction vectors. Its 0.25° grid is approximately 28 km; zooming does not increase model resolution. These are automatically refreshed model estimates, not live station/radar observations or official cyclone warnings. Island search frames the selected island boundary. The overview fits the Maldivian archipelago to the viewport, scroll-wheel/double-click zoom are disabled, zoom buttons use smaller steps, and navigation stays within regional bounds. Island outlines from MSRO / OpenStreetMap are coloured by the surrounding forecast cell on the impact layer, without dot markers at overview scale. Island impact zones are enabled by default independently of the wind/rain layer. The same coloured footprints persist at every zoom, with stronger fills on closer views, clickable exposure details and a legend showing the number of island outlines and highest exposure currently in view. No atoll-name labels or dot markers are added. Island outlines are drawn in a dedicated pane above the weather field with contrasting borders. The weather field defaults to 55% opacity and fades at the model boundary to avoid a rectangular edge over the satellite basemap. Outlines are not an official cadastral register. Some islands are unnamed; names are applied only when a catalogue position falls inside the outline. Clicking shows model values and timestamps.

`/api/weather-grid` validates matching source model runs, inflates the public MSRO flow-grid files server-side, extracts median wind/rain plus vector lanes, and returns the nearest model period through the next 72 hours. Data refreshes every 10 minutes while visible, with a 5-minute upstream cache. Source/model/selected-period times are visible. Old timestamps and refresh failures are flagged; failed refreshes keep the previously timestamped layer.

Potential impact colours screen model wind and rain, not actual crop damage: elevated at ≥40 km/h or ≥15 mm/3 h, high at ≥62 km/h or ≥30 mm/3 h, severe at ≥88 km/h or ≥60 mm/3 h. These are operational screening thresholds, not MMS alert categories, probabilities or flood predictions. Missing-data cells are transparent; a missing component is not treated as zero. The legend exposes thresholds. Wind, rain and impact share one timeline; the storm marker shows the nearest published forecast point with its own timestamp.

Kaani positions are loaded automatically from MSRO Vona Storm's public `data.json` and `fixes.json` feeds through `/api/storm`. The map displays the JTWC observed path, latest reported position, JTWC forecast track with direction arrows, reported motion and sustained winds. A time slider selects forecast positions. Source updates, observation times and forecast reference times are shown in Maldives time. Forecast and observed wind averaging conventions remain those of JTWC.

The client checks for updates every 10 minutes while visible and when the page becomes visible again; the server caches upstream responses for 5 minutes. Manual refresh is available. Observations older than 9 hours, forecast references older than 18 hours (or past their forecast horizon), and source updates older than 6 hours are flagged. A failed refresh preserves the previous display with an explicit error and report timestamps. These are public website feeds rather than a contracted API, so upstream format changes may require adapter maintenance. MSRO is attributed, and official MMS warnings take priority. Forecast paths show centre movement, not the full area affected.

Staff can additionally import a bulletin-derived GeoJSON FeatureCollection using this envelope:

```json
{
  "type": "FeatureCollection",
  "storm": "Kaani",
  "issued_at": "<ISO-8601 bulletin issuance timestamp>",
  "expires_at": "<ISO-8601 expiry timestamp>",
  "source_url": "https://mausam.imd.gov.in/<bulletin-path>",
  "features": [
    {
      "type": "Feature",
      "properties": { "kind": "Forecast" },
      "geometry": { "type": "LineString", "coordinates": [] }
    }
  ]
}
```

Replace coordinates with at least two `[longitude, latitude]` points copied from the bulletin in movement order. Arrowheads show segment direction. Source domains and timestamps are checked, but uploaded coordinates need human verification. Expired tracks turn grey and carry an EXPIRED label. Imported tracks are session-local and must be loaded again after refresh. Official MMS CAP ingestion, uncertainty cones, an authoritative island-boundary catalogue and verified station/radar feeds remain integration work.

## News limitations

News is restricted to Kaani mentions (including Dhivehi spelling) in the title, URL or feed description, from an allowlist of Maldivian publishers. TNN publisher RSS and Google News RSS are read server-side, limited to the past seven days, deduplicated and ordered by publication date. Google News entries link through the aggregator to their publishers and retain publisher attribution. If no matching reports exist, the UI shows an empty state instead of unrelated news. No automated truth score or claim of verification is made. Corroboration and a staff editorial review workflow remain future work. Respect publisher access and licensing terms.

## Validation

`npm test` checks coordinate validation, observed wind conversion, forecast timestamps, stale-report detection, grid lane decoding, metadata rejection and impact thresholds. `npm run build` includes TypeScript checks. `npm run typecheck` runs TypeScript separately. Supabase end-to-end verification needs a configured project. No telephony integration is included: this app records calls and schedules staff; it does not route or record hotline audio.


## Buildings and infrastructure estimates

The `Buildings & roads` layer is enabled by default and loads mapped assets when the view reaches zoom 13 or closer. Zoom or search for an island and open the compact `Buildings & infrastructure` panel. Assets are clipped to the current map window and are removed while a new window is loading, avoiding stale counts. The HOT/OSM snapshot is bundled in `data/infrastructure.geojson.gz`; it contains 53,577 deduplicated asset records from the 1 December 2026 building, road, health and education exports. Public map data is incomplete. See `data/README.md` for the ODbL notice and refresh instructions.

Turf.js calculates building footprint areas and road lengths. Model weather is sampled at each clipped asset's centroid. The panel reports the number and area of mapped buildings and kilometres of roads in high/severe weather exposure. It reports mapped health/education facilities and missing construction/weather information. The map does not have mapped farm-boundary assets yet; farmer land-size records are not fabricated into geographic boundaries.

An optional generic wind-damage sensitivity scenario independently implements the mathematical vulnerability equation published by Emanuel (2011), DOI https://doi.org/10.1175/WCAS-D-11-00007.1, also used by CLIMADA. It does not install or run CLIMADA. The equation is `x³ / (1 + x³)` for `x = max(v - 25.7, 0) / (Vhalf - 25.7)`, with `v` and `Vhalf` in m/s; the uncalibrated reference Vhalf is 74.7 m/s. Wind inputs are converted from km/h and optionally multiplied by the visible scenario factor. The damage ratio is not a collapse probability or a prediction for an individual building. The summary is weighted by mapped footprint area, not property value. Roads do not receive this building vulnerability curve.

Reference and parameter definitions: https://climada-python.readthedocs.io/en/stable/user-guide/climada_util_calibrate.html . Assumptions are visible in the panel. No construction attributes are inferred when absent. Weather resolution remains approximately 28 km; building geometries do not increase weather resolution. Terrain, drainage, seawalls, surge, wave-runup and flood depths are not calculated. Reliable local flood and structural estimates require those inputs and local calibration. The public official OneMap API is a candidate source for authoritative boundaries: https://readme.onemap.mv/ .

## Supplied hotline roster

The supplied 10 December 2026 roster is in `lib/roster.ts`: Linaf, Faroug, Ibrahim Shiyam, Najib, Nadheem, Ali Waheed, Saeed, Yoosuf, Shan, Najah, Lishan and Aijaz, in that order, on contiguous two-hour shifts from 00:00 to 24:00 Maldives time. It is a dated roster, not an automatically repeated schedule.

Browser demo mode imports missing assignments once and preserves any existing overlapping assignments, with a conflict message. The staff roster page highlights the active assignment and next handover; duty status updates every 30 seconds. Shift intervals include the start time and exclude the end, so handovers and midnight are handled correctly. Staff dropdowns use the supplied names.

For Supabase, sign in as provisioned staff and use `Load supplied roster`, or apply `supabase/seed-roster.sql` after the schema. The app has no Supabase credentials configured by default, so preparing this roster does not imply a database import has occurred. Database imports are atomic and reject overlaps. The shift form supports an end time of 24:00 through its midnight checkbox.


## Coastal proximity and Kaani collector

Impact colours use the country-wide regional forecast at every zoom and fixed opacity, so automatic local-model loading cannot recolour islands. The map opens in Wind with six relative strength bands: blue, turquoise, green, yellow, orange and red. The strongest forecast speeds are red; the weakest are blue. The legend gives physical speeds in the selected units. Its min/max are calculated over a fixed Maldives extent (70–75.5°E, 1°S–7.5°N), not the current viewport, so zooming does not rescale regional wind colours. Gusts use the available gust grid separately. A constant field uses neutral green rather than inventing differences; missing data is grey. Red indicates relative strength, not an official warning or fixed danger threshold. This changes display contrast, not forecast accuracy. Impact areas remains a separate view with operational screening categories. Detailed ~9 km wind/gust/rain inspection remains available separately; this consistency choice does not add finer-scale impact accuracy.

The `Wind-facing & coastal areas` panel offers an optional relative wind-facing position view at zoom level 10+, hidden initially to avoid covering the impact key. It clips each actual island footprint into thirds along the forecast u/v direction: orange incoming-facing, yellow middle and blue downwind. Building centroids can use the same optional classification at zoom 13+; their default colours show weather exposure. Grey means missing/calm direction or no containing mapped island. Direction follows the selected forecast time; meteorological incoming bearing is derived from the flow vectors. This is geometric orientation, not wind attenuation, a shelter calculation, CFD, a safe zone or a damage prediction. Forecast winds and weather-based exposure totals are unchanged. Trees/canopy, building heights, porosity and aerodynamic interactions are not modelled. At most 40 visible islands are processed; the panel reports partial views. Clipping code loads only when zoomed in.

Choose `Distance from coastline` in that panel for the separate coastal screening layer. Zoom to level 10+ inside a Maldivian atoll or island: the panel shows distance bands clipped to the actual mapped land footprint. Orange is 0–50 m inland, yellow is 50–150 m, and teal is further inland by default. Distances can be changed in the panel. Turf negative buffers and polygon differences create these bands, not circles around island centres or arbitrary bounding boxes. Very narrow islands may be entirely orange. Data errors are reported; model geometry is not extrapolated past the coastline.

These colours encode an assumed coastal-susceptibility ordering only. They are not calibrated risk probabilities, flood depth, surge extent or official warning zones. Green does not mean safe. Elevation, bathymetry, reef and wave conditions, tide, wind direction, drainage and coastal protection are still needed for a local inundation model.

`lib/kaani-crawler.ts` is the app-specific Kaani collector. It queries multiple global English/Dhivehi news search RSS feeds, reads TNN RSS, and performs bounded publisher-page discovery. It prefers discovered direct publisher URLs when available and retrieves up to eight article bodies per run, respecting robots availability/policies and HTTP restrictions. It never bypasses paywalls or 403s. Up to 60 deduplicated reports are returned; source failures and discovery counts are visible. Related sites under the same publisher, and obvious Reuters/AP syndication, are grouped conservatively for related-coverage counts. Search coverage is broad but not the entire internet. Collection occurs on request with a five-minute server cache; the open app checks every ten minutes. No closed-app scheduled/background crawler has been deployed.

Every report has an `Evidence availability` score out of 100: source provenance up to 20, recent publication timestamp 15, readable article body 20, official links found in that body 25, related coverage from distinct publisher groups 10, matched publisher canonical URL 10. The UI exposes the individual points and references. A score is not the probability of truth, and linked documents/related headlines are not automatically assumed to support an individual claim. All claims remain `Not independently verified`; contradiction detection is explicitly `Not assessed automatically`. No fabricated fact-check verdict is produced. Human claim review and claim-level matching to time-aligned official bulletins remain future work.

## Current call workflow and approved staff access

The current app uses call records, not a separate farmer directory. Each 3CX call record contains the caller name, mobile, island/atoll, farm size and unit (or explicitly unconfirmed size), multiple crops with their own stage and condition, assistance categories and details, staff member, priority, case status and action notes. Optional 3CX call references/extensions are entered manually; no 3CX API/caller-ID/audio import is connected. Records can be searched and edited, including follow-up/resolution status.

Farm pictures can be selected on the call form, previewed and uploaded on save. The call register shows photo thumbnails and a full-screen gallery. Files are stored in the private Supabase `call-photos` bucket and opened through expiring signed URLs. JPEG, PNG, WebP, GIF and HEIC/HEIF are supported up to the bucket's 50 MB per-file setting. HEIC/HEIF may need to be opened on a device that can render that format. Saving persists the call before uploading; failed photos remain selected for retry without duplicating the call. Metadata appends use an atomic Postgres function to preserve concurrent uploads.

The map, weather and Kaani news are public. Call records, roster management and farm photos require an active approved staff membership. An administrator can assign an identity to one of the supplied roster staff and remove access. Removal deactivates membership without deleting historical calls. Database policies check membership on each request, including requests from an existing session. The client checks access every 15 seconds and on window focus, clears private data when access is lost, and never loads private records for viewers. Existing photo links expire within 60 seconds; revoking access cannot recall previously downloaded images.

Staff sign in with email and password. All 13 unique supplied email addresses have live Supabase auth accounts and approved memberships; Ibrahim Shiyam is the administrator. Duplicate Saeed and Najah addresses were deduplicated. The twelve shifts remain the supplied roster, independently of the thirteen approved accounts. No account has been invented for roster members whose emails were not supplied.

Every newly created staff account must change its temporary password before reading or writing private records. `current_staff_role()` returns no role until this is complete, so bypassing the UI does not unlock records. A private table stores the original password hash; `complete_password_change` verifies the current password has actually changed and differs from the temporary password. Ordinary clients cannot set the reset flag themselves or read the stored hash. New personal passwords must have 8–128 characters. No plaintext passwords are stored in source or SQL.

### Supabase setup

The live project is `zolvgqzqcjdbosrnpobg`. Email/password is enabled; public registration, magic links, Google and phone login are disabled. Public monitoring does not create an anonymous auth account. The server-only secret key in ignored `.env.local` enables administrator-created accounts and must never be exposed with a `NEXT_PUBLIC_` prefix.

For a fresh project run `supabase/schema.sql`, `supabase/seed-roster.sql`, create the explicitly approved auth users, then apply the private staff seed using `supabase/seed-staff-accounts.example.sql` as a template. The actual approved email list and private seed stay outside version control. Seed accounts are idempotent and do not reset existing personal passwords. For an existing call-record project, apply `supabase/migrations/20261210_approved_staff_access.sql` instead of recreating tables. The older Google-wide migration is historical and must not be used alone.

Sign in as administrator, change the temporary password, and open **Staff access** to create accounts or deactivate existing access. New accounts receive their own temporary password and the same first-login change requirement. Removing access preserves call history. Authentication password recovery remains an owner operation in Supabase until a reset workflow is configured; an administrator cannot remove their own access through the app.

Validation: `npm test`, `npm run build`, and `python3 tests/staff-access-integration.py`. The integration script creates a disposable local database and checks required password changes, same-password bypass rejection, staff writes, revocation, protected password hashes and history preservation. Live checks confirmed all 13 accounts are approved with password changes pending, the administrator can sign in using the temporary password, private writes remain blocked before changing it, and anonymous call access is denied.

Call intake requires only caller name, mobile number, atoll and island. The island
select is filtered by the selected atoll and uses bundled names; farm details,
crops, assistance and notes are optional. Apply
`supabase/migrations/20261210_optional_call_details.sql` to existing databases.
The supplied hotline roster repeats daily from 10 through 13 December 2026
(inclusive), with Ibrahim Shiyam at 02:00–04:00 and Najah at 04:00–06:00 MVT.

## Detailed forecasts and station observations

The map keeps the regional ECMWF/MSRO overview (~28 km). With “9 km island
forecast” enabled, zoom level 11+ automatically requests a bounded local view
(maximum 100 sampling points) from Open-Meteo's `ecmwf_ifs` HRES model. Its native
model resolution is about 9 km; this app samples it onto a 0.1° display grid
(about 11 km near the Maldives). No street-scale resolution is implied. Requests
are debounced and cached. Detailed-source failures retain the explicitly labelled
regional overview, not invented gusts. The gust layer is available in detailed
views. Hourly precipitation is summed over the preceding three hours to preserve
the map's existing impact-screening units. Forecast wind and gusts remain distinct.
The model initialization timestamp is not supplied by this API response; the app
labels its retrieval time rather than inventing an initialization time.

Open-Meteo: https://open-meteo.com/en/docs/ecmwf-api (CC BY 4.0 data).
The public API has non-commercial usage limits. Set the server-only
`OPEN_METEO_API_KEY` for licensed commercial use/dedicated customer capacity;
the route then uses the customer endpoint. See https://open-meteo.com/en/terms.

MMS station catalogue and observations are read from the public data endpoints
used by https://v2.meteorology.gov.mv/ (`/api/aws`, `/api/islands`, and
`/api/dashboard?island=...` on `interlink.meteorology.gov.mv`). Blue AWS markers
appear in island views. Centre the map or click a station to request its nearby
observation. Only data explicitly marked as an observation, with a matching station
identity and valid measurement time, is displayed as observed. Original units are
validated and converted. Station rain covers one hour, separately labelled from
the three-hour forecast map. Readings over 90 minutes old are marked as older;
forecasts are never substituted for missing observations. Observations stay at
the actual station coordinates, and distance from the map centre is displayed.

If MMS denies the app host access or is unavailable, the observations endpoint
uses separately labelled NOAA Aviation Weather METAR reports for reporting
Maldivian airports (VRMM, VRMG, VRMH, VRMV, VRMO when available). It does not bypass
MMS restrictions. The station catalogue then contains only airports with returned
reports. METAR wind and reported gusts are converted from knots. Forecast/TAF
remarks inside raw METAR text are not parsed as observed gusts. No hourly rain
quantity is invented. The UI identifies the source and station distance; airport
coverage is limited and never represented as island-wide measurements.
NOAA API: https://aviationweather.gov/data/api/

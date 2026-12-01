# FR-022 — Official NEA/MSS forecasts as a per-group weather source

- Status: Requested. Decisions confirmed 2026-12-01.
- Requested: 2026-12-01 by Jon, after a 2026-11-17 game where Open-Meteo forecast drizzle for the whole game while
  the venue was sunny and warm. Builds on [FR-017](FR-017-weather.md).

## Scope

1. Fetch NEA/MSS forecasts from data.gov.sg (`https://api-open.data.gov.sg/v2/real-time/api`):
   - `/two-hr-forecast` — 47 named areas, updated every 30 minutes (plus ad-hoc updates);
   - `/twenty-four-hr-forecast` — general forecast plus four 6-hour periods for five regions;
   - `/four-day-outlook` — island-wide daily outlook.
2. A per-group weather source setting: **Open-Meteo** (default) or **NEA/MSS**.
3. Map each venue to an NEA forecast area from its postal code or address.
4. A redesigned game weather card for the NEA source, following the approved mockup.

**Out of scope:** blending the two sources, live rain radar, venues outside Singapore, and removing Open-Meteo.

## Requested behaviour

### Weather source toggle
- Group settings has **Weather forecast source**: Open-Meteo (hourly model forecast) or NEA/MSS (official Singapore
  area forecast).
- Only group admins can change it. Each change is written to the activity log.
- Both sources keep being fetched while a game is in its weather window, so a switch takes effect straight away.
- The card shows only the selected source.

### Forecast area
- The organiser enters a postal code or address; OneMap returns coordinates.
- The area is the URA planning area containing those coordinates, matched to an NEA area name. If no boundary
  matches, the nearest NEA label point is used.
- The card and venue form show the chosen area (e.g. "Forecast area: Bedok"). Organisers can override it from the
  47-area list.

### Card
- **Day before / further out:** four-day outlook for the game date — condition and temperature range — labelled as a
  Singapore-wide outlook, with a note that the local two-hour forecast appears on game day.
- **Game day:** latest two-hour forecast for the venue's area with its exact validity period, plus the 24-hour
  regional outlook for later hours, shown separately.
- If a two-hour window covers only part of the game, the card says so. One forecast is never stretched across the
  whole game.
- Shows **Issued** (provider time) and **Checked** (our fetch time). No hourly rain percentages, no "Now" label.
- Attribution: "Official area forecast — NEA / Meteorological Service Singapore, via data.gov.sg", with a link to the
  Singapore Open Data Licence. No NEA or myENV branding and no implied endorsement.
- On any read error the card is hidden; sign-ups are never affected.

## Data and polling
- Shared cache in Supabase, one row per feed per fetch, storing the provider's issue time and valid period.
- Edge function `weather-fetch-nea`, using the `x-api-key` header with the secret `DATA_GOV_SG_API_KEY`.
- Two-hour feed every 15 minutes during game windows; 24-hour feed hourly; four-day feed every 6 hours. No polling
  when no game is in its window.
- Each payload is validated before storing. A failed fetch never overwrites a good forecast.

## Open items
- Confirm the URA planning-area boundary data source and its licence. Fallback: organisers pick from the 47-area list.

## Rollout
1. Apply migration, deploy `weather-fetch-nea`, test with `kick`.
2. Enable the schedule.
3. Switch one group to NEA/MSS and check on a live game day before wider use.

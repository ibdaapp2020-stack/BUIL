# Kammut AI — Flutter Mobile App

Hebrew RTL-first mobile client for Kammut AI BOQ platform.

Location: `app/` (Flutter project; spec refers to this as `frontend/`).

## Stack

- Flutter stable
- Riverpod state management
- Material 3 + RTL Hebrew default
- HTTP API client

## Setup

```bash
cd app
flutter pub get
flutter run
```

## API URL

Edit `lib/services/api_client.dart`:

| Target | baseUrl |
|--------|---------|
| Android emulator | `http://10.0.2.2:4000/api` |
| iOS simulator | `http://localhost:4000/api` |
| Physical device | `http://<your-lan-ip>:4000/api` |

## Screens

- Login / Register
- Projects list + create
- Project detail (upload, job progress, plan overlay)
- Plan viewer (green/yellow/red confidence highlights)
- BOQ table (Hebrew RTL)
- Export PDF / Excel / WhatsApp share link
- Settings (subscription, profile)
- Admin (users, engineering rules)

## Localization

ARB source files in `l10n/` (`app_en.arb`, `app_he.arb`). Generated code in `lib/l10n/`. Default locale: Hebrew (`he`).

## Developer checklist

```bash
# Terminal 1 — backend running on :4000
cd app && flutter pub get && flutter run
# Login: u@test.com / P@ssw0rd (after yarn seed)
```

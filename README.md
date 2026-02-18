# Weather Dashboard (React)

Glassmorphic weather dashboard with:

- **Current weather** via Weatherstack
- **Historical weather** via Open-Meteo Archive API (free)
- **Marine weather** via Open-Meteo Marine API (free)
- **Location filter** using Open-Meteo Geocoding API

## Setup

Install dependencies:

```bash
npm install
```

Create a `.env` file (do **not** commit it). You can copy `.env.example`:

```bash
copy .env.example .env
```

Then edit `.env` and set:

```bash
VITE_WEATHERSTACK_API_KEY=YOUR_KEY_HERE
```

Run the dev server:

```bash
npm run dev
```

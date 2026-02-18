import './App.css'

import { useState } from 'react'

const API_KEY = import.meta.env.VITE_WEATHERSTACK_API_KEY || ''
const WEATHERSTACK_HTTPS = 'https://api.weatherstack.com'
const WEATHERSTACK_HTTP = 'http://api.weatherstack.com'

const OPEN_METEO_GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search'
const OPEN_METEO_ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive'
const OPEN_METEO_MARINE = 'https://marine-api.open-meteo.com/v1/marine'

const MODES = {
  CURRENT: 'current',
  HISTORICAL: 'historical',
  MARINE: 'marine',
}

function weatherCodeToText(code) {
  const map = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snow fall',
    73: 'Moderate snow fall',
    75: 'Heavy snow fall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  }
  return map[code] ?? `Weather code ${code}`
}

async function fetchJson(url) {
  const res = await fetch(url)
  let json = null
  try {
    json = await res.json()
  } catch {
    // ignore
  }
  if (!res.ok) {
    const msg = json?.error?.info || json?.reason || `Request failed with status ${res.status}`
    throw new Error(msg)
  }
  if (json?.error?.info) {
    throw new Error(json.error.info)
  }
  return json
}

async function geocode(name) {
  const url = `${OPEN_METEO_GEOCODE}?name=${encodeURIComponent(
    name,
  )}&count=1&language=en&format=json`
  const json = await fetchJson(url)
  const result = json?.results?.[0]
  if (!result) throw new Error('Location not found. Try a different city name.')
  return {
    name: result.name,
    country: result.country,
    admin1: result.admin1,
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone,
  }
}

function App() {
  const [mode, setMode] = useState(MODES.CURRENT)
  const [location, setLocation] = useState('New York')
  const [historicalDate, setHistoricalDate] = useState('2024-01-01')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [data, setData] = useState(null)
  const [resolved, setResolved] = useState(null)

  const handleFetch = async (e) => {
    e.preventDefault()
    if (mode === MODES.HISTORICAL) {
      const chosen = new Date(historicalDate)
      const today = new Date()
      if (Number.isNaN(chosen.getTime())) {
        setError('Please pick a valid historical date.')
        return
      }
      if (chosen > today) {
        setError('Historical data is only available for past dates.')
        return
      }
    }

    setLoading(true)
    setError('')
    setData(null)
    setResolved(null)

    try {
      if (mode === MODES.CURRENT) {
        if (!API_KEY) {
          throw new Error(
            'Missing Weatherstack API key. Create a .env file with VITE_WEATHERSTACK_API_KEY=YOUR_KEY and restart the dev server.',
          )
        }
        const httpsUrl = `${WEATHERSTACK_HTTPS}/current?access_key=${API_KEY}&query=${encodeURIComponent(
          location,
        )}`
        try {
          const json = await fetchJson(httpsUrl)
          setData(json)
        } catch (err) {
          const msg = err?.message || ''
          // Weatherstack free tier may deny HTTPS; fallback to HTTP (works on localhost dev server)
          if (/https/i.test(msg) && /(restricted|supported)/i.test(msg)) {
            const httpUrl = `${WEATHERSTACK_HTTP}/current?access_key=${API_KEY}&query=${encodeURIComponent(
              location,
            )}`
            const json = await fetchJson(httpUrl)
            setData(json)
          } else {
            throw err
          }
        }
        return
      }

      // Historical + Marine: use Open-Meteo (free), resolved by geocoding
      const geo = await geocode(location)
      setResolved(geo)

      if (mode === MODES.HISTORICAL) {
        const url = `${OPEN_METEO_ARCHIVE}?latitude=${geo.latitude}&longitude=${
          geo.longitude
        }&start_date=${historicalDate}&end_date=${historicalDate}&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max,weather_code&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`
        const json = await fetchJson(url)
        setData(json)
        return
      }

      if (mode === MODES.MARINE) {
        const url = `${OPEN_METEO_MARINE}?latitude=${geo.latitude}&longitude=${
          geo.longitude
        }&hourly=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height,sea_surface_temperature&timezone=auto`
        const json = await fetchJson(url)
        setData(json)
        return
      }
    } catch (err) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const renderCurrent = () => {
    if (!data || !data.current) return null
    const { current, location: loc } = data

    return (
      <div className="card">
        <h2>Current Weather</h2>
        <p className="location">
          {loc.name}, {loc.country}
        </p>
        <p className="temperature">{current.temperature}°C</p>
        <p className="description">{current.weather_descriptions?.[0]}</p>
        <div className="meta-grid">
          <span>Feels like: {current.feelslike}°C</span>
          <span>Humidity: {current.humidity}%</span>
          <span>Wind: {current.wind_speed} km/h</span>
          <span>Pressure: {current.pressure} mb</span>
        </div>
      </div>
    )
  }

  const renderHistorical = () => {
    if (!data?.daily || !data?.hourly) return null
    const daily = data.daily
    const idx = 0
    const date = daily.time?.[idx]
    const max = daily.temperature_2m_max?.[idx]
    const min = daily.temperature_2m_min?.[idx]
    const avg = daily.temperature_2m_mean?.[idx]
    const precip = daily.precipitation_sum?.[idx]
    const windMax = daily.wind_speed_10m_max?.[idx]
    const wmo = daily.weather_code?.[idx]

    const hours = data.hourly?.time || []
    const temps = data.hourly?.temperature_2m || []
    const hums = data.hourly?.relative_humidity_2m || []
    const winds = data.hourly?.wind_speed_10m || []
    const codes = data.hourly?.weather_code || []

    return (
      <div className="card">
        <h2>Historical Weather</h2>
        {resolved && (
          <p className="location">
            {resolved.name}
            {resolved.admin1 ? `, ${resolved.admin1}` : ''}, {resolved.country}
          </p>
        )}
        <p className="date-label">{date}</p>
        <div className="meta-grid">
          <span>Max: {max}°C</span>
          <span>Min: {min}°C</span>
          <span>Average: {avg}°C</span>
          <span>Precip: {precip} mm</span>
          <span>Wind max: {windMax} km/h</span>
          <span>{weatherCodeToText(wmo)}</span>
        </div>
        {hours.length > 0 && (
          <div className="hourly">
            <h3>Hourly</h3>
            <div className="hourly-grid">
              {hours.slice(0, 6).map((t, i) => {
                const label = String(t).slice(11, 16)
                return (
                  <div key={t} className="hour">
                    <span>{label}</span>
                    <span>{temps[i]}°C</span>
                    <span>RH {hums[i]}%</span>
                    <span>{winds[i]} km/h</span>
                    <span>{weatherCodeToText(codes[i])}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderMarine = () => {
    if (!data?.hourly) return null
    const hours = data.hourly?.time || []
    const waveHeight = data.hourly?.wave_height || []
    const waveDir = data.hourly?.wave_direction || []
    const wavePeriod = data.hourly?.wave_period || []
    const windWaveHeight = data.hourly?.wind_wave_height || []
    const swellHeight = data.hourly?.swell_wave_height || []
    const sst = data.hourly?.sea_surface_temperature || []

    return (
      <div className="card">
        <h2>Marine Weather</h2>
        {resolved && (
          <p className="location">
            {resolved.name}
            {resolved.admin1 ? `, ${resolved.admin1}` : ''}, {resolved.country} (
            {resolved.latitude.toFixed(3)}, {resolved.longitude.toFixed(3)})
          </p>
        )}
        {hours.length > 0 && (
          <div className="hourly">
            <h3>Hourly (Sea)</h3>
            <div className="hourly-grid">
              {hours.slice(0, 6).map((t, i) => {
                const label = String(t).slice(11, 16)
                return (
                  <div key={t} className="hour">
                    <span>{label}</span>
                    <span>Wave {waveHeight[i]} m</span>
                    <span>Dir {waveDir[i]}°</span>
                    <span>Period {wavePeriod[i]} s</span>
                    <span>Wind wave {windWaveHeight[i]} m</span>
                    <span>Swell {swellHeight[i]} m</span>
                    <span>SST {sst[i]}°C</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Weather Dashboard</h1>
        <p>Current, historical and marine weather with location filters.</p>
      </header>

      <main>
        <form className="controls" onSubmit={handleFetch}>
          <div className="mode-switch">
            <button
              type="button"
              className={mode === MODES.CURRENT ? 'active' : ''}
              onClick={() => setMode(MODES.CURRENT)}
            >
              Current
            </button>
            <button
              type="button"
              className={mode === MODES.HISTORICAL ? 'active' : ''}
              onClick={() => setMode(MODES.HISTORICAL)}
            >
              Historical
            </button>
            <button
              type="button"
              className={mode === MODES.MARINE ? 'active' : ''}
              onClick={() => setMode(MODES.MARINE)}
            >
              Marine
            </button>
          </div>

          <div className="fields">
            <label>
              Location
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City or location (e.g. New York)"
                required
              />
            </label>

            {mode === MODES.HISTORICAL && (
              <label>
                Date
                <input
                  type="date"
                  value={historicalDate}
                  onChange={(e) => setHistoricalDate(e.target.value)}
                  required
                />
              </label>
            )}

            <button type="submit" className="primary" disabled={loading}>
              {loading ? 'Loading...' : 'Fetch Weather'}
            </button>
          </div>
        </form>

        {error && <p className="error">{error}</p>}

        {!loading && !error && data && (
          <>
            {mode === MODES.CURRENT && renderCurrent()}
            {mode === MODES.HISTORICAL && renderHistorical()}
            {mode === MODES.MARINE && renderMarine()}
          </>
        )}
      </main>
    </div>
  )
}

export default App

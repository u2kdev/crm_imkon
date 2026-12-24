'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { FlagIcon } from '@/components/ui/FlagIcon';
import axios from 'axios';

/* ── Country code → timezone mapping ── */
const COUNTRY_TZ: Record<string, { tz: string; city: string }> = {
  UZ: { tz: 'Asia/Tashkent', city: 'Toshkent' },
  TR: { tz: 'Europe/Istanbul', city: 'Istanbul' },
  SK: { tz: 'Europe/Bratislava', city: 'Bratislava' },
  BG: { tz: 'Europe/Sofia', city: 'Sofiya' },
  RU: { tz: 'Europe/Moscow', city: 'Moskva' },
  DE: { tz: 'Europe/Berlin', city: 'Berlin' },
  RO: { tz: 'Europe/Bucharest', city: 'Buxarest' },
  US: { tz: 'America/New_York', city: 'New York' },
  GB: { tz: 'Europe/London', city: 'London' },
  JP: { tz: 'Asia/Tokyo', city: 'Tokyo' },
  KR: { tz: 'Asia/Seoul', city: 'Seoul' },
  AE: { tz: 'Asia/Dubai', city: 'Dubai' },
  CN: { tz: 'Asia/Shanghai', city: 'Beijing' },
  SA: { tz: 'Asia/Riyadh', city: 'Riyod' },
  PL: { tz: 'Europe/Warsaw', city: 'Varshava' },
  KZ: { tz: 'Asia/Almaty', city: 'Almaty' },
  IT: { tz: 'Europe/Rome', city: 'Rim' },
  FR: { tz: 'Europe/Paris', city: 'Parij' },
  CZ: { tz: 'Europe/Prague', city: 'Praga' },
  HU: { tz: 'Europe/Budapest', city: 'Budapesht' },
  GR: { tz: 'Europe/Athens', city: 'Afina' },
  HR: { tz: 'Europe/Zagreb', city: 'Zagreb' },
  LT: { tz: 'Europe/Vilnius', city: 'Vilnyus' },
  LV: { tz: 'Europe/Riga', city: 'Riga' },
  FI: { tz: 'Europe/Helsinki', city: 'Helsinki' },
  IL: { tz: 'Asia/Jerusalem', city: 'Quddus' },
  IN: { tz: 'Asia/Kolkata', city: 'Delhi' },
  QA: { tz: 'Asia/Qatar', city: 'Doha' },
};

interface ClockItem {
  code: string;
  label: string;
  tz: string;
  flagUrl: string;
}

interface WeatherData {
  temperature: number;
  weatherCode: number;
  humidity: number;
  windSpeed: number;
}

// WMO Weather interpretation codes
const getWeatherInfo = (code: number) => {
  if (code === 0) return { label: 'Ochiq osmon', type: 'clear' as const };
  if (code <= 3) return { label: 'Bulutli', type: 'cloudy' as const };
  if (code <= 48) return { label: 'Tumanli', type: 'foggy' as const };
  if (code <= 57) return { label: "Mayda yomg'ir", type: 'drizzle' as const };
  if (code <= 67) return { label: "Yomg'ir", type: 'rain' as const };
  if (code <= 77) return { label: 'Qor', type: 'snow' as const };
  if (code <= 82) return { label: 'Jala', type: 'rain' as const };
  if (code <= 86) return { label: "Qor yog'ishi", type: 'snow' as const };
  if (code <= 99) return { label: 'Momaqaldiroq', type: 'thunder' as const };
  return { label: "Noma'lum", type: 'clear' as const };
};

// Beautiful SVG weather icons
const WeatherIcon = ({ type, size = 32 }: { type: string; size?: number }) => {
  const s = size;

  switch (type) {
    case 'clear':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="14" fill="url(#sunGrad)" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
            const rad = (angle * Math.PI) / 180;
            const x1 = 32 + Math.cos(rad) * 19;
            const y1 = 32 + Math.sin(rad) * 19;
            const x2 = 32 + Math.cos(rad) * 25;
            const y2 = 32 + Math.sin(rad) * 25;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="url(#sunRayGrad)"
                strokeWidth="3"
                strokeLinecap="round"
              >
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 32 32"
                  to="360 32 32"
                  dur="20s"
                  repeatCount="indefinite"
                />
              </line>
            );
          })}
          <defs>
            <radialGradient id="sunGrad" cx="0.35" cy="0.35" r="0.65">
              <stop offset="0%" stopColor="var(--accent-primary-hover)" />
              <stop offset="100%" stopColor="var(--text-muted)" />
            </radialGradient>
            <linearGradient id="sunRayGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--text-muted)" />
              <stop offset="100%" stopColor="var(--text-muted)" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'cloudy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <circle cx="44" cy="20" r="8" fill="var(--text-muted)" opacity="0.8">
            <animate
              attributeName="opacity"
              values="0.6;0.9;0.6"
              dur="3s"
              repeatCount="indefinite"
            />
          </circle>
          <path
            d="M16 40 Q16 32 22 30 Q22 22 32 22 Q42 22 44 30 Q50 30 50 38 Q50 44 44 44 L20 44 Q16 44 16 40Z"
            fill="url(#cloudGrad)"
          >
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0,0;1,0;0,0"
              dur="4s"
              repeatCount="indefinite"
            />
          </path>
          <defs>
            <linearGradient id="cloudGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E7EBEE" />
              <stop offset="100%" stopColor="#C8D0D7" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'rain':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <path
            d="M14 34 Q14 26 20 24 Q20 16 30 16 Q40 16 42 24 Q48 24 48 32 Q48 38 42 38 L18 38 Q14 38 14 34Z"
            fill="url(#rainCloudGrad)"
          />
          {[22, 30, 38].map((x, i) => (
            <g key={i}>
              <line
                x1={x}
                y1={42}
                x2={x - 2}
                y2={50}
                stroke="url(#rainDrop)"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <animate
                  attributeName="y1"
                  values="42;44;42"
                  dur={`${0.8 + i * 0.2}s`}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="y2"
                  values="50;54;50"
                  dur={`${0.8 + i * 0.2}s`}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="1;0.5;1"
                  dur={`${0.8 + i * 0.2}s`}
                  repeatCount="indefinite"
                />
              </line>
            </g>
          ))}
          <defs>
            <linearGradient id="rainCloudGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#98A2AB" />
              <stop offset="100%" stopColor="#6B7681" />
            </linearGradient>
            <linearGradient id="rainDrop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent-primary-hover)" />
              <stop offset="100%" stopColor="var(--accent-primary)" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'snow':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <path
            d="M14 34 Q14 26 20 24 Q20 16 30 16 Q40 16 42 24 Q48 24 48 32 Q48 38 42 38 L18 38 Q14 38 14 34Z"
            fill="url(#snowCloudGrad)"
          />
          {[20, 32, 42].map((x, i) => (
            <text
              key={i}
              x={x}
              y={52}
              textAnchor="middle"
              fontSize="10"
              fill="var(--accent-primary)"
            >
              <animate
                attributeName="y"
                values={`${44 + i * 2};${54 + i * 2};${44 + i * 2}`}
                dur={`${1.2 + i * 0.3}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="1;0.4;1"
                dur={`${1.2 + i * 0.3}s`}
                repeatCount="indefinite"
              />
              ❄
            </text>
          ))}
          <defs>
            <linearGradient id="snowCloudGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8D0D7" />
              <stop offset="100%" stopColor="#98A2AB" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'thunder':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <path
            d="M14 32 Q14 24 20 22 Q20 14 30 14 Q40 14 42 22 Q48 22 48 30 Q48 36 42 36 L18 36 Q14 36 14 32Z"
            fill="url(#thunderCloudGrad)"
          />
          <path
            d="M30 36 L26 46 L32 44 L28 56 L38 42 L32 44 L36 36Z"
            fill="var(--text-muted)"
            stroke="var(--text-muted)"
            strokeWidth="0.5"
          >
            <animate
              attributeName="opacity"
              values="1;0.3;1;0.6;1"
              dur="2s"
              repeatCount="indefinite"
            />
          </path>
          <defs>
            <linearGradient id="thunderCloudGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6B7681" />
              <stop offset="100%" stopColor="#3F4A54" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'drizzle':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <path
            d="M14 34 Q14 26 20 24 Q20 16 30 16 Q40 16 42 24 Q48 24 48 32 Q48 38 42 38 L18 38 Q14 38 14 34Z"
            fill="url(#drizzleCloudGrad)"
          />
          {[24, 34].map((x, i) => (
            <circle key={i} cx={x} cy={46} r="1.5" fill="var(--accent-primary)">
              <animate
                attributeName="cy"
                values="44;52;44"
                dur={`${1 + i * 0.4}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0.8;0.3;0.8"
                dur={`${1 + i * 0.4}s`}
                repeatCount="indefinite"
              />
            </circle>
          ))}
          <defs>
            <linearGradient id="drizzleCloudGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#98A2AB" />
              <stop offset="100%" stopColor="#6B7681" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'foggy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          {[26, 32, 38].map((y, i) => (
            <line
              key={i}
              x1="16"
              y1={y}
              x2="48"
              y2={y}
              stroke="#98A2AB"
              strokeWidth="3"
              strokeLinecap="round"
              opacity={0.5 + i * 0.15}
            >
              <animate
                attributeName="x1"
                values={`${14 + i * 2};${18 + i * 2};${14 + i * 2}`}
                dur={`${2 + i * 0.5}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="x2"
                values={`${46 - i * 2};${50 - i * 2};${46 - i * 2}`}
                dur={`${2 + i * 0.5}s`}
                repeatCount="indefinite"
              />
            </line>
          ))}
        </svg>
      );

    default:
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="14" fill="var(--text-muted)" />
        </svg>
      );
  }
};

const WeatherWidget = () => {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [cityName, setCityName] = useState('');
  const [loading, setLoading] = useState(true);
  const [usdRate, setUsdRate] = useState<{ rate: string; diff: string } | null>(
    null,
  );
  const [eurRate, setEurRate] = useState<{ rate: string; diff: string } | null>(
    null,
  );

  /* ── Real time: fetch UTC once from timeapi.io, compute offset ── */
  // utcOffsetMs = realUTC - Date.now(). Add this to Date.now() to get real UTC.
  const [utcOffsetMs, setUtcOffsetMs] = useState<number>(0);

  /* ── World clocks ── */
  // Default clocks: requested countries
  const defaultClocks: ClockItem[] = useMemo(
    () =>
      [
        { code: 'UZ', label: 'Toshkent' },
        { code: 'TR', label: 'Turkiya' },
        { code: 'SK', label: 'Slovakiya' },
        { code: 'BG', label: 'Bolgariya' },
        { code: 'RU', label: 'Rossiya' },
        { code: 'DE', label: 'Germaniya' },
        { code: 'RO', label: 'Ruminiya' },
        { code: 'US', label: 'AQSH' },
        { code: 'GB', label: 'Buyuk Britaniya' },
        { code: 'JP', label: 'Yaponiya' },
        { code: 'KR', label: 'Janubiy Koreya' },
        { code: 'AE', label: 'BAA' },
        { code: 'SA', label: 'Saudiya' },
        { code: 'PL', label: 'Polsha' },
        { code: 'CN', label: 'Xitoy' },
      ].map((c) => ({
        code: c.code,
        label: c.label,
        tz: COUNTRY_TZ[c.code]?.tz || 'UTC',
        flagUrl: `/proxy/flags/w40/${c.code.toLowerCase()}.png`,
      })),
    [],
  );

  const [adminClocks, setAdminClocks] = useState<ClockItem[]>([]);
  const [clockIdx, setClockIdx] = useState(0);
  const [clockDropdownOpen, setClockDropdownOpen] = useState(false);

  // Fetch admin-created countries (use role-appropriate endpoint to avoid 401)
  useEffect(() => {
    const fetchAdminCountries = async () => {
      try {
        const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
        const token =
          typeof window !== 'undefined'
            ? (localStorage.getItem('access_token') || sessionStorage.getItem('access_token'))
            : null;
        // Determine the correct countries endpoint based on user role
        let userRole = '';
        try {
          const stored = typeof window !== 'undefined' ? localStorage.getItem('auth-storage') : null;
          if (stored) {
            const parsed = JSON.parse(stored);
            userRole = parsed?.state?.user?.role || '';
          }
        } catch { /* ignore parse errors */ }
        const roleEndpoint: Record<string, string> = {
          ceo: '/ceo/countries',
          admin: '/admin/countries',
          rop: '/rop/countries',
          operator: '/operator/countries',
        };
        const endpoint = roleEndpoint[userRole] || '/admin/countries';
        const res = await axios.get(`${API_URL}${endpoint}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const raw = res.data?.data || res.data || [];
        const items: ClockItem[] = [];
        const existingCodes = new Set(defaultClocks.map((c) => c.code));
        for (const c of raw) {
          const code = (c.code || '').toUpperCase();
          if (!code || existingCodes.has(code)) continue;
          const tzInfo = COUNTRY_TZ[code];
          if (tzInfo) {
            items.push({
              code,
              label: c.name || tzInfo.city,
              tz: tzInfo.tz,
              flagUrl: `/proxy/flags/w40/${code.toLowerCase()}.png`,
            });
          }
        }
        setAdminClocks(items);
      } catch {
        // silently fail
      }
    };
    fetchAdminCountries();
  }, [defaultClocks]);

  const worldClocks = useMemo(
    () => [...defaultClocks, ...adminClocks],
    [defaultClocks, adminClocks],
  );

  /* ── Fetch real UTC once from timeapi.io, compute offset ── */
  useEffect(() => {
    const fetchUtcOffset = async () => {
      try {
        const before = Date.now();
        const res = await fetch(
          'https://timeapi.io/api/time/current/zone?timeZone=UTC',
        );
        const after = Date.now();
        const data = await res.json();
        // Build a real UTC timestamp from the API response
        const realUtcMs = Date.UTC(
          data.year,
          data.month - 1,
          data.day,
          data.hour,
          data.minute,
          data.seconds || 0,
        );
        // Average network latency compensation
        const localMidpoint = (before + after) / 2;
        // UTC of the local clock at the moment of fetch
        const localUtcMs = localMidpoint;
        setUtcOffsetMs(realUtcMs - localUtcMs);
      } catch {
        // If API fails, offset stays 0 (use local clock as-is)
      }
    };
    fetchUtcOffset();
    // Re-sync every 10 minutes
    const interval = setInterval(fetchUtcOffset, 600000);
    return () => clearInterval(interval);
  }, []);

  const fetchWeather = useCallback(async () => {
    try {
      // Try to get user's location only if permission already granted
      let lat = 41.2995; // Default: Tashkent
      let lon = 69.2401;

      try {
        // Check permission state first to avoid Lighthouse "geolocation on page load" warning
        let canUseGeo = false;
        if (navigator.permissions) {
          const perm = await navigator.permissions.query({ name: 'geolocation' });
          canUseGeo = perm.state === 'granted';
        }
        if (canUseGeo) {
          const pos = await new Promise<GeolocationPosition>(
            (resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                timeout: 5000,
              });
            },
          );
          lat = pos.coords.latitude;
          lon = pos.coords.longitude;
        }
      } catch {
        // Use default Tashkent coordinates
      }

      // Fetch weather from Open-Meteo (free, no API key)
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`,
      );
      const data = await res.json();

      if (data.current) {
        setWeather({
          temperature: Math.round(data.current.temperature_2m),
          weatherCode: data.current.weather_code,
          humidity: data.current.relative_humidity_2m,
          windSpeed: Math.round(data.current.wind_speed_10m),
        });
      }

      // Reverse geocoding for city name
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=Tashkent&count=1&language=uz`,
        );
        const geoData = await geoRes.json();
        if (lat !== 41.2995) {
          // If we have real coords, try to get city name from reverse geocode
          const revRes = await fetch(
            `/proxy/geocode/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=uz`,
          );
          const revData = await revRes.json();
          setCityName(
            revData.address?.city ||
              revData.address?.town ||
              revData.address?.state ||
              'Toshkent',
          );
        } else {
          setCityName('Toshkent');
        }
      } catch {
        setCityName('Toshkent');
      }
    } catch {
      // If everything fails, show placeholder
      setWeather({
        temperature: 0,
        weatherCode: 0,
        humidity: 0,
        windSpeed: 0,
      });
      setCityName('Toshkent');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather();
    // Refresh weather every 10 minutes
    const weatherInterval = setInterval(fetchWeather, 600000);
    return () => clearInterval(weatherInterval);
  }, [fetchWeather]);

  // Fetch USD/UZS & EUR/UZS rates from CBU (Central Bank of Uzbekistan)
  const fetchRates = useCallback(async () => {
    try {
      const res = await fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/');
      const data = await res.json();
      const usd = data.find((item: { Ccy: string }) => item.Ccy === 'USD');
      if (usd) {
        setUsdRate({ rate: usd.Rate, diff: usd.Diff });
      }
      const eur = data.find((item: { Ccy: string }) => item.Ccy === 'EUR');
      if (eur) {
        setEurRate({ rate: eur.Rate, diff: eur.Diff });
      }
    } catch {
      // Silently fail
    }
  }, []);

  useEffect(() => {
    fetchRates();
    // Refresh rate every 30 minutes
    const rateInterval = setInterval(fetchRates, 1800000);
    return () => clearInterval(rateInterval);
  }, [fetchRates]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (date: Date, tz?: string) => {
    return date.toLocaleTimeString('uz-UZ', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      ...(tz ? { timeZone: tz } : {}),
    });
  };

  const formatDate = (date: Date, tz?: string) => {
    const months = [
      'Yanvar',
      'Fevral',
      'Mart',
      'Aprel',
      'May',
      'Iyun',
      'Iyul',
      'Avgust',
      'Sentabr',
      'Oktabr',
      'Noyabr',
      'Dekabr',
    ];
    const days = [
      'Yakshanba',
      'Dushanba',
      'Seshanba',
      'Chorshanba',
      'Payshanba',
      'Juma',
      'Shanba',
    ];
    // Use Intl to get the correct day/month for the given timezone
    if (tz) {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          weekday: 'short',
          day: 'numeric',
          month: 'numeric',
          year: 'numeric',
        }).formatToParts(date);
        const dayOfWeek = new Date(
          Number(parts.find(p => p.type === 'year')?.value || date.getFullYear()),
          Number(parts.find(p => p.type === 'month')?.value || (date.getMonth() + 1)) - 1,
          Number(parts.find(p => p.type === 'day')?.value || date.getDate()),
        ).getDay();
        const monthIdx = Number(parts.find(p => p.type === 'month')?.value || (date.getMonth() + 1)) - 1;
        const dayNum = Number(parts.find(p => p.type === 'day')?.value || date.getDate());
        return `${days[dayOfWeek]}, ${dayNum}-${months[monthIdx]}`;
      } catch {
        // fallback to local
      }
    }
    return `${days[date.getDay()]}, ${date.getDate()}-${months[date.getMonth()]}`;
  };

  /* Helper: get REAL time for a timezone using Intl */
  const getTimeInTz = useCallback(
    (tz: string) => {
      try {
        return new Intl.DateTimeFormat('uz-UZ', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: tz,
        }).format(new Date());
      } catch {
        // If timezone string is invalid, fallback
        return new Date().toLocaleTimeString('uz-UZ', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
      }
    },
    [currentTime],
  );

  const weatherInfo = weather ? getWeatherInfo(weather.weatherCode) : null;
  const diffNum = usdRate ? parseFloat(usdRate.diff) : 0;
  const eurDiffNum = eurRate ? parseFloat(eurRate.diff) : 0;
  const selectedClock = worldClocks[clockIdx] ?? worldClocks[0];
  const rateItems = [
    usdRate ? { label: 'USD', rate: usdRate.rate, diff: usdRate.diff, num: diffNum } : null,
    eurRate ? { label: 'EUR', rate: eurRate.rate, diff: eurRate.diff, num: eurDiffNum } : null,
  ].filter(Boolean) as Array<{ label: string; rate: string; diff: string; num: number }>;

  return (
    <div className="flex items-center gap-1.5">
      {rateItems.length > 0 && (
        <div
          className="hidden h-9 items-center gap-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 xl:flex"
          title="Markaziy Bank kurslari"
        >
          {rateItems.map((r, idx) => (
            <div key={r.label} className="flex items-center gap-2">
              {idx > 0 && <span className="h-4 w-px bg-[var(--border-primary)]" />}
              <span className="text-[9.5px] font-semibold tracking-[0.08em] text-[var(--text-muted)]">
                {r.label}
              </span>
              <span className="text-[12.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {Number(r.rate).toLocaleString('uz-UZ')}
              </span>
              <span
                className="flex items-center gap-0.5 text-[10px] font-semibold tabular-nums"
                style={{
                  color: r.num > 0
                    ? 'var(--econ-positive)'
                    : r.num < 0
                      ? 'var(--econ-negative)'
                      : 'var(--text-muted)',
                }}
              >
                {r.num > 0 ? '\u25B2' : r.num < 0 ? '\u25BC' : ''}
                {r.num > 0 ? '+' : ''}
                {r.diff}
              </span>
            </div>
          ))}
        </div>
      )}

      {weather && weatherInfo && (
        <div
          className="hidden h-9 items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 md:flex"
          title={`${weatherInfo.label} \u00B7 Namlik: ${weather.humidity}% \u00B7 Shamol: ${weather.windSpeed} km/s`}
        >
          <WeatherIcon type={weatherInfo.type} size={22} />
          <span className="text-[12.5px] font-semibold tabular-nums leading-none text-[var(--text-primary)]">
            {weather.temperature}&deg;C
          </span>
          <span className="hidden text-[10px] font-medium leading-none text-[var(--text-muted)] lg:inline">
            {cityName}
          </span>
        </div>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => setClockDropdownOpen((prev) => !prev)}
          aria-label={`Vaqt: ${selectedClock.label}`}
          aria-expanded={clockDropdownOpen}
          className="flex h-9 items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 text-left transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)]"
          title={`${selectedClock.label} vaqti \u2014 bosib o'zgartiring`}
        >
          <FlagIcon code={selectedClock.code} size={18} rounded />
          <span className="flex flex-col leading-none">
            <span className="text-[12.5px] font-semibold tabular-nums tracking-tight text-[var(--text-primary)]">
              {getTimeInTz(selectedClock.tz)}
            </span>
            <span className="mt-1 hidden text-[9.5px] font-medium leading-none text-[var(--text-muted)] sm:block">
              {selectedClock.label} &middot; {formatDate(currentTime, selectedClock.tz)}
            </span>
          </span>
          <svg
            width="10"
            height="10"
            viewBox="0 0 10 10"
            fill="none"
            className={`ml-0.5 text-[var(--text-muted)] transition-transform ${clockDropdownOpen ? 'rotate-180' : ''}`}
          >
            <path d="M2 3.5L5 7L8 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {clockDropdownOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setClockDropdownOpen(false)}
            />
            <div className="absolute right-0 top-full z-50 mt-2 max-h-80 w-60 overflow-y-auto rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] p-1 shadow-[var(--shadow-lg)]">
              {worldClocks.map((c, i) => (
                <button
                  key={c.code}
                  type="button"
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-hover)] ${
                    i === clockIdx ? 'bg-[var(--accent-muted)]' : ''
                  }`}
                  onClick={() => {
                    setClockIdx(i);
                    setClockDropdownOpen(false);
                  }}
                >
                  <FlagIcon code={c.code} size={18} rounded />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[12px] font-medium text-[var(--text-primary)]">
                      {c.label}
                    </span>
                    <span className="text-[10.5px] font-semibold tabular-nums text-[var(--text-muted)]">
                      {getTimeInTz(c.tz)}
                    </span>
                  </div>
                  {i === clockIdx && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export { WeatherWidget };

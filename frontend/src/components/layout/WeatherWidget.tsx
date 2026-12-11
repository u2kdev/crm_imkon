'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useThemeStore } from '@/store';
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
              <stop offset="0%" stopColor="#FFE066" />
              <stop offset="100%" stopColor="#F59E0B" />
            </radialGradient>
            <linearGradient id="sunRayGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'cloudy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <circle cx="44" cy="20" r="8" fill="#FBBF24" opacity="0.8">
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
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#CBD5E1" />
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
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
            <linearGradient id="rainDrop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#3B82F6" />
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
              fill="#93C5FD"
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
              <stop offset="0%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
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
            fill="#FBBF24"
            stroke="#F59E0B"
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
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#475569" />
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
            <circle key={i} cx={x} cy={46} r="1.5" fill="#93C5FD">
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
              <stop offset="0%" stopColor="#A0AEC0" />
              <stop offset="100%" stopColor="#718096" />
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
              stroke="#94A3B8"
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
          <circle cx="32" cy="32" r="14" fill="#FBBF24" />
        </svg>
      );
  }
};

const WeatherWidget = () => {
  const { theme } = useThemeStore();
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
  const isDark = theme === 'dark';

  if (loading) {
    return (
      <div className="flex items-center gap-2">
        <div
          className="h-9 w-24 rounded-xl animate-pulse"
          style={{ background: 'var(--bg-muted)' }}
        />
        <div
          className="h-9 w-28 rounded-xl animate-pulse"
          style={{ background: 'var(--bg-muted)' }}
        />
      </div>
    );
  }

  const diffNum = usdRate ? parseFloat(usdRate.diff) : 0;
  const isUp = diffNum > 0;
  const isDown = diffNum < 0;

  const eurDiffNum = eurRate ? parseFloat(eurRate.diff) : 0;
  const eurIsUp = eurDiffNum > 0;
  const eurIsDown = eurDiffNum < 0;

  /* Helper: render a compact currency pill */
  const CurrencyPill = ({
    label,
    rate,
    diff,
    up,
    down,
    icon,
    color,
  }: {
    label: string;
    rate: string;
    diff: string;
    up: boolean;
    down: boolean;
    icon: React.ReactNode;
    color: string;
  }) => (
    <div
      className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all cursor-default group"
      style={{
        background: isDark
          ? `linear-gradient(135deg, ${color}14, ${color}0F)`
          : `linear-gradient(135deg, ${color}0F, ${color}0A)`,
        border: `1px solid ${isDark ? `${color}2E` : `${color}1F`}`,
      }}
      title={`Markaziy Bank kursi • O'zgarish: ${up ? '+' : ''}${diff} so'm`}
    >
      <div
        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{
          background: isDark ? `${color}26` : `${color}1A`,
        }}
      >
        {icon}
      </div>
      <div className="flex flex-col">
        <div className="flex items-baseline gap-1.5">
          <span
            className="text-[13px] font-bold leading-tight tabular-nums"
            style={{
              color: 'var(--text-primary)',
              fontFeatureSettings: '"tnum"',
            }}
          >
            {Number(rate).toLocaleString('uz-UZ')}
          </span>
          <span
            className="text-[9px] font-semibold leading-tight"
            style={{ color: 'var(--text-dim)' }}
          >
            so&apos;m
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span
            className="text-[9px] font-medium leading-tight"
            style={{ color: 'var(--text-dim)' }}
          >
            {label}
          </span>
          <span
            className="text-[9px] font-bold leading-tight tabular-nums flex items-center gap-0.5"
            style={{
              color: up
                ? 'rgb(34,197,94)'
                : down
                  ? 'rgb(239,68,68)'
                  : 'var(--text-dim)',
              fontFeatureSettings: '"tnum"',
            }}
          >
            {up ? (
              <svg width="8" height="8" viewBox="0 0 10 10" fill="currentColor">
                <path d="M5 1L9 6H1L5 1Z" />
              </svg>
            ) : down ? (
              <svg width="8" height="8" viewBox="0 0 10 10" fill="currentColor">
                <path d="M5 9L1 4H9L5 9Z" />
              </svg>
            ) : null}
            {up ? '+' : ''}
            {diff}
          </span>
        </div>
      </div>
    </div>
  );

  const selectedClock = worldClocks[clockIdx];

  return (
    <div className="flex items-center gap-2">
      {/* USD */}
      {usdRate && (
        <CurrencyPill
          label="USD"
          rate={usdRate.rate}
          diff={usdRate.diff}
          up={isUp}
          down={isDown}
          color="#10B981"
          icon={
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ color: '#10B981' }}
            >
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          }
        />
      )}

      {/* EUR */}
      {eurRate && (
        <CurrencyPill
          label="EUR"
          rate={eurRate.rate}
          diff={eurRate.diff}
          up={eurIsUp}
          down={eurIsDown}
          color="#6366F1"
          icon={
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ color: '#6366F1' }}
            >
              <path d="M4 10h12M4 14h12M6 6a8 8 0 0 1 0 12" />
            </svg>
          }
        />
      )}

      {(usdRate || eurRate) && (
        <div
          className="hidden sm:block w-px h-7"
          style={{ background: 'var(--border-primary)' }}
        />
      )}

      {/* Weather */}
      {weather && weatherInfo && (
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all cursor-default group"
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(99,102,241,0.08), rgba(59,130,246,0.06))'
              : 'linear-gradient(135deg, rgba(99,102,241,0.05), rgba(59,130,246,0.04))',
            border: `1px solid ${isDark ? 'rgba(99,102,241,0.15)' : 'rgba(99,102,241,0.1)'}`,
          }}
          title={`${weatherInfo.label} • Namlik: ${weather.humidity}% • Shamol: ${weather.windSpeed} km/s`}
        >
          <div className="flex-shrink-0 transform group-hover:scale-110 transition-transform duration-300">
            <WeatherIcon type={weatherInfo.type} size={30} />
          </div>
          <div className="flex flex-col">
            <div className="flex items-baseline gap-0.5">
              <span
                className="text-[15px] font-bold leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {weather.temperature}°
              </span>
              <span
                className="text-[9px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                C
              </span>
            </div>
            <span
              className="text-[9px] leading-tight font-medium"
              style={{ color: 'var(--text-dim)' }}
            >
              {cityName}
            </span>
          </div>
        </div>
      )}

      <div
        className="hidden sm:block w-px h-7"
        style={{ background: 'var(--border-primary)' }}
      />

      {/* World Clock — single, clickable to change */}
      <div className="hidden sm:flex items-center relative">
        <div
          className="flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-xl transition-all hover:bg-[var(--bg-muted)]"
          onClick={() => setClockDropdownOpen((prev) => !prev)}
          title={`${selectedClock.label} vaqti — bosib o'zgartiring`}
        >
          <FlagIcon code={selectedClock.code} size={22} rounded />
          <div className="flex flex-col">
            <span
              className="text-[15px] font-bold tracking-tight tabular-nums leading-tight"
              style={{
                color: 'var(--text-primary)',
                fontFeatureSettings: '"tnum"',
              }}
            >
              {getTimeInTz(selectedClock.tz)}
            </span>
            <span
              className="text-[8px] leading-tight font-medium"
              style={{ color: 'var(--text-dim)' }}
            >
              {selectedClock.label} • {formatDate(currentTime, selectedClock.tz)}
            </span>
          </div>
          <svg
            width="10"
            height="10"
            viewBox="0 0 10 10"
            fill="var(--text-dim)"
            className={`ml-0.5 transition-transform ${clockDropdownOpen ? 'rotate-180' : ''}`}
          >
            <path d="M2 3.5L5 7L8 3.5" stroke="var(--text-dim)" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* Dropdown */}
        {clockDropdownOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setClockDropdownOpen(false)}
            />
            <div
              className="absolute right-0 top-full mt-1 z-50 w-56 max-h-80 overflow-y-auto rounded-xl border shadow-xl shadow-black/20"
              style={{
                background: 'var(--bg-primary)',
                borderColor: 'var(--border-primary)',
              }}
            >
              {worldClocks.map((c, i) => (
                <button
                  key={c.code}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[var(--bg-muted)] ${
                    i === clockIdx ? 'bg-[var(--bg-muted)]' : ''
                  }`}
                  onClick={() => {
                    setClockIdx(i);
                    setClockDropdownOpen(false);
                  }}
                >
                  <FlagIcon code={c.code} size={20} rounded />
                  <div className="flex flex-col flex-1 min-w-0">
                    <span
                      className="text-xs font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {c.label}
                    </span>
                    <span
                      className="text-[10px] tabular-nums font-bold"
                      style={{
                        color: 'var(--text-secondary)',
                        fontFeatureSettings: '"tnum"',
                      }}
                    >
                      {getTimeInTz(c.tz)}
                    </span>
                  </div>
                  {i === clockIdx && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgb(34,197,94)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Main local date below clocks on mobile */}
      <div className="sm:hidden flex flex-col items-end min-w-[52px]">
        <span
          className="text-[15px] font-bold tracking-tight tabular-nums leading-tight"
          style={{
            color: 'var(--text-primary)',
            fontFeatureSettings: '"tnum"',
          }}
        >
          {formatTime(currentTime, selectedClock.tz)}
        </span>
        <span
          className="text-[9px] leading-tight font-medium"
          style={{ color: 'var(--text-dim)' }}
        >
          {formatDate(currentTime, selectedClock.tz)}
        </span>
      </div>
    </div>
  );
};

export { WeatherWidget };
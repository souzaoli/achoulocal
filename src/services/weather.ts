import type { CityConfig } from '../data/cities';

export type WeatherConditionKind =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'storm';

export interface CityWeatherSnapshot {
  citySlug: string;
  temperatureC: number | null;
  isDay: boolean;
  weatherCode: number | null;
  rainMm: number;
  isRaining: boolean;
  conditionKind: WeatherConditionKind;
  conditionLabel: string;
  localTimeLabel: string;
  localHour: number;
  sunriseLabel?: string;
  sunsetLabel?: string;
  recommendedColorScheme: 'LIGHT' | 'DARK';
  source: 'open-meteo' | 'local-clock';
}

function getBrazilLocalClock(): { hour: number; timeLabel: string; isDaytime: boolean } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const minStr = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const hour = Number.parseInt(hourStr, 10);
    const validHour = Number.isFinite(hour) ? hour % 24 : now.getHours();
    return {
      hour: validHour,
      timeLabel: `${String(validHour).padStart(2, '0')}:${minStr}`,
      isDaytime: validHour >= 6 && validHour < 18,
    };
  } catch {
    const hour = now.getHours();
    const min = String(now.getMinutes()).padStart(2, '0');
    return {
      hour,
      timeLabel: `${String(hour).padStart(2, '0')}:${min}`,
      isDaytime: hour >= 6 && hour < 18,
    };
  }
}

function classifyWmoWeather(
  code: number | null,
  isDay: boolean,
  rainMm: number
): { kind: WeatherConditionKind; label: string; isRaining: boolean } {
  if (code === null || !Number.isFinite(code)) {
    return {
      kind: 'clear',
      label: isDay ? 'Dia claro' : 'Noite',
      isRaining: false,
    };
  }

  const hasMeasuredRain = Number.isFinite(rainMm) && rainMm > 0;
  const isStormCode = code >= 95 && code <= 99;
  const isRainOrDrizzleCode =
    (code >= 51 && code <= 67) || (code >= 80 && code <= 82);

  if (isStormCode && hasMeasuredRain) {
    return { kind: 'storm', label: 'Tempestade', isRaining: true };
  }
  if (isRainOrDrizzleCode && hasMeasuredRain) {
    return { kind: 'rain', label: 'Chuva', isRaining: true };
  }

  if (code === 3 || code === 45 || code === 48 || isRainOrDrizzleCode || isStormCode) {
    return {
      kind: 'cloudy',
      label: isDay ? 'Nublado' : 'Noite nublada',
      isRaining: false,
    };
  }
  if (code === 1 || code === 2) {
    return {
      kind: 'partly-cloudy',
      label: isDay ? 'Parc. nublado' : 'Noite com nuvens',
      isRaining: false,
    };
  }

  return {
    kind: 'clear',
    label: isDay ? 'Céu limpo' : 'Noite limpa',
    isRaining: false,
  };
}

export function buildClockFallbackWeather(citySlug: string): CityWeatherSnapshot {
  const clock = getBrazilLocalClock();
  const isDay = clock.isDaytime;
  return {
    citySlug,
    temperatureC: null,
    isDay,
    weatherCode: null,
    rainMm: 0,
    isRaining: false,
    conditionKind: 'clear',
    conditionLabel: isDay ? 'Dia' : 'Noite',
    localTimeLabel: clock.timeLabel,
    localHour: clock.hour,
    recommendedColorScheme: isDay ? 'LIGHT' : 'DARK',
    source: 'local-clock',
  };
}

function parseLocalMinutesFromIso(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return null;
  const h = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function formatTimeFromIso(iso?: string | null): string | undefined {
  if (!iso || typeof iso !== 'string') return undefined;
  const match = iso.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : undefined;
}

export async function fetchCityWeather(
  city: CityConfig,
  signal?: AbortSignal
): Promise<CityWeatherSnapshot> {
  const clock = getBrazilLocalClock();

  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(city.latitude));
    url.searchParams.set('longitude', String(city.longitude));
    url.searchParams.set('current', 'temperature_2m,is_day,weather_code,rain');
    url.searchParams.set('daily', 'sunrise,sunset');
    url.searchParams.set('forecast_days', '1');
    url.searchParams.set('timezone', 'America/Sao_Paulo');

    const response = await fetch(url.toString(), { signal });
    if (!response.ok) {
      return buildClockFallbackWeather(city.slug);
    }

    const data = (await response.json()) as {
      current?: {
        temperature_2m?: number;
        is_day?: number;
        weather_code?: number;
        rain?: number;
      };
      daily?: {
        sunrise?: string[];
        sunset?: string[];
      };
    };

    const current = data.current;
    if (!current) {
      return buildClockFallbackWeather(city.slug);
    }

    const sunriseIso = data.daily?.sunrise?.[0] ?? null;
    const sunsetIso = data.daily?.sunset?.[0] ?? null;
    const sunriseMins = parseLocalMinutesFromIso(sunriseIso);
    const sunsetMins = parseLocalMinutesFromIso(sunsetIso);
    const [, minStr = '00'] = clock.timeLabel.split(':');
    const nowMins = clock.hour * 60 + (Number.parseInt(minStr, 10) || 0);

    let isDay: boolean;
    if (sunriseMins !== null && sunsetMins !== null) {
      isDay = nowMins >= sunriseMins && nowMins < sunsetMins;
    } else if (typeof current.is_day === 'number') {
      isDay = current.is_day === 1;
    } else {
      isDay = clock.isDaytime;
    }

    const weatherCode =
      typeof current.weather_code === 'number' ? current.weather_code : null;
    const rainMm =
      typeof current.rain === 'number' && Number.isFinite(current.rain)
        ? Math.max(0, current.rain)
        : 0;
    const temperatureC =
      typeof current.temperature_2m === 'number' && Number.isFinite(current.temperature_2m)
        ? Math.round(current.temperature_2m)
        : null;

    const classified = classifyWmoWeather(weatherCode, isDay, rainMm);

    return {
      citySlug: city.slug,
      temperatureC,
      isDay,
      weatherCode,
      rainMm,
      isRaining: classified.isRaining,
      conditionKind: classified.kind,
      conditionLabel: classified.label,
      localTimeLabel: clock.timeLabel,
      localHour: clock.hour,
      sunriseLabel: formatTimeFromIso(sunriseIso),
      sunsetLabel: formatTimeFromIso(sunsetIso),
      recommendedColorScheme: isDay ? 'LIGHT' : 'DARK',
      source: 'open-meteo',
    };
  } catch {
    return buildClockFallbackWeather(city.slug);
  }
}

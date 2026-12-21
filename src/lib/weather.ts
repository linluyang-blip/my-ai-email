export type Weather = {
  location: string;
  date: string;
  condition: string;
  currentTemperature: number;
  maxTemperature: number;
  minTemperature: number;
  rainProbability: number;
};

type OpenMeteoResponse = {
  current: { temperature_2m: number };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
};

const LOCATION = { name: "高雄", latitude: "22.6273", longitude: "120.3014" };

// WMO 天氣代碼
function describeWeather(code: number): string {
  if (code === 0) return "晴天";
  if (code <= 2) return "晴時多雲";
  if (code === 3) return "陰天";
  if (code <= 48) return "有霧";
  if (code <= 57) return "毛毛雨";
  if (code <= 67) return "下雨";
  if (code <= 77) return "下雪";
  if (code <= 82) return "陣雨";
  if (code <= 86) return "陣雪";
  return "雷雨";
}

export async function getTodayWeather(): Promise<Weather> {
  const params = new URLSearchParams({
    latitude: LOCATION.latitude,
    longitude: LOCATION.longitude,
    current: "temperature_2m",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "Asia/Taipei",
    forecast_days: "1",
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Open-Meteo 回應 ${res.status}`);

  const { current, daily }: OpenMeteoResponse = await res.json();
  return {
    location: LOCATION.name,
    date: daily.time[0],
    condition: describeWeather(daily.weather_code[0]),
    currentTemperature: current.temperature_2m,
    maxTemperature: daily.temperature_2m_max[0],
    minTemperature: daily.temperature_2m_min[0],
    rainProbability: daily.precipitation_probability_max[0],
  };
}

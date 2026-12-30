type Meter = { lat: number; lng: number; base: number; baseMeters: number; step: number; stepMeters: number; stepSeconds: number };

const JAPAN: Meter[] = [
  { lat: 35.68, lng: 139.76, base: 500, baseMeters: 1000, step: 100, stepMeters: 232, stepSeconds: 85 },
  { lat: 35.17, lng: 136.91, base: 500, baseMeters: 910, step: 100, stepMeters: 232, stepSeconds: 85 },
  { lat: 34.69, lng: 135.5, base: 600, baseMeters: 1200, step: 100, stepMeters: 231, stepSeconds: 85 },
  { lat: 43.06, lng: 141.35, base: 600, baseMeters: 1050, step: 100, stepMeters: 272, stepSeconds: 100 },
  { lat: 33.59, lng: 130.4, base: 600, baseMeters: 1100, step: 100, stepMeters: 287, stepSeconds: 105 },
];

const MOVING_SPEED = 30 / 3.6;

export function estimateTaxi(input: {
  country: string;
  lat: number;
  lng: number;
  meters: number;
  seconds: number;
  departAt: number | null;
}): { amount: number; currency: string } | null {
  if (input.country !== "JP" || input.meters <= 0) return null;
  const meter = JAPAN.reduce((best, item) =>
    Math.hypot(item.lat - input.lat, item.lng - input.lng) < Math.hypot(best.lat - input.lat, best.lng - input.lng) ? item : best,
  );
  const minute = input.departAt === null ? 720 : input.departAt % 1440;
  const night = minute >= 1320 || minute < 300;
  const waiting = Math.max(0, input.seconds - input.meters / MOVING_SPEED);
  const ridden = (input.meters + waiting * (meter.stepMeters / meter.stepSeconds)) * (night ? 1.2 : 1);
  const extra = Math.max(0, Math.ceil((ridden - meter.baseMeters) / meter.stepMeters));
  return { amount: meter.base + extra * meter.step, currency: "JPY" };
}

export const SNOW_PER_RESERVE = 10;

export function ballSnowMass(radius: number): number {
  return radius * radius * .075;
}

export function radiusFromSnow(mass: number): number {
  return Math.sqrt(mass / .075);
}

export function splitSnowCredit(reserve: number, mass: number, limit: number) {
  const stored = Math.min(mass, Math.max(0, limit - reserve) * SNOW_PER_RESERVE);
  return { balance: reserve + stored / SNOW_PER_RESERVE, overflow: mass - stored };
}

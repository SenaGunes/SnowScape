export const SNOW_PER_RESERVE = 10;

export function ballSnowMass(radius: number): number {
  return radius * radius * .075;
}

export function radiusFromSnow(mass: number): number {
  return Math.sqrt(mass / .075);
}

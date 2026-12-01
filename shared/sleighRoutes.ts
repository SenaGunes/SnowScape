const ROUTES = [
  { height: .33, arc: .065, slope: .055 },
  { height: .46, arc: .042, slope: -.063 },
  { height: .53, arc: .09, slope: .027 },
  { height: .40, arc: .06, slope: -.035 }
];

export function planSleighFlight(previous: number, random = Math.random) {
  const available = ROUTES.map((_, route) => route).filter((route) => route !== previous);
  const route = available[Math.floor(random() * available.length)];
  const direction: 1 | -1 = random() < .5 ? 1 : -1;
  const gifts = random();
  return {
    route, ...ROUTES[route], direction, speed: 112 + random() * 29,
    gifts: gifts < .20 ? 0 : gifts < .68 ? 1 : gifts < .94 ? 2 : 3,
    cooldown: 43 + random() * 34
  };
}

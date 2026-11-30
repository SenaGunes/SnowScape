import assert from 'node:assert/strict';
import test from 'node:test';
import { SnowEngine } from '../src/engine/SnowEngine.ts';
import { PhysicsWorld } from '../src/engine/PhysicsWorld.ts';
import { ParticleSystem } from '../src/engine/ParticleSystem.ts';
import { PlowSystem, VEHICLE_SCALE } from '../src/engine/PlowSystem.ts';
import { createSnowmanFromBalls, findStackTarget } from '../src/engine/stacking.ts';
import { THEMES } from '../src/themes/themes.ts';
import { DEFAULT_STATE } from '../shared/types.ts';
import { ORNAMENT_COUNT, placeOrnament, sanitizeOrnaments, unlockOrnament } from '../shared/ornaments.ts';
import { rollWinterReward, sanitizeWinterCollection, sanitizeSnowmanRewards, WINTER_REWARDS, REWARD_WEIGHTS } from '../shared/winterCollection.ts';
import { planSleighFlight } from '../shared/sleighRoutes.ts';
import { PERFORMANCE_PROFILES, resolvePerformanceProfile } from '../shared/performance.ts';
import { ballSnowMass, SNOW_PER_RESERVE, splitSnowCredit } from '../shared/snowMass.ts';
import { liveSnowControls, weatherPresentation, sanitizeCurrentWeather, sanitizeWeatherPlace } from '../shared/liveWeather.ts';
import { advanceGuide, GUIDE_STEPS, isGuideStatus } from '../shared/onboarding.ts';
import { GiftSystem } from '../src/engine/GiftSystem.ts';

test('Onboarding advances only on the expected action and completes after resume', () => {
  assert.equal(new Set(GUIDE_STEPS).size, GUIDE_STEPS.length);
  for (let index = 0; index < GUIDE_STEPS.length; index++) {
    const step = GUIDE_STEPS[index];
    const wrong = GUIDE_STEPS[(index + 3) % GUIDE_STEPS.length];
    assert.equal(advanceGuide(step, wrong), null);
    assert.equal(advanceGuide(step, step), GUIDE_STEPS[index + 1] ?? 'completed');
  }
  assert.equal(isGuideStatus('completed'), true);
  assert.equal(isGuideStatus('welcome'), false);
  assert.equal(isGuideStatus({ status: 'skipped' }), false);
});

test('A practice gift is immediately interactive, survives waiting and then uses the normal opening lifecycle', () => {
  const gifts = new GiftSystem();
  const terrain = new SnowEngine(800, 600);
  const particles = new ParticleSystem();
  const example = gifts.placePracticeGift(402, 540);
  assert.equal(gifts.hit(402, 540), example);
  gifts.update(53, 800, 600, terrain, particles);
  assert.equal(gifts.hit(example.x, example.y), example);
  assert.ok(gifts.open(example.id, [], particles));
  assert.equal(gifts.open(example.id, [], particles), null);
  gifts.update(2, 800, 600, terrain, particles);
  assert.equal(gifts.boxes.length, 0);
});

test('Live snow responds to snowy WMO codes and measured snowfall, not rain, and uses signed wind', async () => {
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.ts');
  const wet = { temperature: 7, apparent: 4, code: 61, isDay: true,
    precipitation: 1.2, snowfall: 0, windSpeed: 30, windDirection: 90, fetchedAt: Date.now() };
  assert.equal(sanitizeCurrentWeather(wet), wet);
  assert.equal(sanitizeCurrentWeather({ ...wet, snowfall: null }), null);
  assert.equal(sanitizeWeatherPlace({ latitude: 999, longitude: 0, city: 'x' }), null);
  assert.deepEqual(liveSnowControls(wet), { density: 0, wind: -37.5, mode: 'windy' });
  assert.ok(liveSnowControls({ ...wet, code: 71 }).density > 0);
  const winter = liveSnowControls({ ...wet, code: 75, snowfall: .8, windDirection: 270 });
  assert.equal(winter.mode, 'heavy');
  assert.equal(winter.wind, 37.5);
  assert.ok(winter.density >= 60);
  assert.equal(weatherPresentation({ ...wet, code: 0, isDay: false }).icon, 'night');
  assert.equal(weatherPresentation({ ...wet, code: 45 }).icon, 'fog');
  const weather = new WeatherSystem();
  assert.equal(weather.controls(.05, 70, 12, false).density, 70);
  assert.ok(weather.controls(.05, 0, -20, true).density > 0);
  for (let i = 0; i < 400; i++) weather.controls(.05, 0, -20, true);
  assert.equal(weather.controls(.05, 0, -20, true).density, 0);
  assert.ok(weather.controls(.05, 70, 12, false).density < 70);
});

test('Usable ground excludes packed base and queued overflow, while reserve and balls use the same conversion', () => {
  const snow = new SnowEngine(650, 480);
  assert.equal(ballSnowMass(20), 3 * SNOW_PER_RESERVE);
  const initial = snow.getUsableSnowMass();
  const scoop = snow.scoopSnow(213, 22, 6, 8, undefined, ballSnowMass(17));
  assert.ok(scoop > 0 && Math.abs(initial - snow.getUsableSnowMass() - scoop) < 1e-8);
  const { balance, overflow } = splitSnowCredit(98, 53, 100);
  assert.equal(balance, 100);
  assert.equal(overflow, 33);
  const before = snow.getSnowMass();
  snow.receiveSnow(5, 22, overflow);
  assert.ok(snow.getUsableSnowMass() < snow.getSnowMass());
  assert.ok(Math.abs(snow.getSnowMass() - before - overflow) < 1e-8);
});

test('Ground paint reuses immobile snow but follows accumulated motion and ridge/crystal changes', () => {
  const snow = new SnowEngine(640, 480);
  const depth = snow.heightMap;
  depth.fill(30);
  const painted = depth.slice();
  assert.equal(snow.bankNeedsRepaint(painted, 1), false);
  depth[30] += .07;
  assert.equal(snow.bankNeedsRepaint(painted, 1), false);
  assert.equal(snow.bankNeedsRepaint(painted, 2), true);
  depth[30] += .06;
  assert.equal(snow.bankNeedsRepaint(painted, 1), true);

  depth.set(painted);
  depth[16] = 30.67;
  const ridge = depth.slice();
  depth[16] = 30.7;
  assert.equal(snow.bankNeedsRepaint(ridge, 1), true);

  depth.fill(30);
  depth[5] = 33.99;
  const crystals = depth.slice();
  depth[5] = 34;
  assert.equal(snow.bankNeedsRepaint(crystals, 1), true);
});

test('All four weather modes separate flake count, size, speed and signed wind without dropping a depth layer', async () => {
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.ts');
  const profiles = {};
  for (const mode of ['light', 'flurries', 'windy', 'heavy']) {
    const weather = new WeatherSystem();
    const terrain = new SnowEngine(960, 640);
    let result;
    for (let i = 0; i < 450; i++) {
      result = weather.update(.05, mode);
      terrain.update(.05, 70, 38, false, result);
    }
    profiles[mode] = { ...result, mass: terrain.getUsableSnowMass(), particles: terrain.flakes.length };
    assert.equal(new Set(terrain.flakes.map(({ depth }) => depth)).size, 3);
  }
  assert.ok(profiles.light.particles < profiles.flurries.particles && profiles.flurries.particles < profiles.heavy.particles);
  assert.ok(profiles.light.size < profiles.windy.size && profiles.flurries.size > profiles.heavy.size);
  assert.ok(profiles.flurries.speed < profiles.heavy.speed && profiles.windy.wind > 2 * profiles.flurries.wind);
  assert.ok(profiles.heavy.mass > profiles.flurries.mass && profiles.flurries.mass > profiles.light.mass);
});

test('Legacy performance settings resolve to the new profiles without changing snowfall mass', () => {
  assert.equal(resolvePerformanceProfile({ targetFps: 30 }), 'low');
  assert.equal(resolvePerformanceProfile({ targetFps: 60, lowPowerMode: true }), 'low');
  assert.equal(resolvePerformanceProfile({ targetFps: 60 }), 'balanced');
  assert.equal(resolvePerformanceProfile({ targetFps: 30, performanceProfile: 'high' }), 'high');
  const low = new SnowEngine(900, 620), high = new SnowEngine(900, 620);
  for (let i = 0; i < 240; i++) {
    low.update(1 / 60, 100, 28, true, undefined, [], undefined, PERFORMANCE_PROFILES.low.flakes);
    high.update(1 / 60, 100, 28, false, undefined, [], undefined, PERFORMANCE_PROFILES.high.flakes);
  }
  assert.ok(high.flakes.length > low.flakes.length);
  assert.equal(low.getSnowMass(), high.getSnowMass());
  const particles = new ParticleSystem();
  particles.setBudget(PERFORMANCE_PROFILES.low.particles);
  for (let i = 0; i < 16; i++) {
    particles.emit('snow-puff', 0, 0, 500);
    assert.equal(particles.particles.length, PERFORMANCE_PROFILES.low.particles);
    particles.update(1, 0);
    assert.equal(particles.particles.length, 0);
  }
  assert.equal(particles.pool.length, PERFORMANCE_PROFILES.low.particles);
});

test('Fixed-step rolling gives the same ball motion and pickup at 30 and 60 FPS', () => {
  const simulate = (fps) => {
    const snow = new SnowEngine(1000, 680);
    const particles = new ParticleSystem();
    const physics = new PhysicsWorld(1000, 680);
    for (let x = 200; x < 800; x += 8) snow.addSnowAt(x, 12, 55);
    const ball = physics.spawnBall(230, snow.getSurfaceY(230) - 18, 18, 5);
    for (let step = 0; step < fps * 2; step++) physics.update(1 / fps, snow, particles);
    return [ball.body.position.x, ball.body.position.y, ball.mass, snow.getSnowMass()];
  };
  assert.deepEqual(simulate(30), simulate(60));
});

test('Wider plow detects an obstacle beyond the previous nose and fully leaves after recovery', () => {
  const width = 960;
  const snow = new SnowEngine(width, 680), plows = new PlowSystem(), particles = new ParticleSystem();
  plows.syncCount(1, width);
  for (let x = 151; x < 250; x += 8) snow.addSnowAt(x, 16, 55);
  const tick = (canClear) => plows.update(.05, width, 680, snow, particles, () => {}, canClear);
  for (let i = 0; i < 160 && plows.getPlows()[0]?.mode !== 'clear'; i++) tick();
  const truck = plows.getPlows()[0];
  assert.equal(truck?.mode, 'clear');
  assert.equal(VEHICLE_SCALE / 1.32, 1.2);
  const nose = truck.x + truck.dir * 30 * VEHICLE_SCALE;
  assert.equal(plows.hitTest(nose - truck.dir * .5, snow.getSurfaceY(truck.x) - 22, 680, snow), truck);
  assert.equal(plows.hitTest(nose + truck.dir * 1.2, snow.getSurfaceY(truck.x) - 22, 680, snow), null);
  const obstacle = nose + truck.dir * 2;
  assert.ok(Math.abs(obstacle - (truck.x + truck.dir * 30 * 1.32)) > 8);
  const block = (x) => Math.abs(x - obstacle) > 4;
  const previous = truck.x;
  for (let i = 0; i < 10; i++) tick(block);
  assert.equal(truck.x, previous);
  for (let i = 0; i < 240 && plows.getPlows().includes(truck); i++) tick(block);
  assert.ok(!plows.getPlows().includes(truck));
  assert.ok(truck.x < -30 * VEHICLE_SCALE || truck.x > width + 30 * VEHICLE_SCALE);
});

test('Snowman sparkle trail and directional plow spray stay bounded and expire', () => {
  const effects = new ParticleSystem();
  for (let i = 0; i < 80; i++) effects.emitSnowmanTrail(100, 90, 1, false);
  assert.equal(effects.particles.length, 28);
  assert.ok(effects.particles.every((p) => p.vx < 0 && p.maxLife >= 1.2 && p.maxLife <= 1.85));
  effects.emitPlowSpray(110, 98, -1, 40);
  const spray = effects.particles.filter((p) => p.kind === 'snow-puff');
  assert.equal(spray.length, 4);
  assert.ok(spray.every((p) => p.x < 110 && p.vx < 0 && p.vy < 0 && p.maxLife <= .51));
  for (let i = 0; i < 40; i++) effects.update(.05, 0);
  assert.equal(effects.particles.length, 0);
  for (let i = 0; i < 80; i++) effects.emitSnowmanTrail(100, 90, -1, true);
  assert.equal(effects.particles.length, 12);
});

test('Plow wheels turn with actual travel, the blade lowers progressively and spray starts at the blade', () => {
  const width = 1000, height = 700, dt = 1 / 60;
  const snow = new SnowEngine(width, height), plows = new PlowSystem(), particles = new ParticleSystem();
  const spray = [];
  particles.emitPlowSpray = (...args) => spray.push(args);
  plows.syncCount(1, width);
  for (let x = 149; x < 248; x += 7) snow.addSnowAt(x, 16, 48);
  const tick = (allowed) => plows.update(dt, width, height, snow, particles, () => {}, allowed);
  for (let i = 0; i < 240 && plows.getPlows()[0]?.mode !== 'clear'; i++) tick();
  const truck = plows.getPlows()[0];
  assert.equal(truck?.mode, 'clear');
  const from = truck.x, angle = truck.wheelAngle;
  tick();
  assert.ok(truck.bladeTravel > 0 && truck.bladeTravel < .3);
  assert.ok(Math.abs(truck.wheelAngle - angle - (truck.x - from) / (6.2 * VEHICLE_SCALE)) < 1e-8);
  for (let i = 0; i < 45; i++) tick();
  assert.ok(truck.bladeTravel > .95 && spray.length > 2);
  assert.ok(spray.every(([x, , dir, loadRate]) => x > from + 30 && dir === 1 && loadRate > 0));
  const nose = truck.x + truck.dir * 30 * VEHICLE_SCALE;
  const block = (x) => Math.abs(nose - x) > 5;
  const before = truck.wheelAngle, emissions = spray.length;
  for (let i = 0; i < 18; i++) tick(block);
  assert.equal(truck.wheelAngle, before);
  assert.equal(spray.length, emissions);
  for (let i = 0; i < 80 && truck.wheelAngle >= before; i++) tick(block);
  assert.ok(truck.wheelAngle < before);
});

test('Winter reward rarity totals, two palettes, missing tiers, and selection validation', () => {
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < 10000; i++) counts[rollWinterReward([], () => (i + .5) / 10000).tier]++;
  assert.deepEqual(counts, REWARD_WEIGHTS.map((weight) => weight * 100));
  const unlocked = [];
  for (const _ of WINTER_REWARDS) {
    const item = rollWinterReward(unlocked, () => .34);
    assert.ok(item && !unlocked.includes(item.id));
    assert.equal(item.variant, unlocked.length >= WINTER_REWARDS.length / 2);
    unlocked.push(item.id);
  }
  assert.equal(rollWinterReward(unlocked), undefined);
  assert.deepEqual(sanitizeWinterCollection(undefined), { unlocked: [], active: {} });
  assert.deepEqual(sanitizeWinterCollection({ unlocked: ['lamp','lamp','hat','foo'], active: { village: 'lamp', hat: 'hat', animal: 'bird' } }),
    { unlocked: ['lamp','hat'], active: { village: 'lamp' } });
  assert.deepEqual(sanitizeSnowmanRewards({ hat: 'hat', pattern: 'lamp', strange: 'hat' }, ['hat','lamp']), { hat: 'hat' });
});

test('Sleigh flight varies routes, elevations, travel directions, timing and gift count', () => {
  let seed = 1500;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const routes = new Set(), heights = new Set(), dirs = new Set(), drops = new Set();
  let previous = -1;
  for (let i = 0; i < 480; i++) {
    const flight = planSleighFlight(previous, random);
    assert.notEqual(flight.route, previous);
    assert.ok(flight.cooldown >= 43 && flight.cooldown < 77);
    previous = flight.route;
    routes.add(previous); heights.add(flight.height); dirs.add(flight.direction); drops.add(flight.gifts);
  }
  assert.deepEqual([routes.size, heights.size, dirs.size, drops.size], [4, 4, 2, 4]);
});

test('Snow develops natural concentrations before dispatch and falls after plowing', () => {
  const width = 900, height = 660;
  const snow = new SnowEngine(width, height), plows = new PlowSystem(), particles = new ParticleSystem();
  const dt = .05, eligible = () => true;
  const start = snow.getSnowMass();
  plows.syncCount(0, width);
  for (let i = 0; i < 1450; i++) snow.update(dt, 80, 16, false);
  assert.equal(plows.getPlows().length, 0);
  assert.ok(snow.getSnowMass() > start);
  const depths = Array.from({ length: 30 }, (_, i) => snow.getHeightAt(i * 28));
  assert.ok(Math.max(...depths) - Math.min(...depths) > 4);
  plows.syncCount(1, width);
  let region;
  const deposited = snow.getSnowMass();
  let reserve = 0;
  for (let frame = 0; frame < 2200; frame++) {
    plows.update(dt, width, height, snow, particles, (credit) => { reserve += credit; }, eligible);
    const vehicle = plows.getPlows()[0];
    if (vehicle && !region) region = { ...vehicle.zone, before: snow.averageDepth(vehicle.zone.start, vehicle.zone.end, eligible) };
    if (region && !vehicle) break;
  }
  assert.ok(region && snow.averageDepth(region.start, region.end, eligible) < region.before);
  assert.equal(plows.getPlows().length, 0);
  assert.ok(Math.abs(snow.getSnowMass() + reserve - deposited) < 1e-6);
});

test('Opposite winds displace fresh drifts in opposite directions, and long storms retain sheltered relief', () => {
  const width = 1040, height = 700;
  const east = new SnowEngine(width, height), west = new SnowEngine(width, height);
  const dry = new SnowEngine(width, height);
  const start = east.getSnowMass();
  for (let frame = 0; frame < 750; frame++) {
    for (const [snow, wind, density] of [[east,40,48],[west,-40,48],[dry,0,0]]) snow.update(.04,density,wind,true);
    if (frame === 125) assert.ok(east.getSnowMass() > start);
  }
  const diff = (shift) => {
    let total = 0;
    for (let x = 140; x <= 900; x += 8) {
      const easternGrowth = east.getHeightAt(x) - dry.getHeightAt(x);
      const westernGrowth = west.getHeightAt(x - shift) - dry.getHeightAt(x - shift);
      total += (easternGrowth - westernGrowth) ** 2;
    }
    return total;
  };
  // At ±40 the lee profile moves ±40 px. Physical smoothing reduces local variation but keeps the sign.
  assert.ok(diff(80) < diff(0) && diff(80) < diff(-80));
  for (let frame = 0; frame < 3900; frame++) east.update(.2,100,40,true);
  const profile = Array.from({ length: 65 }, (_, i) => east.getHeightAt(i * 16));
  assert.ok(Math.max(...profile) <= 78 && Math.max(...profile) - Math.min(...profile) > 3);
  const x = profile.indexOf(Math.max(...profile)) * 16;
  const before = east.getSnowMass();
  const scoop = east.scoopSnow(x, 24, 7);
  assert.ok(scoop > 0 && Math.abs(east.getSnowMass() + scoop - before) < 1e-7);
});

test('Ornaments reject locked, duplicate and occupied placements and survive a save round trip', () => {
  let collection = sanitizeOrnaments(undefined);
  assert.equal(placeOrnament(collection, 0, 0), collection);
  for (let slot = 0; slot < ORNAMENT_COUNT; slot++) {
    const id = unlockOrnament(collection);
    collection = { ...collection, unlocked: [...collection.unlocked, id] };
    if (slot > 0) assert.equal(placeOrnament(collection, id, 0), collection);
    collection = placeOrnament(collection, id, slot);
    assert.equal(placeOrnament(collection, id, ORNAMENT_COUNT - 1), collection);
  }
  assert.equal(unlockOrnament(collection), undefined);
  assert.deepEqual(sanitizeOrnaments(JSON.parse(JSON.stringify(collection))), collection);
  assert.deepEqual(sanitizeOrnaments({ unlocked: [0, 0, -1, 99], placed: [0, 0, 1] }).placed.slice(0, 3),
    [0, null, null]);
});

test('Optional pointer wake stays local and sweeping conserves snow even near an edge', () => {
  const snow = new SnowEngine(880, 660);
  const before = snow.getSnowMass();
  assert.ok(snow.sweepSnow(18, 4) > 0);
  assert.ok(snow.sweepSnow(160, 185) > 0);
  assert.ok(Math.abs(snow.getSnowMass() - before) < 1e-8);
  assert.equal(snow.sweepSnow(100, 300), 0);
  snow.population = 2;
  const local = { ...snow.flakes[0], x: 150, y: 200 };
  const distant = { ...snow.flakes[1], x: 450, y: 200 };
  snow.flakes = [local, distant];
  snow.update(0, 0, 0, false, undefined, [], { x: 150, y: 200, dx: 20, dy: -10 });
  assert.ok(local.x > 150 && local.y < 200);
  assert.equal(distant.x, 450);
});

test('SnowEngine: snow accumulates, smooths, scoops, and resizes cleanly', () => {
  const snow = new SnowEngine(1200, 800);
  const before = snow.getHeightAt(600);
  snow.addSnowAt(600, 24, 15);
  const afterAdd = snow.getHeightAt(600);
  assert.ok(afterAdd > before, 'Snow height should increase after addSnowAt');

  const scooped = snow.scoopSnow(600, 24, 10);
  assert.ok(scooped > 0, 'Scooping should return positive collected snow');
  assert.ok(snow.getHeightAt(600) < afterAdd, 'Snow height should decrease after scooping');

  snow.resize(1920, 1080);
  assert.ok(snow.getSurfaceY(960, 1080) < 1080, 'Surface Y should stay above screen bottom after resize');
});

test('Plow dispatches only above threshold, prioritizes dense zones and cycles after exit', () => {
  const width = 1000;
  const height = 700;
  const snow = new SnowEngine(width, height);
  const particles = new ParticleSystem();
  const plows = new PlowSystem();
  plows.syncCount(2, width);
  let credited = 0;
  const keepSculptureSupported = (x) => Math.abs(x - 795) > 16;
  const tick = () => plows.update(0.05, width, height, snow, particles,
    (amount) => { credited += amount; }, keepSculptureSupported);
  for (let i = 0; i < 60; i++) tick();
  assert.equal(plows.getPlows().length, 0);

  for (let x = 123; x <= 248; x += 12) snow.addSnowAt(x, 13, 13);
  for (let x = 755; x <= 905; x += 12) snow.addSnowAt(x, 13, 28);
  const initialDepth = snow.getHeightAt(847);
  const protectedDepth = snow.getHeightAt(795);
  const pileDepth = snow.getHeightAt(948);
  let firstExit = false;
  let firstStarted = false;
  let secondStarted = false;
  const seen = new Set();
  for (let i = 0; i < 900; i++) {
    tick();
    const active = plows.getPlows();
    assert.ok(active.length <= 1);
    const vehicle = active[0];
    if (!vehicle) {
      if (firstStarted) firstExit = true;
      continue;
    }
    if (!firstStarted) {
      firstStarted = true;
      assert.equal(vehicle.id, 0);
      assert.ok(vehicle.x > width && vehicle.zone.start >= 700);
    }
    if (vehicle.id === 1) {
      assert.ok(firstExit);
      secondStarted = true;
      break;
    }
    seen.add(vehicle.mode);
    if (vehicle.mode === 'exit') assert.ok(vehicle.dir === 1 || vehicle.x <= width);
  }
  assert.ok(secondStarted);
  assert.deepEqual([...seen], ['approach', 'clear', 'deliver', 'exit']);
  assert.ok(snow.getHeightAt(847) < initialDepth);
  assert.equal(snow.getHeightAt(795), protectedDepth);
  assert.ok(snow.getHeightAt(948) > pileDepth);
  const pile = snow.getHeightAt(948);
  assert.ok(snow.scoopSnow(948, 12, 3) > 0);
  assert.ok(snow.getHeightAt(948) < pile);
  assert.ok(credited > 0);
});

test('PhysicsWorld & stacking: snowballs spawn, roll, and stack into 2-tier and 3-tier snowmen', () => {
  const snow = new SnowEngine(1280, 720);
  const particles = new ParticleSystem();
  const physics = new PhysicsWorld(1280, 720);

  const base = physics.spawnBall(400, 640, 34);
  const top = physics.spawnBall(402, 595, 22);
  physics.startDrag(top, 402, 595);

  const preview2 = findStackTarget(top, physics.getBalls(), [], () => ({
    centerX: 0,
    headCenterY: 0,
    headRadius: 0
  }));
  assert.ok(preview2 && preview2.targetType === 'ball', 'Should detect valid 2-ball stack target');

  const sm = createSnowmanFromBalls(base.radius, top.radius, preview2.snapX, 1280);
  assert.equal(sm.radii.length, 2);

  // Test 3rd snowball upgrade onto 2-tier snowman
  const head = physics.spawnBall(400, 520, 17);
  physics.startDrag(head, 400, 520);
  const preview3 = findStackTarget(head, [], [sm], () => ({
    centerX: 400,
    headCenterY: 570,
    headRadius: 22
  }));
  assert.ok(preview3 && preview3.targetType === 'snowman', 'Should detect valid 3rd-tier upgrade target');

  // Verify ball grows while rolled along ground
  const roller = physics.spawnBall(200, snow.getSurfaceY(200, 720) - 18, 18);
  const initialR = roller.radius;
  physics.startDrag(roller, 200, snow.getSurfaceY(200, 720) - 18);
  for (let x = 210; x <= 320; x += 10) {
    physics.moveDrag(x, snow.getSurfaceY(x, 720) - 18, snow, particles);
  }
  assert.ok(roller.radius > initialR, 'Rolling snowball across snowbank should grow radius');
});

test('Themes & Default State: all 5 themes and valid defaults exist', () => {
  const themeKeys = Object.keys(THEMES);
  assert.equal(themeKeys.length, 5);
  assert.equal(DEFAULT_STATE.settings.targetFps, 60);
  assert.equal(DEFAULT_STATE.settings.theme, 'pastel-morning');
});

test('A snowball does not grow while dragged across the compacted base', () => {
  const snow = new SnowEngine(900, 600);
  for (let x = 0; x < 900; x += 12) snow.scoopSnow(x, 16, 100);
  const physics = new PhysicsWorld(900, 600);
  const particles = new ParticleSystem();
  const ball = physics.spawnBall(160, snow.getSurfaceY(160) - 18, 18);
  physics.startDrag(ball, 160, ball.body.position.y);
  for (let x = 165; x <= 410; x += 5) {
    physics.moveDrag(x, snow.getSurfaceY(x) - 18, snow, particles);
  }
  assert.equal(ball.radius, 18);
  assert.equal(snow.getHeightAt(225), 8);
});

test('A partially cleared zone gets a reverse pass during the same mission', () => {
  const snow = new SnowEngine(800, 600);
  for (let x = 0; x < 800; x += 4) snow.scoopSnow(x, 4, 100);
  for (let x = 86; x < 295; x += 4) snow.addSnowAt(x, 4, 12.5);
  const plows = new PlowSystem();
  const particles = new ParticleSystem();
  plows.syncCount(1, 800);
  const passes = new Set();
  for (let frame = 0; frame < 300; frame++) {
    plows.update(0.05, 800, 600, snow, particles, () => {});
    const vehicle = plows.getPlows()[0];
    if (vehicle?.mode === 'clear') passes.add(vehicle.passes + ':' + vehicle.dir);
  }
  assert.ok(passes.has('0:1') && passes.has('1:-1'));
});

test('Branch snow accretes with weather, shakes once per cooldown and lands as usable ground snow', async () => {
  const { TreeSnow } = await import('../src/engine/TreeSnow.ts');
  const snow = new SnowEngine(1000, 700);
  const particles = new ParticleSystem();
  const trees = new TreeSnow();
  trees.layout(1000, 700);
  const tree = trees.trees[13];
  assert.equal(trees.hit(tree.x, tree.y - tree.scale * 20), tree);
  const initial = tree.snow;
  trees.update(10, 0, snow);
  assert.equal(tree.snow, initial);
  trees.update(10, 100, snow);
  assert.ok(tree.snow > initial + 20);
  const depth = snow.getHeightAt(tree.x);
  trees.shake(tree, 1, particles);
  const remaining = tree.snow;
  assert.ok(remaining < initial);
  trees.shake(tree, 1, particles);
  assert.equal(tree.snow, remaining);
  assert.equal(snow.getHeightAt(tree.x), depth);
  trees.update(1, 0, snow);
  assert.ok(snow.getHeightAt(tree.x) > depth);
  assert.ok(snow.scoopSnow(tree.x, 17, 2) > 0);
});

test('Grounded snowmen have clearance and stop both thrown and dragged snowballs', async () => {
  const { placeSnowman, snowmanCircles } = await import('../src/engine/snowmanGeometry.ts');
  const snow = new SnowEngine(800, 600);
  const physics = new PhysicsWorld(800, 600);
  const particles = new ParticleSystem();
  const main = createSnowmanFromBalls(29, 20, 400, 800);
  assert.equal(main.customization.outfit, 'none');
  assert.equal(main.customization.accessory, 'none');
  const next = createSnowmanFromBalls(28, 19, 410, 800);
  const placed = placeSnowman({ ...next, bottomOffset: 80 }, [main], 800);
  assert.ok(placed && Math.abs(placed.xRatio - main.xRatio) * 800 >= 59.99 && placed.bottomOffset === 0);
  const ground = snow.getSurfaceY(400);
  const circles = snowmanCircles({ ...main, bottomOffset: 80 }, 400, ground);
  assert.ok(circles[0].y + circles[0].radius >= ground);
  physics.syncSnowmen([{ id: main.id, circles }]);
  const ball = physics.spawnBall(332, circles[0].y, 18, 12);
  for (let tick = 0; tick < 18; tick++) physics.update(1/60, snow, particles);
  assert.ok(ball.body.position.x < 375);
  physics.startDrag(ball, ball.body.position.x, ball.body.position.y);
  physics.moveDrag(485, circles[0].y, snow, particles);
  assert.ok(ball.body.position.x < 375);
});

test('Even severe drifts use one truck at a time and the next truck follows the exit', () => {
  const width = 1100;
  const snow = new SnowEngine(width, 700);
  const particles = new ParticleSystem();
  const plows = new PlowSystem();
  plows.syncCount(3, width);
  for (let x = 86; x < 1014; x += 7) {
    if (x < 270 || x > 830) snow.addSnowAt(x, 15, 45);
  }
  let first = false;
  let exited = false;
  let second = false;
  for (let i = 0; i < 500 && !second; i++) {
    plows.update(.05, width, 700, snow, particles, () => {});
    const active = plows.getPlows();
    assert.ok(active.length < 2);
    if (active[0]?.id === 0) first = true;
    if (first && active.length === 0) exited = true;
    if (active[0]?.id === 1) second = true;
  }
  assert.ok(first && exited && second);
});

test('Plow reverses when a new obstacle blocks its work and leaves when both return routes close', () => {
  for (const boxedIn of [false, true]) {
    const width = 1100;
    const snow = new SnowEngine(width, 700);
    const particles = new ParticleSystem();
    const plows = new PlowSystem();
    plows.syncCount(1, width);
    for (let x = 175; x < 250; x += 7) snow.addSnowAt(x, 16, 55);
    const tick = (canClear) => plows.update(.05, width, 700, snow, particles, () => {}, canClear);
    for (let i = 0; i < 120 && plows.getPlows()[0]?.mode !== 'clear'; i++) tick();
    const truck = plows.getPlows()[0];
    assert.equal(truck?.mode, 'clear');
    const x = truck.x;
    const obstacles = boxedIn ? [x + 29, x - 29] : [x + 29];
    const canClear = (at) => obstacles.every((center) => Math.abs(at - center) > 12);
    for (let i = 0; i < 12; i++) tick(canClear);
    assert.equal(truck.x, x);
    let recovered = false;
    let backedUp = false;
    for (let i = 0; i < 160 && plows.getPlows().length; i++) {
      tick(canClear);
      recovered ||= truck.laneOffset > 0;
      backedUp ||= truck.x < x;
    }
    assert.equal(plows.getPlows().length, 0);
    assert.equal(recovered, boxedIn);
    assert.ok(backedUp && truck.x < 0);
  }
});

test('Gifts fall, bounce, stay on the snow, open once and award unique inventory', async () => {
  const { GiftSystem, MAX_GIFTS } = await import('../src/engine/GiftSystem.ts');
  const { GIFT_REWARDS, sanitizeGiftRewards } = await import('../shared/giftRewards.ts');
  const gift = new GiftSystem();
  const snow = new SnowEngine(1000, 700);
  const particles = new ParticleSystem();
  for (let i = 0; i < MAX_GIFTS; i++) assert.ok(gift.drop(310 + i * 110, 200, 22));
  assert.equal(gift.drop(200, 100, 0), false);
  const first = gift.boxes[0];
  assert.equal(gift.open(first.id, [], particles), null);
  gift.update(.05, 1000, 700, snow, particles);
  assert.ok(first.vy > 18 && first.y > 200 && first.angle !== 0);
  for (let i = 0; i < 80 && first.phase === 'fall'; i++) gift.update(.05, 1000, 700, snow, particles);
  assert.equal(first.phase, 'bounce');
  assert.ok(first.vy < 0);
  for (let i = 0; i < 20; i++) gift.update(.05, 1000, 700, snow, particles);
  assert.equal(first.phase, 'landed');
  assert.equal(gift.hit(first.x, first.y), first);
  snow.addSnowAt(first.x, 20, 6);
  gift.update(.05, 1000, 700, snow, particles);
  assert.equal(first.y + first.size * .75, snow.getSurfaceY(first.x, 700));
  const unlocked = Object.keys(GIFT_REWARDS).filter((id) => id !== 'lantern');
  assert.equal(gift.open(first.id, unlocked, particles).reward, 'lantern');
  assert.equal(first.phase, 'opening');
  assert.equal(gift.open(first.id, [], particles), null);
  for (let i = 0; i < 38; i++) gift.update(.05, 1000, 700, snow, particles);
  assert.ok(!gift.boxes.includes(first));
  assert.deepEqual(sanitizeGiftRewards(['lantern','bogus','lantern','frost-cap']), ['lantern','frost-cap']);
  assert.deepEqual(sanitizeGiftRewards(undefined), []);
});

test('Snowfall increases ground depth over time at nonuniform locations', () => {
  const width = 800;
  const snow = new SnowEngine(width, 550);
  const samples = Array.from({ length: 40 }, (_, index) => index * 20);
  const before = samples.map((x) => snow.getHeightAt(x));
  for (let i = 0; i < 550; i++) snow.update(0.05, 100, 4, false);
  const gains = samples.map((x, index) => snow.getHeightAt(x) - before[index]);
  assert.ok(gains.reduce((total, gain) => total + gain, 0) > 5);
  assert.ok(Math.max(...gains) - Math.min(...gains) > 0.5);
});

test('Forest groups stay spread across three layers and preserve their branch state during resize', async () => {
  const { TreeSnow } = await import('../src/engine/TreeSnow.ts');
  const trees = new TreeSnow();
  trees.layout(1853, 1080);
  assert.equal(trees.trees.length, 91);
  assert.equal(new Set(trees.trees.map((tree) => tree.layer)).size, 3);
  assert.ok(trees.trees.every(({ x, y, scale }) => x > 0 && x < 1853 && y > 1080 * 0.65 && scale > 0));
  const before = trees.trees.map(({ x, snow }) => ({ ratio: x / 1853, snow }));
  trees.layout(1280, 720);
  trees.trees.forEach(({ x, snow }, index) => {
    assert.ok(Math.abs(x / 1280 - before[index].ratio) < 1e-9);
    assert.equal(snow, before[index].snow);
  });
});

test('Heavy snowfall produces deeper usable drifts than light snowfall', (context) => {
  let seed = 8963;
  context.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const measure = (density) => {
    seed = 8963;
    const snow = new SnowEngine(960, 540);
    for (let frame = 0; frame < 1300; frame++) snow.update(0.05, density, 8, false);
    return Math.max(...Array.from({ length: 120 }, (_, i) => snow.getHeightAt(i * 8)));
  };
  assert.ok(measure(100) > measure(20) + 4);
});


test('An obstacle appearing on the exit route makes the truck use the opposite edge', () => {
  const width = 950;
  const snow = new SnowEngine(width, 700);
  const particles = new ParticleSystem();
  const plows = new PlowSystem();
  plows.syncCount(1, width);
  for (let x = 99; x < 255; x += 7) snow.addSnowAt(x, 14, 49);
  const tick = (canClear) => plows.update(.05, width, 700, snow, particles, () => {}, canClear);
  let truck;
  for (let i = 0; i < 400; i++) {
    tick();
    truck = plows.getPlows()[0];
    if (truck?.mode === 'exit') break;
  }
  assert.equal(truck?.mode, 'exit');
  assert.equal(truck.returnSide, 1);
  const obstacle = truck.x - 29;
  const canClear = (x) => Math.abs(x - obstacle) > 14;
  for (let i = 0; i < 340 && plows.getPlows().includes(truck); i++) tick(canClear);
  assert.equal(plows.getPlows().includes(truck), false);
  assert.equal(truck.returnSide, -1);
  assert.equal(truck.bypass, false);
  assert.ok(truck.x > width);
});

test('Weather blends instead of jumping and heavy snow accumulates faster in both rendering modes', async () => {
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.ts');
  const weather = new WeatherSystem();
  const initial = weather.update(0, 'light').accumulation;
  const next = weather.update(.1, 'heavy').accumulation;
  assert.ok(next > initial && next < 1.2);
  const total = (mode, lowPower) => {
    const snow = new SnowEngine(720, 600);
    const model = new WeatherSystem();
    const before = snow.getSnowMass();
    for (let i = 0; i < 600; i++) snow.update(.05, 72, 16, lowPower, model.update(.05, mode));
    return snow.getSnowMass() - before;
  };
  assert.ok(total('heavy', false) > total('light', false) * 2);
  assert.ok(Math.abs(total('windy', false) - total('windy', true)) < 1e-7);
  const auto = new WeatherSystem();
  const before = auto.update(0, 'auto').accumulation;
  const after = auto.update(66, 'auto').accumulation;
  assert.notEqual(after, before);
});

test('Ground redistribution conserves mass through smoothing, bounded scoops and resize', () => {
  const snow = new SnowEngine(1100, 700);
  snow.addSnowAt(130, 24, 37);
  const before = snow.getSnowMass();
  assert.equal(snow.scoopSnow(130, 20, 2, 8, undefined, 6, 9), 0);
  assert.equal(snow.getSnowMass(), before);
  const cargo = snow.scoopSnow(130, 22, 12, 8, undefined, 14);
  assert.equal(cargo, 14);
  const deposited = snow.depositSnow(340, 22, cargo);
  snow.resize(400, 700);
  for (let i = 0; i < 120; i++) snow.update(.03, 0, 0, false);
  assert.ok(Math.abs(snow.getSnowMass() + cargo - deposited - before) < 1e-7);
});

test('Roof slides conserve transferred snow and return overflow at saturation', async () => {
  const { RoofSnow } = await import('../src/engine/RoofSnow.ts');
  const snow = new SnowEngine(800, 620);
  const roof = new RoofSnow();
  roof.layout([{ x: 350, y: 490, width: 35, height: 30 }]);
  const surface = roof.hit(350, 470);
  roof.update(12, 1, snow);
  const mass = surface.mass;
  const before = snow.getSnowMass();
  assert.ok(roof.release(surface));
  const overflow = roof.update(1, 0, snow);
  assert.ok(Math.abs(snow.getSnowMass() - before + surface.mass + overflow - mass) < 1e-7);
  assert.equal(roof.slides.length, 0);
});

test('Rolling ball consumes exactly the increase of its snow mass', () => {
  const snow = new SnowEngine(800, 620);
  const physics = new PhysicsWorld(800, 620);
  const particles = new ParticleSystem();
  const ball = physics.spawnBall(220, snow.getSurfaceY(220) - 18);
  const total = snow.getSnowMass() + ball.mass;
  physics.startDrag(ball, ball.body.position.x, ball.body.position.y);
  physics.moveDrag(330, snow.getSurfaceY(330) - ball.radius, snow, particles);
  assert.ok(ball.radius > 18);
  assert.ok(Math.abs(snow.getSnowMass() + ball.mass - total) < 1e-7);
});

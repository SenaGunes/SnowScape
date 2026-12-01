import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setImmediate as flush } from 'node:timers/promises';
import test from 'node:test';
import { WeatherService } from '../dist-electron/electron/weatherService.js';

const place = { city: 'İstanbul', district: 'Kadıköy', latitude: 40.98, longitude: 29.08, country: 'TR', source: 'manual' };
const response = { current: { temperature_2m: -3.4, apparent_temperature: -8, weather_code: 73,
  is_day: 0, precipitation: .5, snowfall: .3, wind_speed_10m: 28, wind_direction_10m: 270 } };
const index = resolve('build/weather-places.tsv.gz');

test('Selecting a place emits one loading update and visibility changes do not duplicate requests', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'snowscape-weather-test-'));
  const states = [];
  const requests = [];
  const service = new WeatherService(join(folder, 'cache.json'), index, (state) => states.push(state.status), async (_url, init) => {
    requests.push(init.signal);
    return Response.json(response);
  });
  try {
    service.setVisible(true);
    assert.equal(service.select(place), true);
    service.setVisible(true);
    await flush();
    assert.deepEqual(states, ['loading', 'current']);
    service.setVisible(false);
    service.setVisible(true);
    await flush();
    assert.equal(requests.length, 1);
    assert.deepEqual(states, ['loading', 'current']);
  } finally {
    service.setVisible(false);
    await rm(folder, { recursive: true, force: true });
  }
});

test('A location is required, weather refreshes after 15 minutes, offline is cached and a re-open keeps the same district', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
  const folder = await mkdtemp(join(tmpdir(), 'snowscape-weather-test-'));
  const cache = join(folder, 'cache.json');
  const changes = [];
  const urls = [];
  const service = new WeatherService(cache, index, (state) => changes.push(state), async url => {
    urls.push(url);
    return urls.length === 3 ? new Response(null, { status: 503 }) : Response.json(response);
  });
  try {
    service.setVisible(true);
    assert.equal(urls.length, 0);
    assert.equal(service.select(place), true);
    await flush();
    assert.equal(service.snapshot().current.temperature, -3.4);
    assert.equal(service.snapshot().current.isDay, false);
    assert.equal(new URL(urls[0]).hostname, 'api.open-meteo.com');
    assert.ok(!urls[0].includes(place.city));
    t.mock.timers.tick(899_999);
    await flush();
    assert.equal(urls.length, 1);
    t.mock.timers.tick(1);
    await flush();
    assert.equal(urls.length, 2);
    t.mock.timers.tick(900_000);
    await flush();
    assert.equal(urls.length, 3);
    assert.equal(service.snapshot().status, 'stale');
    assert.equal(service.snapshot().current.temperature, -3.4);
    service.setOnline(false);
    assert.equal(service.snapshot().status, 'stale');
    assert.equal(service.snapshot().current.temperature, -3.4);
    t.mock.timers.tick(900_000);
    await flush();
    assert.equal(urls.length, 3);
    const restarted = new WeatherService(cache, index, () => {});
    assert.deepEqual(restarted.snapshot().place, place);
    assert.equal(restarted.snapshot().current.temperature, -3.4);
    assert.equal(service.select(null), true);
    assert.deepEqual(JSON.parse(await readFile(cache)), { place: null, current: null });
    assert.ok(changes.some(({ status }) => status === 'stale'));
  } finally {
    service.setVisible(false);
    await rm(folder, { recursive: true, force: true });
  }
});

test('API failure retries once before normal cadence; malformed cache, no-network search and canceled requests are safe', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
  const folder = await mkdtemp(join(tmpdir(), 'snowscape-weather-test-'));
  const cache = join(folder, 'cache.json');
  await writeFile(cache, '{"broken":');
  let attempts = 0;
  const service = new WeatherService(cache, index, () => {}, async () => {
    attempts++;
    return new Response(null, { status: 503 });
  });
  try {
    assert.equal(service.snapshot().status, 'unconfigured');
    service.setVisible(true);
    assert.equal(service.select(place), true);
    await flush();
    assert.equal(service.snapshot().status, 'unavailable');
    assert.equal(service.snapshot().current, null);
    t.mock.timers.tick(59_999);
    await flush();
    assert.equal(attempts, 1);
    t.mock.timers.tick(1);
    await flush();
    assert.equal(attempts, 2);
    t.mock.timers.tick(60_000);
    await flush();
    assert.equal(attempts, 2);
    service.setOnline(false);
    const results = await service.search('Istanbul', 'Kadikoy');
    assert.equal(attempts, 2);
    assert.ok(results.some(result => result.district === 'Kadıköy'));
    const nearest = service.fromCoordinates(40.982, 29.09);
    assert.equal(nearest.source, 'windows');
    assert.equal(nearest.city, 'İstanbul');
    assert.equal(nearest.district, 'Kadıköy');
    assert.equal(nearest.latitude, 40.98);
    service.setVisible(false);
    service.setOnline(true);
    t.mock.timers.tick(900_000);
    await flush();
    assert.equal(attempts, 2);

    let resolveResponse, signal;
    const canceled = new WeatherService(join(folder, 'canceled.json'), index, () => {}, async (_url, init) => {
      signal = init.signal;
      return new Promise(resolve => { resolveResponse = resolve; });
    });
    canceled.setVisible(true);
    assert.equal(canceled.select(place), true);
    assert.equal(canceled.select(null), true);
    assert.equal(signal.aborted, true);
    resolveResponse(Response.json(response));
    await flush();
    assert.equal(canceled.snapshot().current, null);
  } finally {
    service.setVisible(false);
    await rm(folder, { recursive: true, force: true });
  }
});

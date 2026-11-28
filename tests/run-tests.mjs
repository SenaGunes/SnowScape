import assert from 'node:assert/strict';
import test from 'node:test';
import { SnowEngine } from '../src/engine/SnowEngine.ts';
import { PhysicsWorld } from '../src/engine/PhysicsWorld.ts';
import { ParticleSystem } from '../src/engine/ParticleSystem.ts';
import { PlowSystem } from '../src/engine/PlowSystem.ts';
import { createSnowmanFromBalls, findStackTarget } from '../src/engine/stacking.ts';
import { THEMES } from '../src/themes/themes.ts';
import { DEFAULT_STATE } from '../shared/types.ts';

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

test('PlowSystem: spawns requested count and delivers cleared snow to reserve', () => {
  const snow = new SnowEngine(1000, 700);
  const particles = new ParticleSystem();
  const plows = new PlowSystem();
  plows.syncCount(2, 1000);
  assert.equal(plows.getPlows().length, 2);

  // Build up excess snow along patrol path so plows scoop and deliver
  for (let x = 80; x <= 920; x += 20) {
    snow.addSnowAt(x, 24, 30);
  }

  let collectedTotal = 0;
  for (let step = 0; step < 300; step++) {
    plows.update(0.05, 1000, 700, snow, particles, (amt) => {
      collectedTotal += amt;
    });
  }
  assert.ok(collectedTotal > 0, 'Plows should collect and deliver snow reserve');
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

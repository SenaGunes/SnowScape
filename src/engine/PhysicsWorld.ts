import { ballSnowMass, radiusFromSnow } from '../../shared/snowMass.ts';
import type { SnowCircle } from './snowmanGeometry.ts';
import { drawPackedSnow } from './packedSnow.ts';
import Matter from 'matter-js';
import type { ThemePalette } from '../themes/themes';
import type { SnowEngine } from './SnowEngine';
import type { ParticleSystem } from './ParticleSystem';

export interface SnowballEntity {
  id: string;
  body: Matter.Body;
  radius: number;
  mass: number;
  rollAngle: number;
  isDragging: boolean;
  lastX: number;
  lastY: number;
}

export interface StackPreview {
  targetType: 'ball' | 'snowman';
  targetId: string;
  snapX: number;
  snapY: number;
  targetRadius: number;
}

const MIN_BALL_RADIUS = 15;
const MAX_BALL_RADIUS = 52;

export class PhysicsWorld {
  private engine: Matter.Engine;
  private sculptures = new Map<string, Matter.Body[]>();
  private balls: SnowballEntity[] = [];
  private floorBody: Matter.Body | null = null;
  private leftWall: Matter.Body | null = null;
  private rightWall: Matter.Body | null = null;
  private width = 1280;
  private height = 720;
  private dragTarget: SnowballEntity | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private dragVelX = 0;
  private dragVelY = 0;
  private timeDebt = 0;

  constructor(width: number, height: number) {
    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.05, scale: 0.001 }
    });
    this.resize(width, height);
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);

    if (this.floorBody) Matter.World.remove(this.engine.world, this.floorBody);
    if (this.leftWall) Matter.World.remove(this.engine.world, this.leftWall);
    if (this.rightWall) Matter.World.remove(this.engine.world, this.rightWall);

    this.floorBody = Matter.Bodies.rectangle(this.width / 2, this.height + 16, this.width + 200, 60, {
      isStatic: true,
      friction: 0.85,
      restitution: 0.15
    });
    this.leftWall = Matter.Bodies.rectangle(-25, this.height / 2, 50, this.height * 2, {
      isStatic: true,
      friction: 0.3,
      restitution: 0.35
    });
    this.rightWall = Matter.Bodies.rectangle(this.width + 25, this.height / 2, 50, this.height * 2, {
      isStatic: true,
      friction: 0.3,
      restitution: 0.35
    });

    Matter.World.add(this.engine.world, [this.floorBody, this.leftWall, this.rightWall]);
  }

  public spawnBall(x: number, y: number, radius = 18, vx = 0, vy = 0): SnowballEntity {
    const r = Math.max(MIN_BALL_RADIUS, Math.min(MAX_BALL_RADIUS, radius));
    const clampedX = Math.max(r + 8, Math.min(this.width - r - 8, x));
    const clampedY = Math.max(r + 8, Math.min(this.height - r - 24, y));

    const body = Matter.Bodies.circle(clampedX, clampedY, r, {
      friction: 0.72,
      frictionAir: 0.015,
      restitution: 0.22,
      density: 0.0022
    });
    Matter.Body.setVelocity(body, { x: vx, y: vy });
    Matter.World.add(this.engine.world, body);

    const entity: SnowballEntity = {
      id: `ball-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      body,
      radius: r,
      mass: ballSnowMass(r),
      rollAngle: 0,
      isDragging: false,
      lastX: clampedX,
      lastY: clampedY
    };
    this.balls.push(entity);


    return entity;
  }

  public removeBall(id: string): void {
    const idx = this.balls.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const [removed] = this.balls.splice(idx, 1);
    if (this.dragTarget?.id === id) this.dragTarget = null;
    Matter.World.remove(this.engine.world, removed.body);
  }

  public getBalls(): readonly SnowballEntity[] {
    return this.balls;
  }

  public getDraggedBall(): SnowballEntity | null {
    return this.dragTarget;
  }

  public hitTestBall(x: number, y: number): SnowballEntity | null {
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      const dx = x - b.body.position.x;
      const dy = y - b.body.position.y;
      if (Math.hypot(dx, dy) <= b.radius + 8) {
        return b;
      }
    }
    return null;
  }

  public startDrag(ball: SnowballEntity, pointerX: number, pointerY: number): void {
    this.dragTarget = ball;
    ball.isDragging = true;
    this.dragOffsetX = ball.body.position.x - pointerX;
    this.dragOffsetY = ball.body.position.y - pointerY;
    this.dragVelX = 0;
    this.dragVelY = 0;
    Matter.Body.setStatic(ball.body, true);
  }

  public syncSnowmen(sculptures: readonly { id: string; circles: readonly SnowCircle[] }[]): void {
    if (sculptures.length === 0 && this.sculptures.size === 0) return;
    const present = new Set<string>();
    for (const { id, circles } of sculptures) {
      present.add(id);
      let bodies = this.sculptures.get(id) ?? [];
      if (bodies.length !== circles.length || bodies.some((body, i) => body.circleRadius !== circles[i].radius)) {
        Matter.Composite.remove(this.engine.world, bodies);
        bodies = circles.map(({ x, y, radius }) => Matter.Bodies.circle(x, y, radius, {
          isStatic: true, friction: 0.44, restitution: 0.16
        }));
        Matter.Composite.add(this.engine.world, bodies);
        this.sculptures.set(id, bodies);
      }
      bodies.forEach((body, i) => {
        const { x, y } = circles[i];
        if (body.position.x !== x || body.position.y !== y) Matter.Body.setPosition(body, { x, y });
      });
    }
    for (const [id, bodies] of this.sculptures) {
      if (!present.has(id)) {
        Matter.Composite.remove(this.engine.world, bodies);
        this.sculptures.delete(id);
      }
    }
  }

  public moveDrag(
    pointerX: number,
    pointerY: number,
    snowEngine: SnowEngine,
    particles: ParticleSystem
  ): void {
    if (!this.dragTarget) return;
    const ball = this.dragTarget;
    let targetX = Math.max(ball.radius + 6, Math.min(this.width - ball.radius - 6, pointerX + this.dragOffsetX));
    const surfaceY = snowEngine.getSurfaceY(targetX, this.height);
    const maxY = surfaceY - ball.radius * 0.72;
    let targetY = Math.max(ball.radius + 6, Math.min(maxY, pointerY + this.dragOffsetY));

    const origin = ball.body.position;
    const target = { x: targetX, y: targetY };
    const steps = Math.max(1, Math.ceil(Math.hypot(targetX - origin.x, targetY - origin.y) / 7));
    for (let step = 1; step <= steps; step++) {
      const x = origin.x + (target.x - origin.x) * step / steps;
      const y = origin.y + (target.y - origin.y) * step / steps;
      const overlaps = (body: Matter.Body, radius: number) =>
        Math.hypot(x - body.position.x, y - body.position.y) < ball.radius + radius - 1;
      if (this.balls.some((other) => other !== ball && overlaps(other.body, other.radius)) ||
          [...this.sculptures.values()].some((bodies) => bodies.some((body) => overlaps(body, body.circleRadius ?? 0)))) {
        targetX = origin.x + (target.x - origin.x) * (step - 1) / steps;
        targetY = origin.y + (target.y - origin.y) * (step - 1) / steps;
        break;
      }
    }

    const dx = targetX - ball.body.position.x;
    const dy = targetY - ball.body.position.y;
    this.dragVelX = dx * 0.45;
    this.dragVelY = dy * 0.45;

    Matter.Body.setPosition(ball.body, { x: targetX, y: targetY });

    // Grow snowball when rolled along the snowbank!
    const dist = Math.abs(dx);
    const nearGround = targetY >= snowEngine.getSurfaceY(targetX, this.height) - ball.radius - 8;
    if (nearGround && dist > 1.2) {
      ball.rollAngle += dx / Math.max(12, ball.radius);
      if (ball.radius < MAX_BALL_RADIUS) {
        const samples = Math.ceil(dist / Math.max(6, ball.radius * 0.55));
        let scooped = 0;
        for (let i = 1; i <= samples; i++) {
          scooped += snowEngine.scoopSnow(targetX - dx * (1 - i / samples), ball.radius * 0.78, dist * 0.042 / samples, 8, undefined, ballSnowMass(MAX_BALL_RADIUS) - ball.mass - scooped);
        }
        this.growBall(ball, scooped);
      }
      if (Math.random() < 0.32) {
        particles.emit('snow-puff', targetX, surfaceY - 3, 1, ['#FFFFFF', '#EAF4FC']);
      }
    }
  }

  public endDrag(throwBall = true): SnowballEntity | null {
    if (!this.dragTarget) return null;
    const ball = this.dragTarget;
    ball.isDragging = false;
    Matter.Body.setStatic(ball.body, false);
    Matter.Body.setVelocity(ball.body, {
      x: throwBall ? Math.max(-14, Math.min(14, this.dragVelX)) : 0,
      y: throwBall ? Math.max(-14, Math.min(14, this.dragVelY)) : 0
    });
    this.dragTarget = null;
    return ball;
  }

  private growBall(ball: SnowballEntity, mass: number): void {
    if (mass <= 0 || ball.radius >= MAX_BALL_RADIUS) return;
    ball.mass += mass;
    const nextRadius = Math.min(MAX_BALL_RADIUS, radiusFromSnow(ball.mass));
    const ratio = nextRadius / ball.radius;
    Matter.Body.scale(ball.body, ratio, ratio);
    ball.radius = nextRadius;
  }

  public update(dt: number, snowEngine: SnowEngine, particles: ParticleSystem): void {
    if (!this.balls.length) {
      this.timeDebt = 0;
      return;
    }
    const step = 1 / 60;
    this.timeDebt = Math.min(3 * step, this.timeDebt + Math.max(0, dt));
    while (this.timeDebt + 1e-8 >= step) {
      this.timeDebt = Math.max(0, this.timeDebt - step);
      this.step(step, snowEngine, particles);
    }
  }

  private step(dt: number, snowEngine: SnowEngine, particles: ParticleSystem): void {
    Matter.Engine.update(this.engine, dt * 1000);
    for (const ball of this.balls) {
      if (ball.isDragging) continue;

      const pos = ball.body.position;
      const surfaceY = snowEngine.getSurfaceY(pos.x, this.height);
      const bottomY = pos.y + ball.radius;

      // Soft snowbank support & rolling snow accumulation
      if (bottomY > surfaceY) {
        const overlap = bottomY - surfaceY;
        Matter.Body.setPosition(ball.body, { x: pos.x, y: surfaceY - ball.radius + 1 });
        const vel = ball.body.velocity;
        if (vel.y > 0) {
          Matter.Body.setVelocity(ball.body, {
            x: vel.x * 0.94,
            y: vel.y > 2.8 ? -vel.y * 0.16 : 0
          });
        }
        if (overlap > 3 && vel.y > 2.2) {
          particles.emit('snow-puff', pos.x, surfaceY - 2, 3, ['#FFFFFF']);
        }
      }

      const dx = pos.x - ball.lastX;
      if (Math.abs(dx) > 0.4 && bottomY >= surfaceY - 6) {
        ball.rollAngle += dx / Math.max(12, ball.radius);
        if (ball.radius < MAX_BALL_RADIUS) {
          const scooped = snowEngine.scoopSnow(pos.x, ball.radius * 0.8, Math.abs(dx) * 0.035, 8, undefined, ballSnowMass(MAX_BALL_RADIUS) - ball.mass);
          this.growBall(ball, scooped);
        }
      }

      ball.lastX = pos.x;
      ball.lastY = pos.y;
    }
  }

  public draw(ctx: CanvasRenderingContext2D, theme: ThemePalette, stackPreview: StackPreview | null, snow: SnowEngine,
    selectedId?: string | null): void {
    if (stackPreview) {
      ctx.save();
      ctx.strokeStyle = theme.uiAccent;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.arc(stackPreview.snapX, stackPreview.snapY, stackPreview.targetRadius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const ball of this.balls) {
      const { x, y } = ball.body.position;
      const r = ball.radius;

      ctx.save();
      const ground = snow.getSurfaceY(x, this.height);
      const altitude = Math.max(0, ground - y - r);
      ctx.globalAlpha = 0.4 * Math.exp(-altitude / 90);
      const shadow = ctx.createRadialGradient(x, ground + 3, 0, x, ground + 3, r * 1.35);
      shadow.addColorStop(0, theme.inkStroke);
      shadow.addColorStop(1, 'transparent');
      ctx.fillStyle = shadow;
      ctx.save();
      ctx.translate(x, ground + 3);
      ctx.scale(1, 0.23);
      ctx.translate(-x, -ground - 3);
      ctx.fillRect(x - r * 1.4, ground - r * 1.4, r * 2.8, r * 2.8);
      ctx.restore();
      ctx.globalAlpha = 1;
      const snap = ball.isDragging && stackPreview ? stackPreview : null;
      ctx.translate(snap ? x + (snap.snapX - x) * 0.26 : x, snap ? y + (snap.snapY - y) * 0.26 : y);

      drawPackedSnow(ctx, 0, 0, r, theme, ball.rollAngle);
      if (ball.id === selectedId) {
        ctx.strokeStyle = theme.uiAccent; ctx.lineWidth = 1.6; ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }
}

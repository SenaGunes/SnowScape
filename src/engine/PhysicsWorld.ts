import Matter from 'matter-js';
import type { ThemePalette } from '../themes/themes';
import type { SnowEngine } from './SnowEngine';
import type { ParticleSystem } from './ParticleSystem';

export interface SnowballEntity {
  id: string;
  body: Matter.Body;
  radius: number;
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
      rollAngle: 0,
      isDragging: false,
      lastX: clampedX,
      lastY: clampedY
    };
    this.balls.push(entity);

    // Keep maximum active loose snowballs tidy to protect RAM/CPU
    if (this.balls.length > 14) {
      const oldest = this.balls.find((b) => !b.isDragging);
      if (oldest) this.removeBall(oldest.id);
    }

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

  public moveDrag(
    pointerX: number,
    pointerY: number,
    snowEngine: SnowEngine,
    particles: ParticleSystem
  ): void {
    if (!this.dragTarget) return;
    const ball = this.dragTarget;
    const targetX = Math.max(ball.radius + 6, Math.min(this.width - ball.radius - 6, pointerX + this.dragOffsetX));
    const surfaceY = snowEngine.getSurfaceY(targetX, this.height);
    const maxY = surfaceY - ball.radius * 0.72;
    const targetY = Math.max(ball.radius + 6, Math.min(maxY, pointerY + this.dragOffsetY));

    const dx = targetX - ball.body.position.x;
    const dy = targetY - ball.body.position.y;
    this.dragVelX = dx * 0.45;
    this.dragVelY = dy * 0.45;

    Matter.Body.setPosition(ball.body, { x: targetX, y: targetY });

    // Grow snowball when rolled along the snowbank!
    const dist = Math.hypot(dx, dy);
    const nearGround = targetY >= surfaceY - ball.radius - 16;
    if (nearGround && dist > 1.2) {
      ball.rollAngle += dx / Math.max(12, ball.radius);
      if (ball.radius < MAX_BALL_RADIUS) {
        const scooped = snowEngine.scoopSnow(targetX, ball.radius * 0.9, dist * 0.045);
        const growth = Math.min(0.45, dist * 0.022 + scooped * 0.04);
        this.growBall(ball, growth);
      }
      if (Math.random() < 0.32) {
        particles.emit('snow-puff', targetX, surfaceY - 3, 1, ['#FFFFFF', '#EAF4FC']);
      }
    }
  }

  public endDrag(): SnowballEntity | null {
    if (!this.dragTarget) return null;
    const ball = this.dragTarget;
    ball.isDragging = false;
    Matter.Body.setStatic(ball.body, false);
    Matter.Body.setVelocity(ball.body, {
      x: Math.max(-14, Math.min(14, this.dragVelX)),
      y: Math.max(-14, Math.min(14, this.dragVelY))
    });
    this.dragTarget = null;
    return ball;
  }

  private growBall(ball: SnowballEntity, deltaRadius: number): void {
    if (deltaRadius <= 0 || ball.radius >= MAX_BALL_RADIUS) return;
    const nextRadius = Math.min(MAX_BALL_RADIUS, ball.radius + deltaRadius);
    const ratio = nextRadius / ball.radius;
    Matter.Body.scale(ball.body, ratio, ratio);
    ball.radius = nextRadius;
  }

  public update(dt: number, snowEngine: SnowEngine, particles: ParticleSystem): void {
    const clampedDtMs = Math.min(33, Math.max(8, dt * 1000));
    Matter.Engine.update(this.engine, clampedDtMs);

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
          const scooped = snowEngine.scoopSnow(pos.x, ball.radius * 0.8, Math.abs(dx) * 0.035);
          this.growBall(ball, Math.abs(dx) * 0.018 + scooped * 0.03);
        }
      }

      ball.lastX = pos.x;
      ball.lastY = pos.y;
    }
  }

  public draw(ctx: CanvasRenderingContext2D, theme: ThemePalette, stackPreview: StackPreview | null): void {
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
      ctx.translate(x, y);

      // Soft shadow highlight
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.12, 0, 0, r);
      grad.addColorStop(0, theme.snowHighlight);
      grad.addColorStop(0.68, theme.snowFill);
      grad.addColorStop(1, theme.snowShadow);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle hand-drawn outline
      ctx.strokeStyle = theme.inkStroke;
      ctx.globalAlpha = ball.isDragging ? 0.52 : 0.28;
      ctx.lineWidth = ball.isDragging ? 2 : 1.3;
      ctx.stroke();

      // Subtle snow texture speckles rotating with rollAngle
      ctx.rotate(ball.rollAngle);
      ctx.fillStyle = theme.snowShadow;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(r * 0.32, -r * 0.18, Math.max(1.4, r * 0.07), 0, Math.PI * 2);
      ctx.arc(-r * 0.28, r * 0.26, Math.max(1.2, r * 0.06), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}

import type { SnowEngine } from './SnowEngine.ts';

export interface SnowRoof {
  x: number;
  y: number;
  width: number;
  height: number;
  mass: number;
}

export class RoofSnow {
  public roofs: SnowRoof[] = [];
  public readonly slides: { x: number; y: number; mass: number; progress: number }[] = [];

  public layout(roofs: Omit<SnowRoof, 'mass'>[]): void {
    this.roofs = roofs.map((roof, i) => ({ ...roof, mass: this.roofs[i]?.mass ?? 18 }));
  }

  public hit(x: number, y: number): SnowRoof | undefined {
    return this.roofs.find((roof) =>
      Math.abs(x - roof.x) <= roof.width && y <= roof.y + 4 &&
      y >= roof.y - roof.height * (1 - Math.abs(x - roof.x) / roof.width) - 6);
  }

  public release(roof: SnowRoof): boolean {
    if (roof.mass < 5) return false;
    const mass = roof.mass * .8;
    roof.mass -= mass;
    this.slides.push({ x: roof.x + roof.width * .62, y: roof.y - roof.height * .25, mass, progress: 0 });
    return true;
  }

  public update(dt: number, precipitation: number, snow: SnowEngine): number {
    let overflow = 0;
    for (const roof of this.roofs) roof.mass = Math.min(140, roof.mass + dt * precipitation * 2.6);
    for (let i = this.slides.length - 1; i >= 0; i--) {
      const slide = this.slides[i];
      slide.progress += dt / .8;
      if (slide.progress < 1) continue;
      overflow += Math.max(0, slide.mass - snow.depositSnow(slide.x, 20, slide.mass));
      this.slides.splice(i, 1);
    }
    return overflow;
  }
}

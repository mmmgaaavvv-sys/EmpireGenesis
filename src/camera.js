export class Camera {
  constructor() { this.x = 0; this.y = 0; this.zoom = 1; this.tilt = .73; }
  snap(point) { this.x = point.x; this.y = point.y; }
  follow(point, dt) {
    const blend = 1 - Math.exp(-dt * 9);
    this.x += (point.x - this.x) * blend;
    this.y += (point.y - this.y) * blend;
  }
  project(x, y, w, h) {
    return [(x - this.x) * this.zoom + w / 2, (y - this.y) * this.zoom * this.tilt + h * .47];
  }
}

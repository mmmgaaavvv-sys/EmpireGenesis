import { clamp } from './math.js';
export class Input {
  constructor(stick, thumb, actions) {
    this.stick = stick;
    this.thumb = thumb;
    this.pointer = null;
    this.keys = new Set();
    this.x = 0;
    this.y = 0;
    stick.addEventListener('pointerdown', event => {
      if (this.pointer !== null) return;
      event.preventDefault();
      this.pointer = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      this.move(event);
    });
    stick.addEventListener('pointermove', event => {
      if (this.pointer === event.pointerId) this.move(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(type, event => {
        if (this.pointer === event.pointerId) this.release();
      });
    }
    window.addEventListener('keydown', event => {
      if (event.target instanceof HTMLButtonElement && ['Space','Enter'].includes(event.code)) return;
      if (!arrows.has(event.code) && !(event.code in actions)) return;
      event.preventDefault();
      if (arrows.has(event.code)) this.keys.add(event.code);
      else if (!event.repeat) actions[event.code]();
    });
    window.addEventListener('keyup', event => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.reset());
  }
  move(event) {
    const rect = this.stick.getBoundingClientRect();
    const radius = rect.width * .33;
    const x = (event.clientX - rect.left - rect.width / 2) / radius;
    const y = (event.clientY - rect.top - rect.height / 2) / radius;
    const length = Math.max(1, Math.hypot(x, y));
    this.x = x / length;
    this.y = y / length;
    this.thumb.style.translate = (this.x * radius) + 'px ' + (this.y * radius) + 'px';
  }
  release() {
    this.pointer = null;
    this.x = this.y = 0;
    this.thumb.style.translate = '';
  }
  reset() { this.keys.clear(); this.release(); }
  vector() {
    const axis = (...keys) => Number(keys.some(key => this.keys.has(key)));
    const x = clamp(this.x + axis('ArrowRight','KeyD') - axis('ArrowLeft','KeyA'), -1, 1);
    const y = clamp(this.y + axis('ArrowDown','KeyS') - axis('ArrowUp','KeyW'), -1, 1);
    const max = Math.max(1, Math.hypot(x, y));
    return {x: x / max, y: y / max};
  }
}
const arrows = new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS']);

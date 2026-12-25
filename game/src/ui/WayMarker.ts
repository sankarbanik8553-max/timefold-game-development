import * as THREE from 'three';

/** The gold gem over the next place to go, or an arrow at the edge of the screen while it is out of sight. */
export class WayMarker {
  private el = document.createElement('div');
  private far = document.createElement('b');
  private v = new THREE.Vector3();
  private text = '';

  constructor(parent: HTMLElement) {
    this.el.className = 'way hidden';
    this.el.innerHTML = '<i></i>';
    this.el.appendChild(this.far);
    parent.appendChild(this.el);
  }

  hide(): void { this.el.classList.add('hidden'); }

  show(at: THREE.Vector3, camera: THREE.PerspectiveCamera, metres: number, touch: boolean): void {
    const p = this.v.copy(at).applyMatrix4(camera.matrixWorldInverse), front = p.z < -0.5;
    p.copy(at).project(camera);
    const w = window.innerWidth, h = window.innerHeight;
    let x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h;
    const inside = front && x > 60 && x < w - 60 && y > 64 && y < h - 70;
    let turn = 0;
    if (!inside) {
      let dx = x - w / 2, dy = y - h / 2;
      if (!front) { dx = -dx; dy = Math.abs(dy); }
      turn = Math.atan2(dy, dx);
      x = w / 2 + Math.cos(turn) * (w / 2 - 70);
      y = h / 2 + Math.sin(turn) * (h / 2 - 84);
      // at the sides it stays above the stick and the thumb buttons
      if (touch && Math.abs(Math.cos(turn)) > 0.4) y = Math.min(y, h * 0.4);
    }
    this.el.classList.toggle('hidden', metres < 2.2);
    this.el.classList.toggle('off', !inside);
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    this.el.style.setProperty('--turn', `${turn.toFixed(2)}rad`);
    const t = `${Math.round(metres)} m`;
    if (t !== this.text) this.far.textContent = this.text = t;
  }
}

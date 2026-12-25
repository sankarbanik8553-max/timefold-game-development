import * as THREE from 'three';

/**
 * Cinematic 2.5D follow camera: looks along -z at the player, leads in the
 * facing direction, eases vertically only when the player settles (prevents
 * jump jitter), and pulls back on narrow/portrait screens.
 */
export class SideViewCamera {
  readonly camera: THREE.PerspectiveCamera;
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private lead = 0;
  /** Follows a little when he changes path, so he keeps his size. */
  private side = 0;
  private groundY = 0;
  private shake = 0;
  /** Near enough that he is what one looks at, far enough to see the next jump. */
  distance = 10.2;
  height = 2.25;
  sensitivity = 1;
  bounds = { minX: -Infinity, maxX: Infinity };

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 600);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    // keep roughly constant horizontal view on portrait / narrow devices
    this.camera.fov = aspect < 1 ? 58 : aspect < 1.5 ? 48 : 42;
    this.camera.updateProjectionMatrix();
  }

  snap(target: THREE.Vector3): void {
    this.groundY = target.y;
    this.side = target.z * 0.45;
    this.look.set(target.x, target.y + 0.8, this.side);
    this.pos.set(target.x, target.y + this.height, this.distance + this.side);
    this.apply(0);
  }

  addShake(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  update(dt: number, target: THREE.Vector3, facing: number, vx: number, grounded: boolean): void {
    const k = (rate: number) => 1 - Math.exp(-rate * dt * this.sensitivity);
    const leadTarget = facing * 1.8 + vx * 0.12;
    this.lead += (leadTarget - this.lead) * k(2.2);
    // follow vertical position strongly when grounded or falling far, gently mid-jump
    if (grounded || target.y < this.groundY - 1.5 || target.y > this.groundY + 3) this.groundY += (target.y - this.groundY) * k(grounded ? 6 : 3);
    let x = target.x + this.lead;
    x = Math.min(this.bounds.maxX, Math.max(this.bounds.minX, x));
    this.look.x += (x - this.look.x) * k(5);
    this.look.y += (this.groundY + 0.9 - this.look.y) * k(4);
    this.side += (target.z * 0.45 - this.side) * k(5);
    this.look.z = this.side;
    this.pos.set(this.look.x - this.lead * 0.15, this.look.y + this.height - 0.6, this.distance + this.side);
    this.apply(dt);
  }

  private apply(dt: number): void {
    this.camera.position.copy(this.pos);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 1.8);
    }
    this.camera.lookAt(this.look);
  }
}

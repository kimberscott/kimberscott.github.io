// The ball on the arrow. It must be picked up at the start, and rolls back
// there when let go. Positions are in pixels from the start of the arrow.

const PUSH_MS = 380;
// After a push, the gap between ball and finger closes by this share of any
// finger movement.
const CATCH_UP = 0.5;

export class Ball {
  // onMove(x) is called for every position the ball passes through.
  constructor({ element, track, onPickUp, onMove, onLetGo }) {
    Object.assign(this, { element, track, onPickUp, onMove, onLetGo });
    this.x = 0;
    this.held = false;
    this.pointer = null;
    this.frame = null; // The next step of a push, while one is under way.
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');

    element.addEventListener('pointerdown', (event) => {
      if (this.held || event.button !== 0) return;
      this.pointer = event.pointerId;
      element.setPointerCapture(event.pointerId);
      this.finger = event.clientX;
      this.pickUp();
    });
    element.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.pointer) this.#follow(event.clientX);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(type, (event) => {
        if (event.pointerId === this.pointer) this.letGo();
      });
    }
  }

  pickUp() {
    this.held = true;
    this.lead = 0; // How far a push has put the ball ahead of the finger.
    this.base = 0; // Where the ball would be without the lead.
    this.element.classList.replace('home', 'held');
    navigator.vibrate?.(20);
    this.onPickUp();
  }

  letGo() {
    if (!this.held) return;
    this.held = false;
    this.pointer = null;
    this.#stopPush();
    this.element.classList.replace('held', 'home');
    this.#draw(0);
    this.onLetGo();
  }

  // Sends the ball on to x by itself, ahead of the finger.
  push(x) {
    this.#stopPush();
    const from = this.x;
    const began = performance.now();
    const length = this.calm.matches ? 0 : PUSH_MS;
    const step = (now) => {
      const share = length ? Math.min(1, Math.max(0, now - began) / length) : 1;
      const pushed = from + (x - from) * (0.5 - 0.5 * Math.cos(Math.PI * share));
      this.lead = Math.max(0, pushed - this.base);
      // Set before moving, which can start the next push.
      this.frame = share < 1 ? requestAnimationFrame(step) : null;
      this.#move();
    };
    this.frame = requestAnimationFrame(step);
  }

  // For the keyboard.
  moveTo(x) {
    this.#stopPush();
    this.lead = 0;
    this.base = x;
    this.#move();
  }

  #stopPush() {
    cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  #follow(clientX) {
    const change = clientX - this.finger;
    this.finger = clientX;
    this.base += change;
    if (this.frame !== null) return; // The push moves the ball.
    this.lead = Math.max(0, this.lead - Math.abs(change) * CATCH_UP);
    this.#move();
  }

  #move() {
    const x = Math.max(0, Math.min(this.track.clientWidth, this.base + this.lead));
    this.#draw(x);
    this.onMove(x);
  }

  #draw(x) {
    this.x = x;
    this.element.style.translate = `${x}px`;
  }
}

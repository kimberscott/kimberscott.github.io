/** Counts time while it is running. */
export class Stopwatch {
  #elapsed = 0;
  // When it last started running, or null while it is stopped.
  #startedAt = null;

  set running(running) {
    if (running === (this.#startedAt !== null)) return;
    this.#elapsed = this.elapsed;
    this.#startedAt = running ? performance.now() : null;
  }

  get elapsed() {
    return this.#elapsed + (this.#startedAt === null ? 0 : performance.now() - this.#startedAt);
  }

  reset() {
    this.#elapsed = 0;
    this.#startedAt = null;
  }

  /** For example, "0:07", "12:34" or "1:02:03". */
  toString() {
    const seconds = Math.floor(this.elapsed / 1000);
    const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  }
}

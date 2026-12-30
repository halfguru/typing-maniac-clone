/**
 * Lightweight typed signal/event primitives mirroring the original `Evento` usage
 * (`Suscribir` / `Desuscribir` / `Notificar`).
 */

export type Listener<T> = (payload: T) => void;

export class Signal<T = void> {
  private readonly listeners = new Set<Listener<T>>();

  subscribe(listener: Listener<T>): () => void {
    this.listeners.add(listener);
    return () => this.unsubscribe(listener);
  }

  unsubscribe(listener: Listener<T>): void {
    this.listeners.delete(listener);
  }

  has(listener: Listener<T>): boolean {
    return this.listeners.has(listener);
  }

  emit(payload: T): void {
    // Iterate over a snapshot: listeners may unsubscribe while being notified.
    for (const listener of [...this.listeners]) {
      listener(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }

  get size(): number {
    return this.listeners.size;
  }
}

export function signal<T = void>(): Signal<T> {
  return new Signal<T>();
}

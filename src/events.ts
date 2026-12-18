import type { Cleanup, Scope } from "./scope.ts";

type Listener<T> = (value: T) => void;

/** Each key has one payload type; events do not retain the last payload. */
export class EventBus<Events extends object> {
  #channels: { [K in keyof Events]?: Set<Listener<Events[K]>> } = Object.create(null);

  on<K extends keyof Events>(scope: Scope, key: K, listener: Listener<Events[K]>): Cleanup {
    const channel = this.#channels[key] ??= new Set<Listener<Events[K]>>();
    // Two owners may subscribe the same function independently.
    const entry: Listener<Events[K]> = value => listener(value);
    channel.add(entry);
    return scope.defer(() => {
      channel.delete(entry);
      if (!channel.size) delete this.#channels[key];
    });
  }

  emit<K extends keyof Events>(key: K, value: Events[K]): void {
    const channel = this.#channels[key];
    if (!channel) return;
    for (const listener of [...channel]) {
      if (channel.has(listener)) listener(value);
    }
  }
}

/** State, unlike an event, is available to a view opened later. */
export class Signal<T> {
  #value: T;
  #events = new EventBus<{ change: T }>();

  constructor(initial: T) {
    this.#value = initial;
  }

  get value(): T {
    return this.#value;
  }

  set value(next: T) {
    if (Object.is(next, this.#value)) return;
    this.#value = next;
    this.#events.emit("change", next);
  }

  subscribe(scope: Scope, listener: Listener<T>): Cleanup {
    const off = this.#events.on(scope, "change", listener);
    try {
      if (!scope.closed) listener(this.#value);
    } catch (error) {
      off();
      throw error;
    }
    return off;
  }
}

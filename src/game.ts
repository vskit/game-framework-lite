import { Scheduler } from "./scheduler.ts";
import { Scope } from "./scope.ts";

export interface Context<Services> {
  readonly services: Services;
  readonly scope: Scope;
  readonly clock: Scheduler;
}

export type Update = (seconds: number) => void;
export type Controller<S> = (context: Context<S>) => Update | void;
export type Module<S> = (context: Context<S>) =>
  readonly Controller<S>[] | void | Promise<readonly Controller<S>[] | void>;

export interface World<S> {
  readonly modules: readonly Module<S>[];
  enter?(context: Context<S>): void | Promise<void>;
}

interface Session {
  scope: Scope;
  clock: Scheduler;
  updates: Update[];
  running: boolean;
}

/** Owns one world at a time. The host supplies services and drives time. */
export class Game<S> {
  #root = new Scope();
  #current?: Session;
  readonly services: S;

  constructor(services: S) {
    this.services = services;
  }

  use(install: (services: S, scope: Scope) => void): this {
    if (this.#root.closed || this.#current) throw new Error("Install plugins before starting");
    const scope = this.#root.child();
    try {
      install(this.services, scope);
    } catch (error) {
      scope.dispose();
      throw error;
    }
    return this;
  }

  /** Resolves false on supersession, rejects on load failure, true once entered. */
  async replace(world: World<S>): Promise<boolean> {
    if (this.#root.closed) throw new Error("Game disposed");
    const previous = this.#current;
    const session: Session = {
      scope: this.#root.child(), clock: new Scheduler(), updates: [], running: false,
    };
    this.#current = session;
    const { scope, clock } = session;
    try {
      previous?.scope.dispose();
      const cancelled = new Promise<false>(resolve => scope.defer(() => resolve(false)));
      for (const load of world.modules) {
        if (scope.closed) return false;
        const moduleScope = scope.child();
        const context = { services: this.services, clock, scope: moduleScope };
        const controllers = await Promise.race([load(context), cancelled]);
        if (scope.closed || controllers === false) return false;
        for (const mount of controllers ?? []) {
          if (moduleScope.closed) break;
          const owner = moduleScope.child();
          const update = mount({ ...context, scope: owner });
          if (update) session.updates.push(dt => { if (!owner.closed) update(dt); });
        }
      }
      if (scope.closed) return false;
      if (world.enter) {
        await Promise.race([world.enter({ services: this.services, clock, scope }), cancelled]);
      }
      session.running = !scope.closed;
      return session.running;
    } catch (error) {
      if (scope.closed) return false;
      this.#current = undefined;
      try {
        scope.dispose();
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], "World setup and cleanup failed");
      }
      throw error;
    }
  }

  step(seconds: number): void {
    const active = this.#current;
    if (!active?.running || active.scope.closed) return;
    if (!Number.isFinite(seconds) || seconds <= 0) throw new RangeError("Invalid step");
    active.clock.step();
    for (const update of active.updates) update(seconds);
  }

  dispose(): void {
    this.#current = undefined;
    this.#root.dispose();
  }
}

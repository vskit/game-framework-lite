export type Transitions<State extends string, Action extends string> = {
  readonly [S in State]: Readonly<Partial<Record<Action, State>>>;
};

/** Missing transitions are rejected without changing the current state. */
export class StateMachine<State extends string, Action extends string> {
  #state: State;
  #transitions: Transitions<State, Action>;

  constructor(initial: State, transitions: Transitions<State, Action>) {
    this.#state = initial;
    this.#transitions = transitions;
  }

  get state(): State { return this.#state; }

  send(action: Action): boolean {
    const row = this.#transitions[this.#state];
    const next = row[action];
    if (!Object.hasOwn(row, action) || next === undefined) return false;
    this.#state = next;
    return true;
  }
}

export interface ActionButton<S> {
  label: string | ((state: S) => string);
  visible?: (state: S) => boolean;
  enabled?: (state: S) => boolean;
  className?: string;
  run(): void;
}

/** Mount once, update in place so keyboard focus survives state changes. */
export function controls<S>(parent: HTMLElement, actions: readonly ActionButton<S>[]) {
  const bindings = actions.map(action => {
    const node = parent.ownerDocument.createElement("button");
    node.type = "button";
    node.className = action.className ?? "";
    node.onclick = () => action.run();
    node.hidden = true;
    parent.append(node);
    return { node, action };
  });
  return {
    update(state: S) {
      for (const { node, action } of bindings) {
        const text = typeof action.label === "string" ? action.label : action.label(state);
        if (node.textContent !== text) node.textContent = text;
        node.hidden = action.visible ? !action.visible(state) : false;
        node.disabled = action.enabled ? !action.enabled(state) : false;
      }
    },
    dispose() {
      for (const { node } of bindings) {
        node.onclick = null;
        node.remove();
      }
    },
  };
}

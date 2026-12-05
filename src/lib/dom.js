/** Safe DOM helpers — never inject unsanitized HTML from user content. */

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  const { className, attrs, dataset, events, ...rest } = props;

  if (className) node.className = className;

  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === false || value == null) continue;
      if (value === true) node.setAttribute(key, "");
      else node.setAttribute(key, String(value));
    }
  }

  if (dataset) {
    for (const [key, value] of Object.entries(dataset)) {
      node.dataset[key] = String(value);
    }
  }

  if (events) {
    for (const [name, handler] of Object.entries(events)) {
      if (typeof handler === "function") node.addEventListener(name, handler);
    }
  }

  for (const [key, value] of Object.entries(rest)) {
    if (key === "text") {
      node.textContent = value ?? "";
    } else if (key.startsWith("aria") || key === "role" || key === "tabIndex") {
      node[key] = value;
    } else if (key in node && typeof value !== "object") {
      try {
        node[key] = value;
      } catch {
        node.setAttribute(key, String(value));
      }
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }

  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function setText(node, text) {
  node.textContent = text ?? "";
}

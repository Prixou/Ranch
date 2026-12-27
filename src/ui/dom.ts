type EventHandlers = { [Name in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[Name]) => void };
export type Child = Node | string | null | undefined | false;

type Props<Element extends HTMLElement> = {
  class?: string;
  attrs?: Record<string, string>;
  on?: EventHandlers;
} & Partial<Omit<Element, 'children' | 'style'>>;

/** Espaces insécables du français : « », « ! », « ? » et « : » ne se retrouvent jamais seuls en début de ligne. */
export const typeset = (text: string): string => text.replace(/ ([»!?:;])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

/**
 * Crée un élément du DOM. Les textes passent toujours par des nœuds texte : un surnom ou un
 * nom d'espèce ne peut donc jamais être interprété comme du HTML.
 */
export function h<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  { class: className, attrs, on, ...properties }: Props<HTMLElementTagNameMap[Tag]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const [name, value] of Object.entries(attrs ?? {})) element.setAttribute(name, value);
  for (const [name, handler] of Object.entries(on ?? {})) element.addEventListener(name, handler as EventListener);
  Object.assign(element, properties);
  element.append(...children.filter((child): child is Node | string => child !== null && child !== undefined && child !== false).map((child) => (typeof child === 'string' ? typeset(child) : child)));
  return element;
}

export function button(content: Child, onClick: () => void, className = 'button'): HTMLButtonElement {
  return h('button', { type: 'button', class: className, on: { click: onClick } }, content);
}

/** N'écrit que si le texte a changé : peut être appelé à chaque image. */
export function setText(element: Element, text: string): void {
  const shown = typeset(text);
  if (element.textContent !== shown) element.textContent = shown;
}

/** Aligne les enfants de `parent` sur `children` sans déplacer ceux déjà en place : focus et défilement sont conservés. */
export function syncChildren(parent: Element, children: readonly Element[]): void {
  const kept = new Set(children);
  for (const child of [...parent.children]) if (!kept.has(child)) child.remove();
  children.forEach((child, i) => {
    if (parent.children[i] !== child) parent.insertBefore(child, parent.children[i] ?? null);
  });
}

/** « 1er mars 2027 » : le navigateur, lui, écrirait « 1 mars ». */
export const longDate = (date: Date): string => date.toLocaleDateString('fr-FR', { dateStyle: 'long' }).replace(/^1 /, '1er ');

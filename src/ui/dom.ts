import { IconName, svgIcon } from './icons';

export function icon(name: IconName, sizeClass = 'w-6 h-6', extraClasses = ''): string {
  return svgIcon(name, `${sizeClass} ${extraClasses}`.trim());
}

export function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  html = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (html) el.innerHTML = html;
  return el;
}

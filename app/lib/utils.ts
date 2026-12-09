/** Joins class names, skipping falsy ones. The `cn` shadcn components import. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

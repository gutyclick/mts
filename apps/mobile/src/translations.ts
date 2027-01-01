import messages from "./messages.en.json" with { type: "json" };
import type { Language } from "./locale-core";
const english = messages as Record<string, string>;
const templates = Object.entries(english)
  .filter(([key]) => /\{\d+\}/.test(key))
  .sort(([a], [b]) => b.length - a.length)
  .map(([key, value]) => {
    const slots: string[] = [];
    const escaped = key
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\\\{(\d+)\\\}/g, (_, slot) => {
        slots.push(slot);
        return "(.+?)";
      });
    return { pattern: new RegExp(`^${escaped}$`), value, slots };
  });
export function translate(text: string, language: Language): string {
  if (language === "es" || !text.trim()) return text;
  if (english[text]) return english[text];
  const trimmed = text.trim();
  const translated = english[trimmed];
  if (translated) return text.replace(trimmed, () => translated);
  for (const { pattern, value, slots } of templates) {
    const match = pattern.exec(text);
    if (match)
      return value.replace(/\{(\d+)\}/g, (_, slot) =>
        translate(match[slots.indexOf(slot) + 1], language),
      );
  }
  return text;
}

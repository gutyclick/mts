export type Language = "es" | "en";
export type LanguagePreference = Language | "system";
export const languageStorageKey = "mytripsim.language.v1";
export function parseLanguagePreference(
  value: string | null,
): LanguagePreference {
  return value === "es" || value === "en" ? value : "system";
}
export function resolveLanguage(
  preference: LanguagePreference,
  systemLocale: string,
): Language {
  if (preference !== "system") return preference;
  return /^es(?:[-_]|$)/i.test(systemLocale) ? "es" : "en";
}
export function systemLocale() {
  return Intl.DateTimeFormat().resolvedOptions().locale;
}
let currentLanguage: Language = resolveLanguage("system", systemLocale());
export function getLanguage() {
  return currentLanguage;
}
export function setRuntimeLanguage(language: Language) {
  currentLanguage = language;
}

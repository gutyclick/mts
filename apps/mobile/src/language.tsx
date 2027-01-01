import {
  Children,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import {
  AppState,
  ActivityIndicator,
  Text as NativeText,
  TextInput as NativeTextInput,
  Pressable as NativePressable,
  Alert as NativeAlert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getLanguage,
  languageStorageKey,
  parseLanguagePreference,
  resolveLanguage,
  setRuntimeLanguage,
  systemLocale,
  type Language,
  type LanguagePreference,
} from "./locale-core";
import { translate } from "./translations";

type LanguageContext = {
  language: Language;
  preference: LanguagePreference;
  saving: boolean;
  error: boolean;
  setPreference: (value: LanguagePreference) => Promise<void>;
};
const Context = createContext<LanguageContext | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] =
    useState<LanguagePreference>("system");
  const [system, setSystem] = useState(systemLocale);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const language = resolveLanguage(preference, system);
  const preferenceRef = useRef(preference);
  const writing = useRef(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(languageStorageKey)
      .then((value) => {
        if (!alive) return;
        const preference = parseLanguagePreference(value);
        setRuntimeLanguage(resolveLanguage(preference, systemLocale()));
        setPreferenceState(preference);
      })
      .catch(() => {
        if (alive) setError(true);
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        const locale = systemLocale();
        setRuntimeLanguage(resolveLanguage(preferenceRef.current, locale));
        setSystem(locale);
      }
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);
  useLayoutEffect(() => {
    setRuntimeLanguage(language);
    preferenceRef.current = preference;
  }, [language, preference]);
  async function setPreference(value: LanguagePreference) {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setError(false);
    try {
      await AsyncStorage.setItem(languageStorageKey, value);
      setSystem(systemLocale());
      setPreferenceState(value);
      setRuntimeLanguage(resolveLanguage(value, systemLocale()));
    } catch {
      setError(true);
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  if (!ready)
    return (
      <ActivityIndicator
        accessibilityLabel={translate("Cargando…", language)}
        color="#1677FF"
        style={{ flex: 1 }}
      />
    );
  return (
    <Context.Provider
      value={{ language, preference, saving, error, setPreference }}
    >
      {children}
    </Context.Provider>
  );
}
export function useLanguage() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing language provider");
  return { ...value, t: (text: string) => translate(text, value.language) };
}
/** Only application-owned copy is translated; user messages/credentials can opt out. */
export function Text({
  children,
  translate: localize = true,
  ...props
}: ComponentProps<typeof NativeText> & { translate?: boolean }) {
  const { language } = useLanguage();
  return (
    <NativeText {...props}>
      {localize
        ? Children.map(children, (child) =>
            typeof child === "string" ? translate(child, language) : child,
          )
        : children}
    </NativeText>
  );
}
export function TextInput(props: ComponentProps<typeof NativeTextInput>) {
  const { t } = useLanguage();
  return (
    <NativeTextInput
      {...props}
      placeholder={props.placeholder ? t(props.placeholder) : undefined}
      accessibilityLabel={
        props.accessibilityLabel ? t(props.accessibilityLabel) : undefined
      }
    />
  );
}
export function Pressable(props: ComponentProps<typeof NativePressable>) {
  const { t } = useLanguage();
  return (
    <NativePressable
      {...props}
      accessibilityLabel={
        props.accessibilityLabel ? t(props.accessibilityLabel) : undefined
      }
    />
  );
}
export const Alert = {
  alert: (
    title: string,
    message?: string,
    buttons?: Parameters<typeof NativeAlert.alert>[2],
    options?: Parameters<typeof NativeAlert.alert>[3],
  ) =>
    NativeAlert.alert(
      translate(title, getLanguage()),
      message ? translate(message, getLanguage()) : message,
      buttons?.map((button) => ({
        ...button,
        text: button.text ? translate(button.text, getLanguage()) : undefined,
      })),
      options,
    ),
};

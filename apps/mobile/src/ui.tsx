import type { ReactNode, ComponentProps } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Pressable, Text } from "./language";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getLanguage } from "./locale-core";
import { translate } from "./translations";
export type IconName = ComponentProps<typeof Ionicons>["name"];
export function Icon({
  name,
  size = 22,
  color = "#1677FF",
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}
export function money(minor: number, currency = "USD") {
  const formatter = new Intl.NumberFormat(getLanguage(), {
    style: "currency",
    currency,
  });
  const decimals = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(minor / 10 ** decimals);
}
export const colors = {
  blue: "#1677FF",
  ink: "#0F172A",
  muted: "#667085",
  paper: "#F4F8FC",
  orange: "#FF8A3D",
  line: "#E7EEF5",
};
export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
  icon,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  icon?: IconName;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
        disabled && { opacity: 0.5 },
      ]}
    >
      {icon && (
        <Icon name={icon} size={20} color={secondary ? colors.blue : "white"} />
      )}
      <Text style={[styles.buttonText, secondary && { color: colors.blue }]}>
        {title}
      </Text>
    </Pressable>
  );
}
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export function Loading() {
  return (
    <ActivityIndicator
      accessibilityLabel={translate("Cargando…", getLanguage())}
      color={colors.blue}
      style={{ margin: 32 }}
    />
  );
}
export function Failure({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <Card>
      <Text accessibilityRole="alert" style={styles.body}>
        {message}
      </Text>
      <Button title="Volver a intentar" onPress={retry} secondary />
    </Card>
  );
}
export const styles = StyleSheet.create({
  page: { padding: 22, gap: 18, paddingBottom: 36 },
  title: {
    fontSize: 32,
    lineHeight: 39,
    fontFamily: "JakartaExtraBold",
    color: colors.ink,
    letterSpacing: -1,
  },
  heading: {
    fontSize: 20,
    fontFamily: "JakartaBold",
    color: colors.ink,
    letterSpacing: -0.5,
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: "InterRegular",
    color: colors.muted,
  },
  eyebrow: {
    fontSize: 12,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.blue,
  },
  card: {
    padding: 20,
    borderRadius: 22,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: "white",
    padding: 16,
    fontSize: 16,
    color: colors.ink,
    fontFamily: "InterRegular",
  },
  button: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderColor: "#0D5BD7",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.blue,
  },
  secondary: {
    backgroundColor: "white",
    borderColor: "#D7E5F2",
    borderBottomColor: "#E0EAF3",
  },
  buttonText: { color: "white", fontSize: 14, fontFamily: "InterBold" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
});

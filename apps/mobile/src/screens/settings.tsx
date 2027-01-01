import { ScrollView, View } from "react-native";
import { Text, Pressable, useLanguage } from "../language";
import { router } from "expo-router";
import { Button, Card, colors, Icon, styles } from "../ui";
export default function SettingsScreen() {
  const { preference, setPreference, saving, error } = useLanguage();
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Button
        title="Volver"
        icon="arrow-back"
        secondary
        onPress={() => router.back()}
      />
      <Text style={styles.title}>Ajustes</Text>
      <Card>
        <View style={styles.row}>
          <Text style={styles.heading}>Idioma de la app</Text>
          <Icon name="language-outline" />
        </View>
        <Text style={styles.body}>
          Tu elección se guarda en este dispositivo.
        </Text>
        {(
          [
            { value: "system", title: "Usar idioma del sistema" },
            { value: "es", title: "Español" },
            { value: "en", title: "Inglés" },
          ] as const
        ).map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{
              checked: preference === option.value,
              disabled: saving,
            }}
            disabled={saving}
            onPress={() => void setPreference(option.value)}
            style={{
              paddingVertical: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              borderBottomWidth: 1,
              borderColor: colors.line,
            }}
          >
            <Text
              style={{
                fontFamily: "InterSemiBold",
                color: preference === option.value ? colors.blue : colors.ink,
                fontSize: 14,
              }}
            >
              {option.title}
            </Text>
            <Icon
              name={
                preference === option.value
                  ? "radio-button-on"
                  : "radio-button-off"
              }
              color={preference === option.value ? colors.blue : colors.muted}
            />
          </Pressable>
        ))}
        <Text style={styles.body}>
          La app seguirá el idioma de tu teléfono. Si no está disponible, usará
          inglés.
        </Text>
        {error && (
          <Text accessibilityRole="alert" style={styles.body}>
            No pudimos guardar el idioma. Inténtalo de nuevo.
          </Text>
        )}
      </Card>
    </ScrollView>
  );
}

import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Pressable, Text, TextInput } from "../language";
import { router } from "expo-router";
import { request } from "../config";
import { Button, Card, colors, Icon, Loading, styles } from "../ui";
type Brands = {
  brands: { name: string; models: { name: string; documented: boolean }[] }[];
  reviewedOn: string;
};
type Answer = "yes" | "no" | "unknown";
export default function Compatibility() {
  const [data, setData] = useState<Brands | null>(null),
    [brand, setBrand] = useState(""),
    [model, setModel] = useState(""),
    [query, setQuery] = useState(""),
    [region, setRegion] = useState(""),
    [unlocked, setUnlocked] = useState<Answer>("unknown"),
    [esim, setEsim] = useState<Answer>("unknown"),
    [result, setResult] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    request<Brands>("compatibility")
      .then((value) => {
        if (alive) setData(value);
      })
      .catch(() => {
        if (alive) setError("No pudimos cargar el verificador.");
      });
    return () => {
      alive = false;
    };
  }, []);
  async function assess() {
    setBusy(true);
    setError("");
    try {
      const value = await request<{ assessment: string }>(
        "compatibility",
        undefined,
        { brand, model, region, unlocked, esim },
      );
      setResult(value.assessment);
    } catch {
      setError("No pudimos comprobar el equipo. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  function chips(
    items: readonly (readonly [string, string])[],
    selected: string,
    onSelect: (value: string) => void,
  ) {
    return (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {items.map(([value, label]) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: value === selected }}
            key={value}
            onPress={() => onSelect(value)}
            style={{
              padding: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.line,
              backgroundColor: value === selected ? colors.blue : "white",
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontFamily: "InterBold",
                color: value === selected ? "white" : colors.ink,
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }
  const explanations: Record<string, string> = {
    ready:
      "Tu modelo tiene soporte eSIM documentado y tus respuestas son compatibles. Confirma que tu versión exacta incluye eSIM.",
    review:
      "Necesitamos revisar tu versión exacta. La disponibilidad de eSIM cambia por país y operador. Consulta al fabricante antes de comprar.",
    locked:
      "Tu equipo está bloqueado a un operador. Solicita su desbloqueo antes de usar una eSIM de viaje.",
    excluded:
      "La versión indicada tiene una excepción documentada y no debería darse por compatible.",
  };
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.eyebrow}>ANTES DE VIAJAR</Text>
      <Text style={styles.title}>¿Tu teléfono admite eSIM?</Text>
      <Text style={styles.body}>
        Esta guía combina la documentación del fabricante con tus respuestas. No
        detecta ni prueba el teléfono.
      </Text>
      {!data && !error && <Loading />}
      {error && (
        <Text style={[styles.body, { color: "#B42318" }]}>{error}</Text>
      )}
      {data && !result && (
        <>
          <Text style={styles.heading}>1. Elige la marca</Text>
          {chips(
            data.brands.map((item) => [item.name, item.name]),
            brand,
            (value) => {
              setBrand(value);
              setModel("");
              setQuery("");
            },
          )}
          {brand && (
            <>
              <Text style={styles.heading}>2. Encuentra tu modelo</Text>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar modelo"
                accessibilityLabel="Buscar modelo"
                style={styles.input}
              />
              {chips(
                (data.brands.find((item) => item.name === brand)?.models ?? [])
                  .filter((item) =>
                    item.name.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((item) => [item.name, item.name]),
                model,
                setModel,
              )}
              <Button
                title="Mi modelo no aparece"
                secondary
                onPress={() => setModel("unknown")}
              />
            </>
          )}
          {model && (
            <>
              <Text style={styles.heading}>3. Revisa tu equipo</Text>
              <Text style={styles.body}>¿Dónde compraste el teléfono?</Text>
              {chips(
                [
                  ["uk", "Reino Unido"],
                  ["es", "España"],
                  ["au", "Australia"],
                  ["us", "Estados Unidos"],
                  ["ca", "Canadá"],
                  ["jp", "Japón"],
                  ["cn", "China continental"],
                  ["hk", "Hong Kong/Macao"],
                  ["tw", "Taiwán"],
                  ["my", "Malasia"],
                  ["other", "Otro país"],
                  ["unknown", "No lo sé"],
                ],
                region,
                setRegion,
              )}
              <Text style={styles.body}>
                ¿Está desbloqueado para otros operadores?
              </Text>
              {chips(
                [
                  ["yes", "Sí"],
                  ["no", "No"],
                  ["unknown", "No lo sé"],
                ],
                unlocked,
                (value) => setUnlocked(value as Answer),
              )}
              <Text style={styles.body}>¿Ves «Añadir eSIM» en Ajustes?</Text>
              {chips(
                [
                  ["yes", "Sí"],
                  ["no", "No"],
                  ["unknown", "No lo sé"],
                ],
                esim,
                (value) => setEsim(value as Answer),
              )}
              <Button
                title={busy ? "Comprobando…" : "Ver resultado"}
                icon="phone-portrait-outline"
                disabled={busy || !region}
                onPress={assess}
              />
            </>
          )}
        </>
      )}
      {result && (
        <Card>
          <Icon
            name={
              result === "ready"
                ? "checkmark-circle-outline"
                : "alert-circle-outline"
            }
            size={42}
          />
          <Text style={styles.heading}>
            {result === "ready"
              ? "Soporte documentado"
              : "Revisa la compatibilidad"}
          </Text>
          <Text style={styles.body}>{explanations[result]}</Text>
          <Button title="Volver" onPress={() => router.back()} />
          <Button
            title="Comprobar otro equipo"
            secondary
            onPress={() => {
              setResult("");
              setBrand("");
              setModel("");
            }}
          />
        </Card>
      )}
      <Text style={[styles.body, { fontSize: 12 }]}>
        No necesitas compartir tu IMEI, EID ni número de teléfono.
      </Text>
    </ScrollView>
  );
}

import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { Pressable, Text, TextInput, useLanguage } from "../language";
import { router } from "expo-router";
import { DestinationArt, useCatalog } from "../catalog";
import { colors, Failure, Icon, Loading, styles } from "../ui";
export default function DestinationsScreen() {
  const { language } = useLanguage();
  const { data, error, retry } = useCatalog();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | "country" | "region">("all");
  const items = useMemo(() => {
    const normalize = (value: string) =>
      value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const value = normalize(query.trim());
    return (data?.destinations ?? []).filter(
      (item) =>
        (category === "all" || item.type === category) &&
        [item.name.es, item.name.en, item.code, ...item.aliases].some((name) =>
          normalize(name).includes(value),
        ),
    );
  }, [data, query, category]);
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.slug}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: 18 }}>
          <Text style={styles.eyebrow}>EL MUNDO TE ESPERA</Text>
          <Text style={styles.title}>Encuentra tu destino</Text>
          <View
            style={[
              styles.input,
              { flexDirection: "row", alignItems: "center", gap: 10 },
            ]}
          >
            <Icon name="search-outline" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="País, región o destino"
              accessibilityLabel="Buscar destino"
              autoCorrect={false}
              style={{
                flex: 1,
                fontFamily: "InterRegular",
                fontSize: 15,
                color: colors.ink,
              }}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(
              [
                ["all", "Todos"],
                ["country", "Países"],
                ["region", "Regiones"],
              ] as const
            ).map(([value, label]) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: category === value }}
                key={value}
                onPress={() => setCategory(value)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 18,
                  borderRadius: 24,
                  backgroundColor: category === value ? colors.blue : "white",
                  borderWidth: 1,
                  borderColor: category === value ? colors.blue : colors.line,
                }}
              >
                <Text
                  style={{
                    fontFamily: "InterBold",
                    color: category === value ? "white" : colors.muted,
                    fontSize: 13,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          {error ? (
            <Failure message={error} retry={retry} />
          ) : !data ? (
            <Loading />
          ) : (
            <Text style={styles.body}>
              {items.length} destinos para tu próximo viaje
            </Text>
          )}
        </View>
      }
      ListEmptyComponent={
        data && !error ? (
          <Text style={styles.body}>
            No encontramos ese destino. Prueba otro nombre.
          </Text>
        ) : undefined
      }
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver ${item.name[language]}`}
          onPress={() =>
            router.push({
              pathname: "/destination/[slug]",
              params: { slug: item.slug },
            })
          }
          style={{
            backgroundColor: "white",
            borderRadius: 22,
            padding: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            borderWidth: 1,
            borderColor: colors.line,
          }}
        >
          <DestinationArt
            destination={item}
            style={{ width: 72, height: 72, borderRadius: 16 }}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.heading, { fontSize: 16 }]}>
              {item.name[language]}
            </Text>
            <Text style={[styles.body, { fontSize: 12 }]}>
              {item.type === "region"
                ? "Varios destinos, una eSIM"
                : "Planes de datos de viaje"}
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} />
        </Pressable>
      )}
    />
  );
}

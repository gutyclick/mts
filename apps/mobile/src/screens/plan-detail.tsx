import { useEffect, useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { Pressable, Text, useLanguage } from "../language";
import { router } from "expo-router";
import { DestinationArt } from "../catalog";
import { useCart } from "../cart";
import { request } from "../config";
import { groupPlanOptions } from "../plan-options";
import PlanOptionCard from "../components/plan-option-card";
import type { Destination, Plan } from "../types";
import { Button, colors, Failure, Icon, Loading, styles } from "../ui";

export default function PlanDetail({ slug }: { slug: string }) {
  const { language } = useLanguage();
  const [data, setData] = useState<{
      destination: Destination;
      plans: Plan[];
    } | null>(null),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    [expanded, setExpanded] = useState<number | null>(null);
  const cart = useCart();
  useEffect(() => {
    let alive = true;
    request<{ destination: Destination; plans: Plan[] }>(
      `catalog?destination=${encodeURIComponent(slug)}`,
    )
      .then((value) => {
        if (alive) setData(value);
      })
      .catch((error) => {
        if (alive) setError(error.message);
      });
    return () => {
      alive = false;
    };
  }, [slug, revision, language]);
  const groups = useMemo(() => groupPlanOptions(data?.plans ?? []), [data]);
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={groups}
        keyExtractor={(group) => String(group.dataGb)}
        contentContainerStyle={styles.page}
        ListHeaderComponent={
          <View style={{ gap: 17 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={{ paddingVertical: 8, flexDirection: "row", gap: 8 }}
            >
              <Icon name="arrow-back" />
              <Text style={{ color: colors.blue, fontFamily: "InterBold" }}>
                Destinos
              </Text>
            </Pressable>
            {data && (
              <>
                <DestinationArt
                  destination={data.destination}
                  style={{ width: "100%", height: 155, borderRadius: 20 }}
                />
                <Text style={styles.eyebrow}>TU VIAJE, TU CONEXIÓN</Text>
                <Text style={styles.title}>
                  {data.destination.name[language]}
                </Text>
                <Text style={styles.body}>
                  Elige tus datos. Abre un plan para seleccionar los días y
                  descubrir todo lo que incluye.
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingTop: 2,
                  }}
                >
                  <Icon name="options-outline" size={18} />
                  <Text style={styles.heading}>¿Cuántos datos necesitas?</Text>
                </View>
              </>
            )}
            {!data && !error && <Loading />}
            {error && (
              <Failure
                message={error}
                retry={() => {
                  setError("");
                  setRevision((value) => value + 1);
                }}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          data && !error ? (
            <Text style={styles.body}>
              No hay planes disponibles para este destino.
            </Text>
          ) : undefined
        }
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        renderItem={({ item }) => (
          <PlanOptionCard
            group={item}
            expanded={expanded === item.dataGb}
            onToggle={() =>
              setExpanded(expanded === item.dataGb ? null : item.dataGb)
            }
            slug={slug}
            destinationName={data?.destination.name[language] ?? "Tu destino"}
          />
        )}
        ListFooterComponent={
          data ? (
            <View style={{ gap: 14, paddingTop: 18 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: 8,
                }}
              >
                <Icon name="shield-checkmark-outline" size={17} />
                <Text style={[styles.body, { fontSize: 12, flex: 1 }]}>
                  Precios finales en USD. Comprueba la compatibilidad de tu
                  teléfono antes de comprar.
                </Text>
              </View>
              <Button
                title="Verificar mi teléfono"
                secondary
                icon="phone-portrait-outline"
                onPress={() => router.push("/compatibility")}
              />
            </View>
          ) : undefined
        }
      />
      {cart.count > 0 && (
        <View
          style={{
            backgroundColor: "white",
            borderTopWidth: 1,
            borderColor: colors.line,
            paddingHorizontal: 20,
            paddingVertical: 12,
          }}
        >
          <Button
            title={`Ver carrito · ${cart.count} eSIM`}
            icon="bag-outline"
            onPress={() => router.push("/cart")}
          />
        </View>
      )}
    </View>
  );
}

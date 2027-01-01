import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Pressable, Text, useLanguage } from "../language";
import { router } from "expo-router";
import { useCart } from "../cart";
import {
  allowanceLabel,
  planForDuration,
  type PlanGroup,
} from "../plan-options";
import { Button, colors, Icon, money, styles, type IconName } from "../ui";

const variantLabels: Record<string, string> = {
  standard: "Estándar",
  premium: "Premium",
  iij: "Red IIJ",
  usip: "IP de Estados Unidos",
  nonhkip: "Ruta internacional",
  myip: "IP de Malasia",
};
const activationLabels: Record<string, string> = {
  network: "Al conectarte en el destino",
  installation: "Al instalar la eSIM",
  purchase: "Al completar la compra",
};
function Fact({
  icon,
  title,
  value,
}: {
  icon: IconName;
  title: string;
  value: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
      <View style={local.icon}>
        <Icon name={icon} size={18} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={local.caption}>{title}</Text>
        <Text style={local.value}>{value}</Text>
      </View>
    </View>
  );
}
export default function PlanOptionCard({
  group,
  expanded,
  onToggle,
  slug,
  destinationName,
}: {
  group: PlanGroup;
  expanded: boolean;
  onToggle: () => void;
  slug: string;
  destinationName: string;
}) {
  const { language } = useLanguage();
  const [days, setDays] = useState(
    group.days.includes(30) ? 30 : group.days[0],
  );
  const [preferred, setPreferred] = useState<string | undefined>();
  const [chosen, setChosen] = useState(false);
  const [showNetworks, setShowNetworks] = useState(false);
  const [showCoverage, setShowCoverage] = useState(false);
  const cart = useCart();
  const plan = planForDuration(group, days, preferred);
  if (!plan) return null;
  const networks = [...new Set(plan.networks ?? [])];
  const coverage = [...new Set(plan.coverageNames ?? plan.coverage ?? [])];
  const variants = group.plans.filter((item) => item.days === days);
  const quantity =
    cart.lines.find((line) => line.planId === plan.id)?.quantity ?? 0;
  const exact = expanded || chosen || group.days.length === 1;
  const duration = exact
    ? `${days} días`
    : group.days.length === 1
      ? `${group.days[0]} días`
      : `${group.days[0]}–${group.days.at(-1)} días`;
  return (
    <View style={[local.card, expanded && local.open]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${allowanceLabel(group.dataGb)}, ${duration}. ${expanded ? "Cerrar detalles" : "Ver plan y elegir días"}`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => [
          local.header,
          pressed && { backgroundColor: "#F8FBFF" },
        ]}
      >
        <View style={{ flex: 1, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={[
                local.icon,
                { backgroundColor: expanded ? colors.blue : "#EAF2FF" },
              ]}
            >
              <Icon
                name="cellular-outline"
                color={expanded ? "white" : colors.blue}
              />
            </View>
            <Text style={local.allowance}>{allowanceLabel(group.dataGb)}</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <View style={local.badge}>
              <Icon name="calendar-outline" size={12} color={colors.muted} />
              <Text style={local.badgeText}>{duration}</Text>
            </View>
            <Text style={local.meta}>
              {coverage.length > 1
                ? `${coverage.length} destinos`
                : destinationName}
            </Text>
          </View>
        </View>
        <View style={{ alignItems: "flex-end", gap: 5 }}>
          <Text style={local.caption}>{exact ? "Precio final" : "Desde"}</Text>
          <Text style={local.price}>
            {money(exact ? plan.retailPriceCents : group.fromPrice)}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={local.meta}>USD</Text>
            <Icon name={expanded ? "chevron-up" : "chevron-down"} size={17} />
          </View>
        </View>
      </Pressable>
      {!expanded && (
        <Pressable
          accessibilityRole="button"
          onPress={onToggle}
          style={local.prompt}
        >
          <Text
            style={{
              fontFamily: "InterSemiBold",
              fontSize: 12,
              color: colors.blue,
            }}
          >
            Ver detalles y elegir días
          </Text>
          <Icon name="arrow-forward" size={15} />
        </Pressable>
      )}
      {expanded && (
        <View style={local.body}>
          <View style={{ gap: 12 }}>
            <Text style={styles.heading}>¿Cuántos días necesitas?</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
              {group.days.map((value) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${value} días para ${allowanceLabel(group.dataGb)}`}
                  accessibilityState={{ selected: days === value }}
                  key={value}
                  onPress={() => {
                    setDays(value);
                    setPreferred(undefined);
                    setChosen(true);
                  }}
                  style={[
                    local.duration,
                    days === value && local.durationActive,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: "JakartaBold",
                      fontSize: 17,
                      color: days === value ? colors.blue : colors.ink,
                    }}
                  >
                    {value}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "InterRegular",
                      fontSize: 11,
                      color: days === value ? colors.blue : colors.muted,
                    }}
                  >
                    días
                  </Text>
                  {days === value && (
                    <View style={{ position: "absolute", right: 5, top: 5 }}>
                      <Icon name="checkmark-circle" size={13} />
                    </View>
                  )}
                </Pressable>
              ))}
            </View>
          </View>
          {variants.length > 1 && (
            <View style={{ gap: 10 }}>
              <Text style={local.label}>Opciones de conexión</Text>
              {variants.map((item) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: item.id === plan.id }}
                  key={item.id}
                  onPress={() => {
                    setPreferred(item.id);
                    setChosen(true);
                  }}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor:
                      item.id === plan.id ? colors.blue : colors.line,
                    backgroundColor: item.id === plan.id ? "#F0F6FF" : "white",
                    gap: 5,
                  }}
                >
                  <View style={styles.row}>
                    <Text style={local.value}>
                      {variantLabels[item.variant ?? "standard"] ??
                        "Conexión de viaje"}
                    </Text>
                    <Text style={local.value}>
                      {money(item.retailPriceCents)}
                    </Text>
                  </View>
                  {variants.filter((option) => option.variant === item.variant)
                    .length > 1 && (
                    <Text style={local.meta}>
                      {[...new Set(item.networks ?? [])]
                        .slice(0, 2)
                        .join(" · ")}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          )}
          <View style={{ height: 1, backgroundColor: colors.line }} />
          <Fact
            icon="time-outline"
            title="Vigencia del plan"
            value={`${days} días con ${allowanceLabel(plan.dataGb)} de datos`}
          />
          <Fact
            icon="flash-outline"
            title="Inicio de la vigencia"
            value={
              activationLabels[plan.activation ?? ""] ??
              "Consulta las condiciones de tu plan"
            }
          />
          {!!plan.technologies?.length && (
            <Fact
              icon="speedometer-outline"
              title="Tecnología de red"
              value={[...new Set(plan.technologies)].join(" / ")}
            />
          )}
          {plan.topUp && (
            <Fact
              icon="add-circle-outline"
              title="Recargas"
              value={
                plan.topUp === "none"
                  ? "Este plan no admite recarga"
                  : "Recarga con datos de la misma zona"
              }
            />
          )}
          {!!coverage.length && (
            <View style={local.disclosure}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showCoverage }}
                onPress={() => setShowCoverage(!showCoverage)}
                style={local.disclosureHead}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={local.value}>Cobertura incluida</Text>
                  <Text style={local.meta}>
                    {coverage.length > 1
                      ? `${coverage.length} destinos para tu viaje`
                      : destinationName}
                  </Text>
                </View>
                <Icon
                  name={showCoverage ? "chevron-up" : "chevron-down"}
                  size={18}
                />
              </Pressable>
              {showCoverage && (
                <View style={local.chips}>
                  {coverage
                    .sort((a, b) => a.localeCompare(b, language))
                    .map((name) => (
                      <View key={name} style={local.chip}>
                        <Text style={local.chipText}>{name}</Text>
                      </View>
                    ))}
                </View>
              )}
            </View>
          )}
          {!!networks.length && (
            <View style={local.disclosure}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showNetworks }}
                onPress={() => setShowNetworks(!showNetworks)}
                style={local.disclosureHead}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={local.value}>Redes y operadores</Text>
                  <Text numberOfLines={2} style={local.meta}>
                    {networks.slice(0, 2).join(" · ")}
                    {networks.length > 2 ? ` y ${networks.length - 2} más` : ""}
                  </Text>
                </View>
                <Icon
                  name={showNetworks ? "chevron-up" : "chevron-down"}
                  size={18}
                />
              </Pressable>
              {showNetworks && (
                <View style={local.chips}>
                  {networks.map((name) => (
                    <View key={name} style={local.chip}>
                      <Text style={local.chipText}>{name}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
          {plan.fairUse && <Text style={styles.body}>{plan.fairUse}</Text>}
          {plan.apn && <Text style={local.meta}>APN: {plan.apn}</Text>}
          <View style={{ gap: 12, paddingTop: 4 }}>
            <View style={styles.row}>
              <View style={{ gap: 3 }}>
                <Text style={local.value}>
                  {allowanceLabel(plan.dataGb)} · {days} días
                </Text>
                <Text style={local.meta}>Total de tu plan · USD</Text>
              </View>
              <Text style={local.price}>{money(plan.retailPriceCents)}</Text>
            </View>
            <Button
              title={quantity ? "Ver carrito" : "Añadir al carrito"}
              icon={quantity ? "bag-check-outline" : "add"}
              onPress={() => {
                if (quantity) router.push("/cart");
                else {
                  cart.add({ destination: slug, planId: plan.id });
                  setChosen(true);
                }
              }}
            />
            {quantity > 0 && (
              <View style={{ gap: 8 }}>
                <Text
                  accessibilityRole="alert"
                  style={{
                    fontFamily: "InterSemiBold",
                    fontSize: 12,
                    color: "#16804A",
                    textAlign: "center",
                  }}
                >
                  Este plan ya está en tu carrito
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    cart.add({ destination: slug, planId: plan.id })
                  }
                  style={{ alignItems: "center", padding: 10 }}
                >
                  <Text
                    style={{
                      fontFamily: "InterBold",
                      fontSize: 12,
                      color: colors.blue,
                    }}
                  >
                    Añadir otra eSIM de este plan
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}
const local = StyleSheet.create({
  card: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    overflow: "hidden",
  },
  open: { borderColor: "#9BC6FF", borderWidth: 1.5 },
  header: { padding: 20, flexDirection: "row", alignItems: "center", gap: 14 },
  icon: {
    height: 38,
    width: 38,
    borderRadius: 12,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  allowance: {
    fontFamily: "JakartaExtraBold",
    fontSize: 25,
    color: colors.ink,
    letterSpacing: -0.8,
  },
  price: {
    fontFamily: "JakartaExtraBold",
    fontSize: 24,
    color: colors.blue,
    letterSpacing: -0.8,
  },
  caption: { fontFamily: "InterRegular", fontSize: 11, color: colors.muted },
  value: {
    fontFamily: "InterSemiBold",
    fontSize: 14,
    color: colors.ink,
    lineHeight: 21,
  },
  label: { fontFamily: "InterBold", fontSize: 14, color: colors.ink },
  meta: {
    fontFamily: "InterRegular",
    fontSize: 11,
    color: colors.muted,
    lineHeight: 17,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.paper,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  badgeText: { fontFamily: "InterSemiBold", fontSize: 11, color: colors.muted },
  prompt: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  body: { borderTopWidth: 1, borderColor: colors.line, padding: 20, gap: 20 },
  duration: {
    minWidth: 63,
    minHeight: 66,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    gap: 2,
  },
  durationActive: { borderColor: colors.blue, backgroundColor: "#EAF3FF" },
  disclosure: {
    backgroundColor: "#F7FAFE",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  disclosureHead: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 10,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  chip: {
    backgroundColor: "white",
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  chipText: { fontFamily: "InterRegular", fontSize: 12, color: colors.ink },
});

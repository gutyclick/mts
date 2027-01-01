import { StyleSheet, View } from "react-native";
import { Pressable, Text, useLanguage } from "../language";
import type { Account } from "../types";
import { colors, Icon, styles } from "../ui";
import { allowanceLabel } from "../plan-options";
import { displayEsimStatus, isCurrentEsim, usageSnapshot } from "../wallet";
import CountryFlag from "./country-flag";

export const esimStatus: Record<string, string> = {
  ready: "Lista para instalar",
  active: "Activa",
  expired: "Vencida",
  suspended: "Suspendida",
  cancelled: "Cancelada",
};
export default function EsimPass({
  esim,
  order,
  busy,
  onOpen,
}: {
  esim: Account["esims"][number];
  order?: Account["orders"][number];
  busy: boolean;
  onOpen: () => void;
}) {
  const { language, t } = useLanguage();
  const status = displayEsimStatus(esim.status, esim.expires_at);
  const current = isCurrentEsim(status);
  const ready = status === "ready";
  const usage = usageSnapshot(order?.data_gb, esim.used_gb);
  return (
    <View style={local.card}>
      <View
        style={[
          local.edge,
          { backgroundColor: current ? colors.blue : "#C9D5E3" },
        ]}
      />
      <View style={local.content}>
        <View style={local.header}>
          <CountryFlag
            slug={order?.destination_slug}
            name={order?.destination_name}
            size={46}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={local.destination}>
              {order?.destination_name[language] ?? "Tu eSIM de viaje"}
            </Text>
            <Text translate={false} style={local.identifier}>
              eSIM · {esim.id.slice(-6).toUpperCase()}
            </Text>
          </View>
        </View>
        <View
          style={[
            local.status,
            {
              backgroundColor: ready
                ? "#FFF1E6"
                : current
                  ? "#EAF2FF"
                  : "#F0F3F7",
            },
          ]}
        >
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: ready
                ? colors.orange
                : current
                  ? colors.blue
                  : colors.muted,
            }}
          />
          <Text
            style={[
              local.statusText,
              {
                color: ready ? "#90420B" : current ? colors.blue : colors.muted,
              },
            ]}
          >
            {esimStatus[status] ?? "En preparación"}
          </Text>
        </View>
        <View style={[local.plan, !current && { backgroundColor: "#F0F3F7" }]}>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={local.labelRow}>
              <Icon
                name="cellular-outline"
                size={15}
                color={current ? "white" : colors.muted}
              />
              <Text
                style={[local.planLabel, !current && { color: colors.muted }]}
              >
                Datos incluidos
              </Text>
            </View>
            <Text style={[local.allowance, !current && { color: colors.ink }]}>
              {order ? allowanceLabel(order.data_gb) : "—"}
            </Text>
          </View>
          <View
            style={[local.divider, !current && { backgroundColor: "#D7E1EC" }]}
          />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={local.labelRow}>
              <Icon
                name="calendar-outline"
                size={15}
                color={current ? "white" : colors.muted}
              />
              <Text
                style={[local.planLabel, !current && { color: colors.muted }]}
              >
                Duración
              </Text>
            </View>
            <Text style={[local.duration, !current && { color: colors.ink }]}>
              {order ? `${order.days} días` : "—"}
            </Text>
          </View>
        </View>
        {usage && !ready ? (
          <View style={{ gap: 9 }}>
            <View style={[styles.row, { alignItems: "flex-start" }]}>
              <Text style={[local.note, { flex: 1 }]}>
                {current
                  ? "Datos restantes registrados"
                  : "Último saldo registrado"}
              </Text>
              <Text style={local.balance}>
                {allowanceLabel(usage.remaining)}
              </Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={t("Datos consumidos")}
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(usage.fraction * 100),
              }}
              style={local.track}
            >
              <View
                style={{
                  width: `${usage.fraction * 100}%`,
                  height: 6,
                  backgroundColor: current ? colors.blue : "#99A8BA",
                  borderRadius: 4,
                }}
              />
            </View>
            <Text style={local.caption}>
              {esim.used_gb} GB consumidos
              {esim.usage_updated_at
                ? ` · Actualizado ${new Date(esim.usage_updated_at).toLocaleDateString(language)}`
                : " · Sin fecha de actualización"}
            </Text>
          </View>
        ) : (
          <View style={local.labelRow}>
            <Icon
              name={ready ? "download-outline" : "information-circle-outline"}
              size={17}
              color={colors.muted}
            />
            <Text style={[local.note, { flex: 1 }]}>
              {ready
                ? "Instálala antes de tu viaje y revisa cuándo empieza la vigencia."
                : "El consumo todavía no está disponible."}
            </Text>
          </View>
        )}
        {!!esim.expires_at && (
          <View style={local.labelRow}>
            <Icon name="time-outline" size={15} color={colors.muted} />
            <Text style={local.caption}>
              Vigencia hasta{" "}
              {new Date(esim.expires_at).toLocaleDateString(language)}
            </Text>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onOpen}
          style={({ pressed }) => [
            local.action,
            ready && local.install,
            pressed && { opacity: 0.75 },
            busy && { opacity: 0.5 },
          ]}
        >
          <Icon
            name={ready ? "download-outline" : "qr-code-outline"}
            size={19}
            color={ready ? colors.ink : colors.blue}
          />
          <Text
            style={{
              fontFamily: "InterBold",
              color: ready ? colors.ink : colors.blue,
              flex: 1,
              fontSize: 13,
            }}
          >
            {busy
              ? "Cargando…"
              : ready
                ? "Instalar mi eSIM"
                : "Ver detalles de mi eSIM"}
          </Text>
          <Icon
            name="arrow-forward"
            size={18}
            color={ready ? colors.ink : colors.blue}
          />
        </Pressable>
      </View>
    </View>
  );
}
const local = StyleSheet.create({
  card: {
    backgroundColor: "white",
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DFE8F3",
  },
  edge: { height: 4 },
  content: { padding: 18, gap: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  destination: {
    fontFamily: "JakartaExtraBold",
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.6,
    color: colors.ink,
  },
  identifier: {
    fontFamily: "InterRegular",
    fontSize: 10,
    color: colors.muted,
    letterSpacing: 0.5,
  },
  status: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  statusText: { fontFamily: "InterSemiBold", fontSize: 11 },
  plan: {
    backgroundColor: colors.blue,
    flexDirection: "row",
    alignItems: "center",
    padding: 17,
    gap: 17,
    borderRadius: 18,
  },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  planLabel: {
    fontFamily: "InterSemiBold",
    fontSize: 10,
    color: "white",
    flexShrink: 1,
  },
  allowance: {
    fontFamily: "JakartaExtraBold",
    fontSize: 28,
    color: "white",
    letterSpacing: -1,
  },
  duration: {
    fontFamily: "JakartaBold",
    fontSize: 20,
    color: "white",
    letterSpacing: -0.5,
  },
  divider: { width: 1, height: 45, backgroundColor: "#FFFFFF55" },
  note: {
    fontFamily: "InterRegular",
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  caption: {
    fontFamily: "InterRegular",
    fontSize: 10,
    lineHeight: 16,
    color: colors.muted,
  },
  balance: { fontFamily: "JakartaBold", color: colors.ink, fontSize: 17 },
  track: {
    height: 6,
    borderRadius: 4,
    backgroundColor: "#E8EFF6",
    overflow: "hidden",
  },
  action: {
    minHeight: 49,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    backgroundColor: "#EAF2FF",
    borderRadius: 14,
  },
  install: { backgroundColor: colors.orange },
});

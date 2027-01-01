import EsimPass from "../components/esim-pass";
import { isCurrentEsim, sortEsims } from "../wallet";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { Alert, Pressable, Text, useLanguage } from "../language";
import * as WebBrowser from "expo-web-browser";
import QRCode from "react-native-qrcode-svg";
import { router } from "expo-router";
import type { Session } from "@supabase/supabase-js";
import type { Account, Profile } from "../types";
import { request } from "../config";
import {
  Button,
  Card,
  Failure,
  Loading,
  money,
  colors,
  Icon,
  styles,
} from "../ui";

const statusNames: Record<string, string> = {
  ready: "Lista para instalar",
  active: "Activa",
  expired: "Vencida",
  suspended: "Suspendida",
};

export function MyTrips({
  session,
  ready,
  signIn,
}: {
  session: Session | null;
  ready: boolean;
  signIn: () => void;
}) {
  const { language, t } = useLanguage();
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [manual, setManual] = useState(false);
  const [loading, setLoading] = useState(Boolean(session));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [tab, setTab] = useState<"current" | "history" | "purchases">(
    "current",
  );
  const visible = sortEsims(account?.esims ?? []).filter((item) =>
    tab === "current"
      ? isCurrentEsim(item.status, item.expires_at)
      : !isCurrentEsim(item.status, item.expires_at),
  );
  const accessToken = session?.access_token;
  function reload() {
    setLoading(true);
    setError("");
    setProfile(null);
    setRetry((value) => value + 1);
  }
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    let current = true;
    if (!accessToken) return;
    request<Account>("account", accessToken)
      .then((value) => {
        if (current) setAccount(value);
      })
      .catch((failure) => {
        if (current) setError(failure.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [accessToken, retry]);
  async function showProfile(id: string) {
    if (!session || busy) return;
    setBusy(true);
    setManual(false);
    try {
      const value = await request<Profile>(
        `esims/${encodeURIComponent(id)}`,
        session.access_token,
      );
      if (alive.current) setProfile(value);
    } catch {
      if (alive.current)
        Alert.alert(
          "Tu eSIM",
          "No pudimos cargar los datos de instalación. Inténtalo de nuevo.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function install() {
    if (!profile?.installation) return;
    const url =
      Platform.OS === "ios"
        ? profile.installation.ios
        : profile.installation.android;
    try {
      if (Platform.OS === "android") await WebBrowser.openBrowserAsync(url);
      else await Linking.openURL(url);
    } catch {
      Alert.alert(
        "Instalación",
        "No se pudo abrir el instalador. Usa los datos manuales que aparecen en esta pantalla.",
      );
    }
  }
  if (!ready) return <Loading />;
  return (
    <ScrollView
      contentContainerStyle={styles.page}
      refreshControl={
        session ? (
          <RefreshControl
            refreshing={loading}
            onRefresh={reload}
            tintColor={colors.blue}
          />
        ) : undefined
      }
    >
      <View style={styles.row}>
        <View style={{ gap: 6 }}>
          <Text style={styles.eyebrow}>TU BILLETERA DE VIAJE</Text>
          <Text style={styles.title}>Mis TripSim</Text>
        </View>
        <View
          style={{ backgroundColor: "#E6F0FF", padding: 13, borderRadius: 20 }}
        >
          <Icon name="wallet-outline" size={26} />
        </View>
      </View>
      <Text style={styles.body}>Tu próxima conexión, siempre a mano.</Text>
      {!session ? (
        <Card>
          <Image
            source={require("../../assets/sim-traveler.png")}
            resizeMode="contain"
            style={{ width: 130, height: 150, alignSelf: "center" }}
          />
          <Text style={styles.heading}>Tus viajes, en un solo lugar</Text>
          <Text style={styles.body}>
            Inicia sesión para ver tus eSIM y sus instrucciones de instalación.
          </Text>
          <Button title="Iniciar sesión" onPress={signIn} />
        </Card>
      ) : (
        <>
          {loading && <Loading />}
          {error ? <Failure message={error} retry={reload} /> : null}
          {profile ? (
            <Card>
              <Button
                title="← Volver a mis eSIM"
                secondary
                onPress={() => setProfile(null)}
              />
              <Text style={styles.heading}>Instala tu eSIM</Text>
              <Text style={styles.body}>
                Conéctate a una red Wi-Fi. Instalar la eSIM puede iniciar la
                vigencia de algunos planes: revisa las condiciones de tu compra.
              </Text>
              {profile.installation && profile.status === "ready" ? (
                <Button
                  title={
                    Platform.OS === "ios"
                      ? "Instalar en este iPhone"
                      : "Instalar en este Android"
                  }
                  onPress={() =>
                    Alert.alert(
                      "Instalar eSIM",
                      "Continúa en el teléfono donde usarás esta eSIM. La compatibilidad depende del dispositivo.",
                      [
                        { text: "Cancelar", style: "cancel" },
                        { text: "Continuar", onPress: install },
                      ],
                    )
                  }
                />
              ) : null}
              {profile.status !== "ready" ? (
                <Text style={styles.body}>
                  Estado: {statusNames[profile.status] ?? profile.status}. No
                  reinstales un perfil que ya esté instalado.
                </Text>
              ) : null}
              <View
                style={{
                  height: 1,
                  backgroundColor: colors.line,
                  marginVertical: 8,
                }}
              />
              <View style={styles.row}>
                <View style={{ gap: 4, flex: 1 }}>
                  <Text style={styles.heading}>Escanea y conecta</Text>
                  <Text style={styles.body}>
                    Abre este QR desde otro dispositivo para escanearlo con tu
                    teléfono.
                  </Text>
                </View>
                <Icon name="qr-code-outline" size={30} />
              </View>
              {profile.smdpAddress && profile.activationCode && (
                <View
                  accessibilityLabel={t("Código QR privado de instalación")}
                  style={{
                    alignItems: "center",
                    padding: 18,
                    backgroundColor: "white",
                  }}
                >
                  <QRCode
                    value={`LPA:1$${profile.smdpAddress}$${profile.activationCode}`}
                    size={190}
                  />
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: manual }}
                onPress={() => setManual(!manual)}
                style={[styles.row, { minHeight: 52 }]}
              >
                <Text style={[styles.heading, { fontSize: 15 }]}>
                  Datos de instalación manual
                </Text>
                <Icon name={manual ? "chevron-up" : "chevron-down"} size={18} />
              </Pressable>
              {manual && (
                <>
                  <Text style={styles.body}>Dirección SM-DP+</Text>
                  <Text selectable translate={false}>
                    {profile.smdpAddress ?? "Todavía no disponible"}
                  </Text>
                  <Text style={styles.body}>Código de activación</Text>
                  <Text selectable>
                    {profile.activationCode ?? "Todavía no disponible"}
                  </Text>
                </>
              )}
            </Card>
          ) : (
            <>
              <View
                accessibilityRole="tablist"
                style={{
                  flexDirection: "row",
                  backgroundColor: "#E7EEF6",
                  padding: 4,
                  borderRadius: 16,
                  gap: 3,
                }}
              >
                {(
                  [
                    { id: "current", label: "Mis eSIM" },
                    { id: "history", label: "Historial" },
                    { id: "purchases", label: "Compras" },
                  ] as const
                ).map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: tab === item.id }}
                    onPress={() => setTab(item.id)}
                    style={{
                      flex: 1,
                      borderRadius: 12,
                      paddingVertical: 13,
                      alignItems: "center",
                      backgroundColor:
                        tab === item.id ? "white" : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "InterBold",
                        fontSize: 12,
                        color: tab === item.id ? colors.ink : colors.muted,
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {tab !== "purchases" && (
                <>
                  <View style={styles.row}>
                    <Text style={styles.heading}>
                      {tab === "current"
                        ? "Listas para acompañarte"
                        : "Tus viajes anteriores"}
                    </Text>
                    <Text style={styles.body}>{visible.length} eSIM</Text>
                  </View>
                  {visible.map((esim) => (
                    <EsimPass
                      key={esim.id}
                      esim={esim}
                      order={account?.orders.find(
                        (item) => item.id === esim.order_id,
                      )}
                      busy={busy}
                      onOpen={() => showProfile(esim.id)}
                    />
                  ))}
                  {!loading && account && visible.length === 0 && (
                    <Card style={{ alignItems: "center", paddingVertical: 26 }}>
                      <Image
                        source={require("../../assets/sim-traveler.png")}
                        resizeMode="contain"
                        style={{ width: 110, height: 130 }}
                      />
                      <Text style={styles.heading}>
                        {tab === "current"
                          ? "Prepara tu próximo viaje"
                          : "Aquí guardarás tus viajes"}
                      </Text>
                      <Text style={[styles.body, { textAlign: "center" }]}>
                        {tab === "current"
                          ? "Las eSIM de tu cuenta aparecerán aquí, listas para acompañarte."
                          : "Cuando una eSIM venza, podrás consultarla en este apartado."}
                      </Text>
                      {tab === "current" && (
                        <Button
                          title="Explorar destinos"
                          icon="earth-outline"
                          onPress={() => router.navigate("/destinations")}
                        />
                      )}
                    </Card>
                  )}
                </>
              )}
              {tab === "purchases" &&
                !loading &&
                account?.purchases.length === 0 && (
                  <Card>
                    <Text style={styles.heading}>
                      Todavía no tienes compras
                    </Text>
                    <Text style={styles.body}>
                      Aquí podrás seguir el estado de tus próximos pedidos.
                    </Text>
                  </Card>
                )}
            </>
          )}
          {!profile && tab === "purchases" && !!account?.purchases?.length && (
            <View style={{ gap: 12 }}>
              <Text style={styles.heading}>Tus compras</Text>
              {account.purchases.map((purchase) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Ver pedido ${purchase.id.slice(0, 8).toUpperCase()}`}
                  key={purchase.id}
                  onPress={() =>
                    router.push({
                      pathname: "/order/[id]",
                      params: { id: purchase.id },
                    })
                  }
                  style={({ pressed }) => ({
                    backgroundColor: pressed ? "#EAF2FF" : "white",
                    borderWidth: 1,
                    borderColor: colors.line,
                    borderRadius: 20,
                    padding: 18,
                    gap: 12,
                  })}
                >
                  <View style={styles.row}>
                    <View
                      style={{
                        backgroundColor: "#EDF4FF",
                        borderRadius: 12,
                        padding: 10,
                      }}
                    >
                      <Icon name="receipt-outline" size={20} />
                    </View>
                    <Text
                      style={{
                        fontFamily: "InterBold",
                        fontSize: 12,
                        color:
                          purchase.status === "paid" ? "#17805F" : colors.muted,
                      }}
                    >
                      {purchase.status === "paid"
                        ? "Pagado"
                        : purchase.status === "pending"
                          ? "Pendiente"
                          : "No completado"}
                    </Text>
                  </View>
                  <Text style={[styles.heading, { fontSize: 16 }]}>
                    Pedido {purchase.id.slice(0, 8).toUpperCase()} ·{" "}
                    {new Date(purchase.created_at).toLocaleDateString(language)}
                  </Text>
                  <View style={styles.row}>
                    <Text style={[styles.heading, { fontSize: 18 }]}>
                      {money(
                        purchase.payment_total ?? purchase.amount_total,
                        purchase.payment_currency ?? "USD",
                      )}
                      {!purchase.livemode ? " · Prueba" : ""}
                    </Text>
                    <Icon name="arrow-forward" size={20} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
          {!loading && !profile ? (
            <Button title="Actualizar mis eSIM" secondary onPress={reload} />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

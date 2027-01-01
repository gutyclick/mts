import { useEffect, useRef, useState } from "react";
import { Linking, ScrollView, Switch, View } from "react-native";
import { Pressable, Text, useLanguage } from "../language";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import {
  initStripe,
  initPaymentSheet,
  presentPaymentSheet,
  handleURLCallback,
} from "@stripe/stripe-react-native";
import { router } from "expo-router";
import { useSession } from "../session";
import { useCart } from "../cart";
import { APIError, request } from "../config";
import { Button, Card, colors, Icon, Loading, money, styles } from "../ui";
type Payment = {
  orderId: string;
  clientSecret: string;
  publicKey: string;
  mode: string;
  amount: number;
  paid?: boolean;
  processing?: boolean;
};
export default function CheckoutScreen() {
  const { language, t } = useLanguage();
  const { session, ready } = useSession();
  const cart = useCart();
  const [compatible, setCompatible] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<string | null>(null);
  const attemptCart = useRef<string | null>(null);
  const locked = useRef(false);
  useEffect(() => {
    const listener = Linking.addEventListener("url", ({ url }) => {
      void handleURLCallback(url);
    });
    void Linking.getInitialURL().then((url) => {
      if (url) void handleURLCallback(url);
    });
    return () => listener.remove();
  }, []);
  async function pay() {
    if (!session || !cart.quote || !compatible || !terms || locked.current)
      return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const cartKey = JSON.stringify(cart.lines);
      if (attemptCart.current !== cartKey) {
        attempt.current = null;
        attemptCart.current = cartKey;
      }
      const storageKey = `mytripsim.pending.${session.user.id}`;
      if (!attempt.current) {
        const saved = await AsyncStorage.getItem(storageKey)
          .then((value) => (value ? JSON.parse(value) : null))
          .catch(() => null);
        attempt.current =
          saved?.cartKey === cartKey && typeof saved.attemptId === "string"
            ? saved.attemptId
            : randomUUID();
      }
      const payment = await request<Payment>("checkout", session.access_token, {
        attemptId: attempt.current,
        lines: cart.lines,
        expectedTotal: cart.quote.total,
        compatible: true,
        terms: true,
        legalVersion: cart.quote.legalVersion,
      });
      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify({
          attemptId: attempt.current,
          orderId: payment.orderId,
          cartKey,
        }),
      );
      if (payment.paid || payment.processing) {
        router.replace({
          pathname: "/order/[id]",
          params: { id: payment.orderId },
        });
        return;
      }
      await initStripe({
        publishableKey: payment.publicKey,
        urlScheme: "mytripsim",
      });
      const initialized = await initPaymentSheet({
        merchantDisplayName: "MyTripSim",
        paymentIntentClientSecret: payment.clientSecret,
        defaultBillingDetails: { email: session.user.email },
        returnURL: "mytripsim://payment-return",
        allowsDelayedPaymentMethods: false,
        primaryButtonLabel: t(`Pagar ${money(payment.amount)}`),
        appearance: {
          colors: {
            primary: colors.blue,
            background: "#FFFFFF",
            componentBackground: "#F4F8FC",
            primaryText: colors.ink,
            secondaryText: colors.muted,
          },
          shapes: { borderRadius: 12 },
        },
      });
      if (initialized.error) throw new Error(initialized.error.message);
      const presented = await presentPaymentSheet();
      if (presented.error?.code === "Canceled") {
        setError("El pago no se completó. Puedes continuarlo cuando quieras.");
        return;
      }
      if (presented.error) throw new Error(presented.error.message);
      router.replace({
        pathname: "/order/[id]",
        params: { id: payment.orderId },
      });
    } catch (failure) {
      if (failure instanceof APIError && failure.code === "checkout_expired") {
        attempt.current = null;
        await AsyncStorage.removeItem(
          `mytripsim.pending.${session.user.id}`,
        ).catch(() => {});
      }
      setError(
        failure instanceof Error
          ? failure.message
          : "No pudimos iniciar el pago.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  if (!ready) return <Loading />;
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.eyebrow}>A UN PASO DE TU VIAJE</Text>
      <Text style={styles.title}>Finaliza tu compra</Text>
      {!session ? (
        <Card>
          <Icon name="person-circle-outline" size={40} />
          <Text style={styles.heading}>Conecta tu compra a tu cuenta</Text>
          <Text style={styles.body}>
            Inicia sesión o crea tu cuenta para recibir y gestionar tu eSIM
            desde la app.
          </Text>
          <Button
            title="Acceder o crear cuenta"
            onPress={() => router.push("/account")}
          />
        </Card>
      ) : !cart.lines.length ? (
        <Card>
          <Text style={styles.body}>Tu carrito está vacío.</Text>
          <Button
            title="Explorar destinos"
            onPress={() => router.navigate("/destinations")}
          />
        </Card>
      ) : (
        <>
          {cart.loading && <Loading />}
          {cart.error ? (
            <Card>
              <Text style={styles.body}>{cart.error}</Text>
              <Button title="Actualizar carrito" onPress={cart.refresh} />
            </Card>
          ) : null}
          {cart.quote && (
            <>
              <Card>
                <Text style={styles.heading}>Resumen del viaje</Text>
                {cart.quote.items.map((item) => (
                  <View key={item.planId} style={styles.row}>
                    <Text style={[styles.body, { flex: 1 }]}>
                      {item.quantity} × {item.name[language]}
                      {"\n"}
                      {item.dataGb} GB · {item.days} días
                    </Text>
                    <Text
                      style={{ fontFamily: "InterBold", color: colors.ink }}
                    >
                      {money(item.retailPriceCents * item.quantity)}
                    </Text>
                  </View>
                ))}
                <View
                  style={[
                    styles.row,
                    {
                      borderTopWidth: 1,
                      borderColor: colors.line,
                      paddingTop: 14,
                    },
                  ]}
                >
                  <Text style={styles.heading}>Total USD</Text>
                  <Text style={[styles.heading, { color: colors.blue }]}>
                    {money(cart.quote.total)}
                  </Text>
                </View>
                <Text style={[styles.body, { fontSize: 12 }]}>
                  Entrega a {session.user.email}
                </Text>
              </Card>
              <Card>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <Switch
                    accessibilityLabel={t("Confirmar compatibilidad")}
                    value={compatible}
                    onValueChange={setCompatible}
                    trackColor={{ true: colors.blue }}
                  />
                  <Text style={[styles.body, { flex: 1 }]}>
                    Confirmo que mi teléfono admite eSIM y está desbloqueado.
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <Switch
                    accessibilityLabel={t("Aceptar términos")}
                    value={terms}
                    onValueChange={setTerms}
                    trackColor={{ true: colors.blue }}
                  />
                  <Text style={[styles.body, { flex: 1 }]}>
                    Acepto los términos y la política de reembolsos de esta
                    compra.
                  </Text>
                </View>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}
                >
                  {(
                    [
                      ["terms", "Términos"],
                      ["refunds", "Reembolsos"],
                      ["privacy", "Privacidad"],
                    ] as const
                  ).map(([key, label]) => (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: "/legal/[key]",
                          params: { key },
                        })
                      }
                      style={{ paddingVertical: 8 }}
                    >
                      <Text
                        style={{
                          color: colors.blue,
                          fontFamily: "InterBold",
                          fontSize: 12,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </Card>
              {cart.quote.payments.mode === "test" && (
                <Text style={styles.body}>
                  Modo de prueba: este pago no genera una eSIM real.
                </Text>
              )}
              {!cart.quote.payments.enabled && (
                <Card>
                  <Text style={styles.body}>
                    Estamos preparando las compras desde la app. El pago estará
                    disponible cuando se complete la configuración del servicio.
                  </Text>
                </Card>
              )}
              {error ? (
                <Text
                  accessibilityRole="alert"
                  style={[styles.body, { color: "#B42318" }]}
                >
                  {error}
                </Text>
              ) : null}
              <Button
                title={
                  busy ? "Preparando pago…" : `Pagar ${money(cart.quote.total)}`
                }
                icon="lock-closed-outline"
                disabled={
                  busy || !compatible || !terms || !cart.quote.payments.enabled
                }
                onPress={pay}
              />
              <Text
                style={[styles.body, { textAlign: "center", fontSize: 12 }]}
              >
                Pago cifrado con Stripe. Los datos de tu tarjeta no pasan por
                MyTripSim.
              </Text>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

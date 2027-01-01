import { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { Text, useLanguage } from "../language";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSession } from "../session";
import { useCart } from "../cart";
import { request } from "../config";
import {
  Button,
  Card,
  colors,
  Failure,
  Icon,
  Loading,
  money,
  styles,
} from "../ui";
type Result = {
  order: {
    id: string;
    status: string;
    livemode: boolean;
    payment_total: number | null;
    payment_currency: string | null;
    amount_total: number;
  };
  delivery: { state: string }[];
};
export default function OrderScreen({ id }: { id: string }) {
  useLanguage();
  const { session } = useSession();
  const cart = useCart();
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const token = session?.access_token;
  const owner = session?.user.id;
  const currentCart = useRef(cart);
  useEffect(() => {
    currentCart.current = cart;
  }, [cart]);
  useEffect(() => {
    if (!token) return;
    let alive = true,
      attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      try {
        const value = await request<Result>(`orders/${id}`, token);
        if (!alive) return;
        setData(value);
        setError("");
        if (value.order.status === "paid" && owner) {
          const key = `mytripsim.pending.${owner}`;
          const pending = await AsyncStorage.getItem(key)
            .then((raw) => (raw ? JSON.parse(raw) : null))
            .catch(() => null);
          if (alive && pending?.orderId === id) {
            // Never clear a different cart that the traveler started later.
            if (pending.cartKey === JSON.stringify(currentCart.current.lines))
              currentCart.current.clear();
            await AsyncStorage.removeItem(key);
          }
        }
        const preparing =
          value.order.livemode &&
          (value.delivery.length === 0 ||
            value.delivery.some((item) =>
              ["queued", "provider_pending", "ready"].includes(item.state),
            ));
        if (
          alive &&
          attempts++ < 60 &&
          (value.order.status === "pending" ||
            (value.order.status === "paid" && preparing))
        )
          timer = setTimeout(load, 5000);
      } catch (failure) {
        if (alive)
          setError(
            failure instanceof Error
              ? failure.message
              : "No se pudo consultar el pedido.",
          );
      }
    }
    void load();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        if (timer) clearTimeout(timer);
        void load();
      }
    });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      listener.remove();
    };
  }, [id, token, owner, revision]);
  const paid = data?.order.status === "paid";
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.eyebrow}>TU PRÓXIMO VIAJE</Text>
      <Text style={styles.title}>{paid ? "Pago confirmado" : "Tu pedido"}</Text>
      {!session ? (
        <Button
          title="Iniciar sesión"
          onPress={() => router.navigate("/account")}
        />
      ) : (
        <>
          {!data && !error && <Loading />}
          {error && (
            <Failure
              message={error}
              retry={() => setRevision((value) => value + 1)}
            />
          )}
          {data && (
            <Card>
              <View
                style={{ alignItems: "center", paddingVertical: 12, gap: 12 }}
              >
                <Icon
                  name={
                    paid
                      ? "checkmark-circle"
                      : data.order.status === "pending"
                        ? "time-outline"
                        : "alert-circle-outline"
                  }
                  size={58}
                  color={paid ? "#159455" : colors.blue}
                />
                <Text style={styles.heading}>
                  {paid
                    ? "Tu compra está confirmada"
                    : data.order.status === "pending"
                      ? "Comprobando el pago"
                      : "El pago no se completó"}
                </Text>
                <Text style={[styles.body, { textAlign: "center" }]}>
                  {paid
                    ? data.order.livemode
                      ? "Estamos preparando tu eSIM. Aparecerá en Mis TripSim cuando esté lista."
                      : "Compra de prueba confirmada. No se emitirá una eSIM real."
                    : "El estado se verifica con el servidor. Puedes actualizarlo o volver a Mis TripSim."}
                </Text>
              </View>
              <Text style={styles.body}>
                Pedido {id.slice(0, 8).toUpperCase()}
              </Text>
              <Text style={styles.heading}>
                {money(
                  data.order.payment_total ?? data.order.amount_total,
                  data.order.payment_currency ?? "USD",
                )}
              </Text>
              <Button
                title="Ir a Mis TripSim"
                icon="albums-outline"
                onPress={() => router.navigate("/trips")}
              />
              <Button
                title="Actualizar estado"
                secondary
                onPress={() => setRevision((value) => value + 1)}
              />
            </Card>
          )}
          <Button
            title="Necesito ayuda con mi pedido"
            secondary
            icon="chatbubble-ellipses-outline"
            onPress={() => router.push("/help")}
          />
        </>
      )}
    </ScrollView>
  );
}

import { ScrollView, View } from "react-native";
import { Pressable, Text, useLanguage } from "../language";
import { router } from "expo-router";
import { useCart } from "../cart";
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
export default function CartScreen() {
  const { language } = useLanguage();
  const cart = useCart();
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.eyebrow}>PREPARA TU PRÓXIMO VIAJE</Text>
      <Text style={styles.title}>Tu carrito</Text>
      {!cart.lines.length ? (
        <Card>
          <Icon name="bag-outline" size={40} />
          <Text style={styles.heading}>Tu viaje empieza con un destino</Text>
          <Text style={styles.body}>
            Añade tus planes y lleva tu conexión contigo.
          </Text>
          <Button
            title="Explorar destinos"
            icon="earth-outline"
            onPress={() => router.navigate("/destinations")}
          />
        </Card>
      ) : (
        <>
          {cart.loading && <Loading />}
          {cart.error && <Failure message={cart.error} retry={cart.refresh} />}
          {cart.quote?.items.map((item) => (
            <Card key={item.planId}>
              <View style={styles.row}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.heading}>{item.name[language]}</Text>
                  <Text style={styles.body}>
                    {item.dataGb} GB · {item.days} días
                  </Text>
                </View>
                <Text style={[styles.heading, { color: colors.blue }]}>
                  {money(item.retailPriceCents * item.quantity)}
                </Text>
              </View>
              <View style={styles.row}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 16,
                  }}
                >
                  {([-1, 1] as const).map((direction) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        direction === 1
                          ? "Añadir una unidad"
                          : "Quitar una unidad"
                      }
                      key={direction}
                      onPress={() =>
                        cart.quantity(item.planId, item.quantity + direction)
                      }
                      style={{
                        padding: 10,
                        backgroundColor: colors.paper,
                        borderRadius: 10,
                      }}
                    >
                      <Icon
                        name={direction === 1 ? "add" : "remove"}
                        size={19}
                      />
                    </Pressable>
                  ))}
                  <Text style={[styles.heading, { fontSize: 16 }]}>
                    {item.quantity}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Eliminar plan"
                  onPress={() => cart.quantity(item.planId, 0)}
                  style={{ padding: 10 }}
                >
                  <Icon name="trash-outline" color="#B42318" size={20} />
                </Pressable>
              </View>
            </Card>
          ))}
          {cart.error &&
            cart.lines.map((line) => (
              <Card key={line.planId}>
                <Text style={styles.body}>
                  {line.destination} · {line.planId}
                </Text>
                <Button
                  title="Quitar este plan"
                  secondary
                  onPress={() => cart.quantity(line.planId, 0)}
                />
              </Card>
            ))}
          {!!cart.quote?.items.length && (
            <Card>
              <View style={styles.row}>
                <Text style={styles.heading}>Total</Text>
                <Text
                  style={[styles.heading, { color: colors.blue, fontSize: 25 }]}
                >
                  {money(cart.quote.total)}
                </Text>
              </View>
              <Text style={styles.body}>
                USD · sin cargos añadidos en el siguiente paso.
              </Text>
              <Button
                title="Continuar al pago"
                icon="lock-closed-outline"
                disabled={cart.loading}
                onPress={() => router.push("/checkout")}
              />
              <Button
                title="Seguir explorando"
                secondary
                onPress={() => router.navigate("/destinations")}
              />
            </Card>
          )}
        </>
      )}
    </ScrollView>
  );
}

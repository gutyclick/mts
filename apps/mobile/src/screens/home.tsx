import { Image, ScrollView, View } from "react-native";
import { Pressable, Text, useLanguage } from "../language";
import { router } from "expo-router";
import { DestinationArt, useCatalog } from "../catalog";
import { Button, Card, colors, Failure, Icon, Loading, styles } from "../ui";

export default function HomeScreen() {
  const { language } = useLanguage();
  const { data, error, retry } = useCatalog();
  const popular =
    data?.popular.flatMap((slug) =>
      data.destinations.filter((item) => item.slug === slug),
    ) ?? [];
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: 12 }]}>
      <View
        style={{
          borderRadius: 28,
          backgroundColor: "#102B50",
          padding: 24,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            gap: 8,
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <Icon name="airplane" size={16} color="#FFAB70" />
          <Text
            style={[
              styles.eyebrow,
              { color: "#B8D4FA", fontSize: 10, letterSpacing: 1.6 },
            ]}
          >
            EL MUNDO TE ESPERA
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1, gap: 12 }}>
            <Text
              style={[
                styles.title,
                { fontSize: 34, lineHeight: 40, color: "white" },
              ]}
            >
              Más viaje.{"\n"}
              <Text style={{ color: "#FFAB70" }}>Más conexión.</Text>
            </Text>
            <Text style={[styles.body, { color: "#C4D7F0", fontSize: 13 }]}>
              Tu destino cambia. Tu conexión te acompaña.
            </Text>
          </View>
          <Image
            source={require("../../assets/sim-traveler.png")}
            style={{
              width: 106,
              height: 165,
              marginRight: -18,
              transform: [{ rotate: "8deg" }],
            }}
            resizeMode="contain"
          />
        </View>
        <Pressable
          onPress={() => router.navigate("/destinations")}
          accessibilityRole="button"
          accessibilityLabel="Buscar destino"
          style={{
            flexDirection: "row",
            gap: 12,
            padding: 17,
            backgroundColor: "white",
            borderRadius: 18,
            marginTop: 20,
            borderWidth: 1,
            borderColor: "#D7E5F2",
          }}
        >
          <Icon name="search-outline" />
          <Text style={[styles.body, { flex: 1, color: colors.ink }]}>
            ¿A dónde viajas?
          </Text>
          <Icon name="arrow-forward" size={20} />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate("/trips")}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          padding: 16,
          backgroundColor: pressed ? "#EAF2FF" : "white",
          borderRadius: 20,
          borderWidth: 1,
          borderColor: colors.line,
        })}
      >
        <View
          style={{ backgroundColor: "#EAF2FF", borderRadius: 14, padding: 11 }}
        >
          <Icon name="wallet-outline" />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.heading, { fontSize: 15 }]}>
            Tu billetera de viaje
          </Text>
          <Text style={[styles.body, { fontSize: 12 }]}>
            Tus eSIM e instalación, siempre a mano
          </Text>
        </View>
        <Icon name="arrow-forward" size={19} />
      </Pressable>
      <View style={styles.row}>
        <View style={{ gap: 5 }}>
          <Text style={[styles.eyebrow, { fontSize: 10 }]}>
            INSPIRA TU PRÓXIMA ESCAPADA
          </Text>
          <Text style={styles.heading}>Destinos populares</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate("/destinations")}
          style={{ paddingVertical: 10 }}
        >
          <Text
            style={{
              color: colors.blue,
              fontFamily: "InterBold",
              fontSize: 13,
            }}
          >
            Ver todos
          </Text>
        </Pressable>
      </View>
      {!data && !error && <Loading />}
      {error && <Failure message={error} retry={retry} />}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {popular.map((destination) => (
          <Pressable
            key={destination.slug}
            accessibilityRole="button"
            accessibilityLabel={`Ver planes para ${destination.name[language]}`}
            onPress={() =>
              router.push({
                pathname: "/destination/[slug]",
                params: { slug: destination.slug },
              })
            }
            style={{
              width: "48%",
              backgroundColor: "white",
              borderRadius: 22,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <DestinationArt
              destination={destination}
              style={{ width: "100%", height: 138 }}
            />
            <View style={{ padding: 13, gap: 5 }}>
              <Text style={[styles.heading, { fontSize: 16 }]}>
                {destination.name[language]}
              </Text>
              <View style={styles.row}>
                <Text style={[styles.body, { fontSize: 12 }]}>Ver planes</Text>
                <Icon name="arrow-forward" size={17} />
              </View>
            </View>
          </Pressable>
        ))}
      </View>
      <Card
        style={{
          backgroundColor: "#FFF4EB",
          borderColor: "#FFE0C9",
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <View style={{ flex: 1, gap: 8 }}>
          <Text style={styles.heading}>Viaja a tu ritmo</Text>
          <Text style={styles.body}>
            Elige tu destino, compra tu plan e instala tu eSIM desde aquí.
          </Text>
          <Button
            title="Cómo funciona"
            secondary
            icon="sparkles-outline"
            onPress={() => router.push("/help")}
          />
        </View>
        <Image
          source={require("../../assets/sim-help.png")}
          resizeMode="contain"
          style={{ width: 90, height: 130 }}
        />
      </Card>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {(
          [
            {
              icon: "shield-checkmark-outline",
              title: "Pago seguro",
              text: "Protegido por Stripe",
            },
            {
              icon: "flash-outline",
              title: "Todo en tu app",
              text: "Tus eSIM siempre contigo",
            },
          ] as const
        ).map((item) => (
          <View key={item.title} style={{ flex: 1, padding: 14, gap: 8 }}>
            <Icon name={item.icon} />
            <Text style={[styles.heading, { fontSize: 14 }]}>{item.title}</Text>
            <Text style={[styles.body, { fontSize: 12 }]}>{item.text}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

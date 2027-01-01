import { Image, KeyboardAvoidingView, Platform, View } from "react-native";
import { Pressable, Text, LanguageProvider } from "./language";
import { router, Stack, usePathname } from "expo-router";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SessionProvider } from "./session";
import { CartProvider, useCart } from "./cart";
import { colors, Icon, Loading, type IconName } from "./ui";

function Chrome() {
  const path = usePathname();
  const { count } = useCart();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
      <StatusBar style="dark" />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 20,
          paddingVertical: 6,
          borderBottomWidth: 0,
          borderColor: colors.line,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ir al inicio"
          onPress={() => router.navigate("/")}
        >
          <Image
            source={require("../assets/logo.png")}
            resizeMode="contain"
            style={{ width: 128, height: 34 }}
          />
        </Pressable>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Centro de ayuda"
            onPress={() => router.push("/help")}
            style={{
              padding: 11,
              backgroundColor: "#F1F6FC",
              borderRadius: 16,
            }}
          >
            <Icon name="help-circle-outline" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Carrito, ${count} planes`}
            onPress={() => router.push("/cart")}
            style={{
              padding: 11,
              backgroundColor: "#F1F6FC",
              borderRadius: 16,
            }}
          >
            <Icon name="bag-outline" />
            {count > 0 && (
              <View
                style={{
                  position: "absolute",
                  right: 1,
                  top: 1,
                  borderRadius: 10,
                  backgroundColor: colors.orange,
                  minWidth: 18,
                  height: 18,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontFamily: "InterBold",
                    color: colors.ink,
                  }}
                >
                  {count}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.paper }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
          }}
        />
      </KeyboardAvoidingView>
      <View
        style={{
          flexDirection: "row",
          borderTopWidth: 1,
          borderColor: colors.line,
          backgroundColor: "white",
          paddingTop: 5,
        }}
      >
        {(
          [
            {
              path: "/",
              title: "Inicio",
              icon: "home-outline",
              active: "home",
            },
            {
              path: "/destinations",
              title: "Destinos",
              icon: "earth-outline",
              active: "earth",
            },
            {
              path: "/trips",
              title: "Mis TripSim",
              icon: "wallet-outline",
              active: "wallet",
            },
            {
              path: "/account",
              title: "Cuenta",
              icon: "person-outline",
              active: "person",
            },
          ] as const
        ).map((tab) => {
          const selected =
            path === tab.path ||
            (tab.path === "/destinations" &&
              path.startsWith("/destination/")) ||
            (tab.path === "/account" && path === "/settings");
          return (
            <Pressable
              key={tab.path}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => router.navigate(tab.path)}
              style={{
                flex: 1,
                alignItems: "center",
                paddingVertical: 10,
                gap: 5,
              }}
            >
              <View
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 4,
                  borderRadius: 20,
                  backgroundColor: "transparent",
                }}
              >
                <Icon
                  name={(selected ? tab.active : tab.icon) as IconName}
                  color={selected ? colors.blue : colors.muted}
                />
              </View>
              <Text
                style={{
                  fontFamily: "InterBold",
                  fontSize: 10,
                  color: selected ? colors.blue : colors.muted,
                }}
              >
                {tab.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}
export default function AppShell() {
  const [loaded, error] = useFonts({
    InterRegular: Inter_400Regular,
    InterSemiBold: Inter_600SemiBold,
    InterBold: Inter_700Bold,
    JakartaBold: PlusJakartaSans_700Bold,
    JakartaExtraBold: PlusJakartaSans_800ExtraBold,
    ...Ionicons.font,
  });
  if (!loaded && !error) return <Loading />;
  return (
    <LanguageProvider>
      <SessionProvider>
        <CartProvider>
          <SafeAreaProvider>
            <Chrome />
          </SafeAreaProvider>
        </CartProvider>
      </SessionProvider>
    </LanguageProvider>
  );
}

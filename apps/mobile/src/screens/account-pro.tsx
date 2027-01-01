import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { Alert, Pressable, Text, TextInput, useLanguage } from "../language";
import { router } from "expo-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../auth";
import { request } from "../config";
import { Button, Card, colors, Icon, Loading, styles } from "../ui";
type Mode =
  "signin" | "signup" | "verify" | "recover" | "recovery-code" | "reset";
type Wallet = {
  configured: boolean;
  wallet: {
    availableCoins: number;
    pendingCoins: number;
    level: { name: string };
    nextLevel: { name: string } | null;
  };
};
export function AccountScreen({
  session,
  ready,
}: {
  session: Session | null;
  ready: boolean;
}) {
  const { language } = useLanguage();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [wallet, setWallet] = useState<(Wallet & { owner: string }) | null>(
    null,
  );
  const token = session?.access_token;
  const owner = session?.user.id;
  useEffect(() => {
    if (!token || !owner) return;
    let alive = true;
    request<Wallet>("wallet", token)
      .then((value) => {
        if (alive) setWallet({ ...value, owner });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [token, owner]);
  function changeMode(value: Mode) {
    setMode(value);
    setError("");
    setNotice("");
    setPassword("");
    setCode("");
  }
  async function submit() {
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signin") {
        const result = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (result.error) throw result.error;
        setPassword("");
      } else if (mode === "signup") {
        if (password.length < 10) throw new Error("password");
        const result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { locale: language, full_name: name.trim() } },
        });
        if (result.error) throw result.error;
        setPassword("");
        setMode("verify");
        setNotice(
          "Revisa tu correo e introduce el código de confirmación. También puedes confirmar con el enlace del correo y después iniciar sesión aquí.",
        );
      } else if (mode === "verify" || mode === "recovery-code") {
        const result = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: code.trim(),
          type: mode === "verify" ? "signup" : "recovery",
        });
        if (result.error) throw result.error;
        setCode("");
        setMode(mode === "recovery-code" ? "reset" : "signin");
      } else if (mode === "recover") {
        const result = await supabase.auth.resetPasswordForEmail(email.trim());
        if (result.error) throw result.error;
        setMode("recovery-code");
        setNotice(
          "Si el correo corresponde a una cuenta, recibirás instrucciones y un código para recuperar el acceso.",
        );
      } else if (mode === "reset") {
        if (password.length < 10) throw new Error("password");
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        setPassword("");
        setMode("signin");
        setNotice("Tu contraseña se actualizó.");
      }
    } catch {
      setError(
        mode === "signin"
          ? "No pudimos iniciar sesión. Revisa tu correo y contraseña."
          : mode === "verify" || mode === "recovery-code"
            ? "El código no es válido o ha vencido. Revisa el correo más reciente."
            : mode === "reset" || mode === "signup"
              ? "No pudimos guardar los datos. Usa una contraseña de al menos 10 caracteres e inténtalo de nuevo."
              : "No pudimos enviar las instrucciones. Espera un momento e inténtalo de nuevo.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    if (!supabase || busy) return;
    setBusy(true);
    try {
      const result = await supabase.auth.signOut({ scope: "local" });
      if (result.error) throw result.error;
      setWallet(null);
      setName("");
      setEmail("");
    } catch {
      Alert.alert("Cuenta", "No pudimos cerrar la sesión. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  const profile = session && mode !== "reset" && mode !== "recovery-code";
  if (!ready) return <Loading />;
  const titles: Record<Mode, string> = {
    signin: "Bienvenido de nuevo",
    signup: "Tu próxima aventura empieza aquí",
    verify: "Confirma tu correo",
    recover: "Recupera tu cuenta",
    "recovery-code": "Comprueba tu correo",
    reset: "Elige tu nueva contraseña",
  };
  const labels: Record<Mode, string> = {
    signin: "Iniciar sesión",
    signup: "Crear mi cuenta",
    verify: "Confirmar correo",
    recover: "Enviar instrucciones",
    "recovery-code": "Verificar código",
    reset: "Guardar contraseña",
  };
  return (
    <View style={{ gap: 18 }}>
      <Text style={styles.eyebrow}>TU COMPAÑERO DE VIAJE</Text>
      <View style={styles.row}>
        <Text style={[styles.title, { flex: 1 }]}>
          {profile ? "Mi cuenta" : titles[mode]}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajustes"
          onPress={() => router.push("/settings")}
          style={{ padding: 12 }}
        >
          <Icon name="settings-outline" />
        </Pressable>
      </View>
      {profile ? (
        <>
          <Card>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            >
              <Image
                source={require("../../assets/sim-welcome.png")}
                resizeMode="contain"
                style={{ width: 75, height: 90 }}
              />
              <View style={{ flex: 1, gap: 6 }}>
                <Text
                  translate={!session.user.user_metadata?.full_name}
                  style={styles.heading}
                >
                  {session.user.user_metadata?.full_name || "¡Hola, viajero!"}
                </Text>
                <Text translate={false} style={styles.body}>
                  {session.user.email}
                </Text>
              </View>
            </View>
          </Card>
          {wallet?.owner === session.user.id && wallet.configured && (
            <Card
              style={{ backgroundColor: "#FFF4EB", borderColor: "#FFE0C9" }}
            >
              <View style={styles.row}>
                <View style={{ gap: 8, flex: 1 }}>
                  <Text style={styles.eyebrow}>TUS SIMCOINS</Text>
                  <Text style={styles.title}>
                    {wallet.wallet.availableCoins}
                  </Text>
                  <Text style={styles.body}>
                    Nivel {wallet.wallet.level.name}
                  </Text>
                  <Text style={[styles.body, { fontSize: 12 }]}>
                    {wallet.wallet.pendingCoins} pendientes de liberar
                  </Text>
                </View>
                <Image
                  source={require("../../assets/simcoins.png")}
                  resizeMode="contain"
                  style={{ width: 105, height: 105 }}
                />
              </View>
            </Card>
          )}
          <Button
            title="Mis eSIM y compras"
            icon="albums-outline"
            onPress={() => router.navigate("/trips")}
          />
          <Button
            title="Hablar con soporte"
            secondary
            icon="chatbubble-ellipses-outline"
            onPress={() => router.push("/help")}
          />
          <Button
            title="Cambiar contraseña"
            secondary
            icon="key-outline"
            onPress={() => changeMode("reset")}
          />
          <Button
            title={busy ? "Cerrando sesión…" : "Cerrar sesión"}
            secondary
            icon="log-out-outline"
            disabled={busy}
            onPress={logout}
          />
        </>
      ) : (
        <>
          <Card>
            <Text style={styles.body}>
              {mode === "signin"
                ? "Usa la misma cuenta de MyTripSim para comprar y gestionar tus eSIM."
                : mode === "signup"
                  ? "Compra, instala y gestiona tus viajes desde tu cuenta."
                  : mode === "verify" || mode === "recovery-code"
                    ? "Introduce el código que recibiste por correo."
                    : mode === "recover"
                      ? "Te enviaremos instrucciones para recuperar el acceso."
                      : "Usa al menos 10 caracteres para proteger tu cuenta."}
            </Text>
            {mode === "signup" && (
              <TextInput
                accessibilityLabel="Tu nombre"
                value={name}
                onChangeText={setName}
                placeholder="Tu nombre"
                autoComplete="name"
                style={styles.input}
              />
            )}
            {mode !== "reset" && (
              <TextInput
                accessibilityLabel="Correo electrónico"
                value={email}
                onChangeText={setEmail}
                editable={mode !== "verify" && mode !== "recovery-code"}
                placeholder="Correo electrónico"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                style={styles.input}
              />
            )}
            {(["signin", "signup", "reset"] as Mode[]).includes(mode) && (
              <TextInput
                accessibilityLabel={
                  mode === "reset" ? "Nueva contraseña" : "Contraseña"
                }
                value={password}
                onChangeText={setPassword}
                placeholder={
                  mode === "reset" ? "Nueva contraseña" : "Contraseña"
                }
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                style={styles.input}
              />
            )}
            {(mode === "verify" || mode === "recovery-code") && (
              <TextInput
                accessibilityLabel="Código del correo"
                value={code}
                onChangeText={setCode}
                placeholder="Código de verificación"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                style={styles.input}
                maxLength={10}
              />
            )}
            {!!notice && (
              <Text accessibilityRole="alert" style={styles.body}>
                {notice}
              </Text>
            )}
            {!!error && (
              <Text
                accessibilityRole="alert"
                style={[styles.body, { color: "#B42318" }]}
              >
                {error}
              </Text>
            )}
            <Button
              title={busy ? "Un momento…" : labels[mode]}
              icon="arrow-forward"
              disabled={
                !supabase || busy || (mode !== "reset" && !email.trim())
              }
              onPress={submit}
            />
            {mode === "signin" ? (
              <>
                <Button
                  title="Crear cuenta"
                  secondary
                  onPress={() => changeMode("signup")}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => changeMode("recover")}
                  style={{ padding: 12 }}
                >
                  <Text
                    style={{
                      color: colors.blue,
                      textAlign: "center",
                      fontFamily: "InterBold",
                      fontSize: 13,
                    }}
                  >
                    Olvidé mi contraseña
                  </Text>
                </Pressable>
              </>
            ) : (
              <Button
                title="Volver a iniciar sesión"
                secondary
                onPress={() => changeMode("signin")}
              />
            )}
          </Card>
        </>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20 }}>
        {(
          [
            ["privacy", "Privacidad"],
            ["terms", "Términos"],
            ["refunds", "Reembolsos"],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: "/legal/[key]", params: { key } })
            }
            style={{ paddingVertical: 12 }}
          >
            <Text
              style={{
                color: colors.muted,
                fontFamily: "InterRegular",
                fontSize: 12,
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

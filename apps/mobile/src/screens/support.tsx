import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { Alert, Pressable, Text, TextInput, useLanguage } from "../language";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useSession } from "../session";
import { request } from "../config";
import { Button, Card, colors, Icon, Loading, styles } from "../ui";
type Message = {
  id: string;
  author: string;
  body: string;
  citations?: { title?: string; href?: string }[];
};
type Detail = { thread: { id: string; status: string }; messages: Message[] };
type Threads = {
  threads: {
    id: string;
    subject: string;
    status: string;
    updated_at: string;
  }[];
};
export default function SupportScreen() {
  const { language, t } = useLanguage();
  const { session, ready } = useSession();
  const token = session?.access_token;
  const [threads, setThreads] = useState<Threads["threads"]>([]),
    [detail, setDetail] = useState<Detail | null>(null),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const retryId = useRef<{ body: string; id: string } | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!token) return;
    let current = true;
    request<Threads>("support", token)
      .then((value) => {
        if (current) setThreads(value.threads);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [token]);
  async function open(id: string) {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      const value = await request<Detail>(`support?id=${id}`, token);
      if (alive.current) setDetail(value);
    } catch {
      if (alive.current) setError("No pudimos abrir la conversación.");
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function send() {
    if (!token || busy || !draft.trim()) return;
    setBusy(true);
    setError("");
    const body = draft.trim();
    const requestId =
      retryId.current?.body === body ? retryId.current.id : randomUUID();
    retryId.current = { body, id: requestId };
    try {
      const value =
        detail && detail.thread.status !== "chat"
          ? {
              threadId: (
                await request<{ id: string }>("tickets", token, {
                  action: "reply",
                  requestId,
                  threadId: detail.thread.id,
                  body,
                })
              ).id,
            }
          : await request<{ threadId: string }>("support", token, {
              requestId,
              ...(detail ? { threadId: detail.thread.id } : {}),
              message: body,
              locale: language,
              language,
            });
      const refreshed = await request<Detail>(
        `support?id=${value.threadId}`,
        token,
      );
      if (alive.current) {
        setDetail(refreshed);
        setDraft("");
        retryId.current = null;
      }
    } catch (failure) {
      if (alive.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "No pudimos enviar el mensaje.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function escalate() {
    if (!token || !detail || busy) return;
    setBusy(true);
    try {
      const last =
        detail.messages.filter((message) => message.author === "user").at(-1)
          ?.body ?? t("Necesito ayuda con mi viaje");
      await request("tickets", token, {
        action: "create",
        requestId: randomUUID(),
        threadId: detail.thread.id,
        subject: t("Ayuda desde la app MyTripSim"),
        body: last,
        language,
      });
      if (alive.current) {
        Alert.alert(
          "Solicitud enviada",
          "Nuestro equipo continuará la atención en esta conversación.",
        );
        const refreshed = await request<Detail>(
          `support?id=${detail.thread.id}`,
          token,
        );
        if (alive.current) setDetail(refreshed);
      }
    } catch {
      if (alive.current)
        setError(
          "No pudimos enviar la solicitud al equipo. Inténtalo de nuevo.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  if (!ready) return <Loading />;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
    >
      <Text style={styles.eyebrow}>ESTAMOS PARA AYUDARTE</Text>
      <Text style={styles.title}>Soporte MyTripSim</Text>
      {!session ? (
        <Card>
          <Text style={styles.body}>
            Accede a tu cuenta para continuar tus consultas y recibir ayuda con
            tus compras.
          </Text>
          <Button
            title="Iniciar sesión"
            onPress={() => router.navigate("/account")}
          />
        </Card>
      ) : (
        <>
          {!detail && (
            <>
              <Card>
                <Icon name="chatbubble-ellipses-outline" size={38} />
                <Text style={styles.heading}>¿En qué podemos ayudarte?</Text>
                <Text style={styles.body}>
                  Cuéntanos tu duda sobre planes, pagos o instalación. No
                  compartas datos de tu tarjeta ni códigos de tu eSIM.
                </Text>
              </Card>
              {threads.map((thread) => (
                <Pressable
                  key={thread.id}
                  accessibilityRole="button"
                  onPress={() => open(thread.id)}
                  style={{
                    padding: 16,
                    backgroundColor: "white",
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.line,
                  }}
                >
                  <Text translate={false} style={styles.heading}>
                    {thread.subject}
                  </Text>
                  <Text style={styles.body}>Continuar consulta</Text>
                </Pressable>
              ))}
            </>
          )}
          {detail?.messages.map((message) => (
            <View
              key={message.id}
              style={{
                alignSelf:
                  message.author === "user" ? "flex-end" : "flex-start",
                maxWidth: "94%",
                backgroundColor:
                  message.author === "user" ? "#E3EEFF" : "white",
                borderWidth: 1,
                borderColor: colors.line,
                padding: 16,
                borderRadius: 16,
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontFamily: "InterBold",
                  fontSize: 11,
                  color: colors.blue,
                }}
              >
                {message.author === "user"
                  ? "Tú"
                  : message.author === "assistant"
                    ? "Asistente MyTripSim"
                    : "Equipo MyTripSim"}
              </Text>
              <Text
                translate={false}
                selectable
                style={[styles.body, { color: colors.ink }]}
              >
                {message.body}
              </Text>
            </View>
          ))}
          {busy && <Loading />}
          {!!error && (
            <Text
              accessibilityRole="alert"
              style={[styles.body, { color: "#B42318" }]}
            >
              {error}
            </Text>
          )}
          {(!detail ||
            detail.thread.status === "chat" ||
            detail.thread.status === "open" ||
            detail.thread.status === "waiting_customer") && (
            <Card>
              <TextInput
                accessibilityLabel="Tu mensaje"
                value={draft}
                onChangeText={setDraft}
                multiline
                maxLength={3000}
                placeholder="Escribe tu consulta…"
                style={[
                  styles.input,
                  { minHeight: 100, textAlignVertical: "top" },
                ]}
              />
              <Button
                title={busy ? "Enviando…" : "Enviar mensaje"}
                icon="send-outline"
                disabled={busy || !draft.trim()}
                onPress={send}
              />
            </Card>
          )}
          {detail && (
            <>
              <Button
                title="Consultar con el equipo"
                icon="people-outline"
                secondary
                disabled={busy || detail.thread.status !== "chat"}
                onPress={escalate}
              />
              <Button
                title="Volver a mis consultas"
                secondary
                onPress={() => setDetail(null)}
              />
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { Pressable, Text, TextInput, useLanguage } from "../language";
import { router } from "expo-router";
import { request } from "../config";
import { Button, Card, colors, Failure, Icon, Loading, styles } from "../ui";
type Question = {
  id: string;
  question: string;
  answer: string;
  steps?: string[];
  note?: string;
};
type Help = {
  categories: {
    id: string;
    title: string;
    description: string;
    questions: Question[];
  }[];
};
export default function HelpScreen() {
  const { language } = useLanguage();
  const [result, setResult] = useState<{
      key: string;
      data: Help | null;
      error: string;
    } | null>(null),
    [revision, setRevision] = useState(0),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState<string | null>(null);
  const requestKey = `${language}:${revision}`;
  const data = result?.key === requestKey ? result.data : null;
  const error = result?.key === requestKey ? result.error : "";
  useEffect(() => {
    let alive = true;
    request<Help>("content")
      .then((value) => {
        if (alive) setResult({ key: requestKey, data: value, error: "" });
      })
      .catch((error) => {
        if (alive)
          setResult({ key: requestKey, data: null, error: error.message });
      });
    return () => {
      alive = false;
    };
  }, [requestKey]);
  const categories = useMemo(() => {
    const normalize = (value: string) =>
      value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const value = normalize(query);
    return (
      data?.categories
        .map((category) => ({
          ...category,
          questions: category.questions.filter((item) =>
            normalize(item.question + " " + item.answer).includes(value),
          ),
        }))
        .filter((category) => category.questions.length) ?? []
    );
  }, [query, data]);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, gap: 10 }}>
          <Text style={styles.eyebrow}>VIAJA CON TRANQUILIDAD</Text>
          <Text style={styles.title}>Estamos contigo</Text>
          <Text style={styles.body}>
            Resuelve tus dudas, instala tu eSIM y sigue explorando.
          </Text>
        </View>
        <Image
          source={require("../../assets/sim-help.png")}
          resizeMode="contain"
          style={{ width: 105, height: 140 }}
        />
      </View>
      <Button
        title="Hablar con soporte"
        icon="chatbubble-ellipses-outline"
        onPress={() => router.push("/support")}
      />
      <View
        style={[
          styles.input,
          { flexDirection: "row", alignItems: "center", gap: 10 },
        ]}
      >
        <Icon name="search-outline" />
        <TextInput
          accessibilityLabel="Buscar ayuda"
          value={query}
          onChangeText={setQuery}
          placeholder="Instalación, conexión, compatibilidad…"
          style={{ flex: 1, fontFamily: "InterRegular", fontSize: 13 }}
        />
      </View>
      {!data && !error && <Loading />}
      {error && (
        <Failure
          message={error}
          retry={() => {
            setRevision((value) => value + 1);
          }}
        />
      )}
      {categories.map((category) => (
        <View key={category.id} style={{ gap: 12 }}>
          <Text style={styles.heading}>{category.title}</Text>
          {category.questions.map((question) => (
            <Card key={question.id}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open === question.id }}
                onPress={() =>
                  setOpen(open === question.id ? null : question.id)
                }
                style={{ flexDirection: "row", gap: 10, alignItems: "center" }}
              >
                <Text
                  style={[
                    styles.body,
                    { flex: 1, fontFamily: "InterBold", color: colors.ink },
                  ]}
                >
                  {question.question}
                </Text>
                <Icon
                  name={open === question.id ? "remove" : "add"}
                  size={18}
                />
              </Pressable>
              {open === question.id && (
                <>
                  <Text style={styles.body}>{question.answer}</Text>
                  {question.steps?.map((step, index) => (
                    <Text key={index} style={styles.body}>
                      {index + 1}. {step}
                    </Text>
                  ))}
                  {!!question.note && (
                    <Text style={[styles.body, { fontSize: 12 }]}>
                      {question.note}
                    </Text>
                  )}
                </>
              )}
            </Card>
          ))}
        </View>
      ))}
      {data && !categories.length && (
        <Text style={styles.body}>
          No encontramos esa consulta. Prueba otras palabras o habla con
          soporte.
        </Text>
      )}
    </ScrollView>
  );
}

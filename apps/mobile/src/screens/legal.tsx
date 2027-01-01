import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Text, useLanguage } from "../language";
import { router } from "expo-router";
import { request } from "../config";
import { Button, Card, Failure, Loading, styles } from "../ui";
type Document = {
  title: string;
  sections: {
    id: string;
    title: string;
    blocks: (
      | { type: "paragraph"; text: string }
      | { type: "list"; items: string[] }
      | { type: "table"; headers: string[]; rows: string[][] }
    )[];
  }[];
};
export default function LegalScreen({ documentKey }: { documentKey: string }) {
  const { language } = useLanguage();
  const [result, setResult] = useState<{
      key: string;
      data: Document | null;
      error: string;
    } | null>(null),
    [revision, setRevision] = useState(0);
  const requestKey = `${language}:${documentKey}:${revision}`;
  const data = result?.key === requestKey ? result.data : null;
  const error = result?.key === requestKey ? result.error : "";
  useEffect(() => {
    let alive = true;
    request<Document>(`content?document=${encodeURIComponent(documentKey)}`)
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
  }, [documentKey, requestKey]);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Button
        title="Volver"
        secondary
        icon="arrow-back"
        onPress={() => router.back()}
      />
      {!data && !error && <Loading />}
      {error && (
        <Failure
          message={error}
          retry={() => {
            setRevision((value) => value + 1);
          }}
        />
      )}
      {data && (
        <>
          <Text style={styles.title}>{data.title}</Text>
          {data.sections.map((section) => (
            <Card key={section.id}>
              <Text style={styles.heading}>{section.title}</Text>
              {section.blocks.map((block, index) =>
                block.type === "paragraph" ? (
                  <Text key={index} style={styles.body}>
                    {block.text}
                  </Text>
                ) : block.type === "list" ? (
                  <View key={index} style={{ gap: 8 }}>
                    {block.items.map((item, i) => (
                      <Text key={i} style={styles.body}>
                        • {item}
                      </Text>
                    ))}
                  </View>
                ) : (
                  <View key={index} style={{ gap: 10 }}>
                    {block.rows.map((row, i) => (
                      <Text key={i} style={styles.body}>
                        {row
                          .map((cell, j) => `${block.headers[j]}: ${cell}`)
                          .join("\n")}
                      </Text>
                    ))}
                  </View>
                ),
              )}
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}

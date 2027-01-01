import { useEffect, useState } from "react";
import { Image, View, type StyleProp, type ViewStyle } from "react-native";
import { Text } from "./language";
import { SvgUri } from "react-native-svg";
import { apiOrigin, request } from "./config";
import type { Destination } from "./types";
import { colors } from "./ui";
export function useCatalog() {
  const [data, setData] = useState<{
    destinations: Destination[];
    popular: string[];
  } | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let alive = true;
    request<{ destinations: Destination[]; popular: string[] }>("catalog")
      .then((value) => {
        if (alive) setData(value);
      })
      .catch((error) => {
        if (alive) setError(error.message);
      });
    return () => {
      alive = false;
    };
  }, [revision]);
  return {
    data,
    error,
    retry: () => {
      setError("");
      setRevision((value) => value + 1);
    },
  };
}
export function DestinationArt({
  destination,
  style,
}: {
  destination: Destination;
  style?: StyleProp<ViewStyle>;
}) {
  const [failed, setFailed] = useState(false);
  const uri = new URL(destination.image, apiOrigin).toString();
  return (
    <View
      style={[
        {
          backgroundColor: "#EAF2FF",
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      {failed ? (
        <Text style={{ color: colors.blue, fontFamily: "JakartaBold" }}>
          {destination.code}
        </Text>
      ) : destination.image.endsWith(".svg") ? (
        <SvgUri
          uri={uri}
          width="100%"
          height="100%"
          onError={() => setFailed(true)}
        />
      ) : (
        <Image
          source={{ uri }}
          onError={() => setFailed(true)}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
        />
      )}
    </View>
  );
}

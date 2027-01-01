import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { countryFlagXml } from "../country-flag";
import { Icon } from "../ui";
/** circle-flags artwork rendered as native SVG; never downloaded at runtime. */
export default function CountryFlag({
  slug,
  name,
  size = 44,
}: {
  slug?: string;
  name?: { es: string; en: string };
  size?: number;
}) {
  const xml = countryFlagXml(slug, name);
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        backgroundColor: "#EAF2FF",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {xml ? (
        <SvgXml xml={xml} width={size} height={size} />
      ) : (
        <Icon name="earth-outline" size={size * 0.6} />
      )}
    </View>
  );
}

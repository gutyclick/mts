import { useLocalSearchParams } from "expo-router";
import LegalScreen from "../../screens/legal";
export default function LegalRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <LegalScreen key={key} documentKey={key} />;
}

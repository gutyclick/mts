import { useLocalSearchParams } from "expo-router";
import PlanDetail from "../../screens/plan-detail";
export default function DestinationScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <PlanDetail key={slug} slug={slug} />;
}

import { useLocalSearchParams } from "expo-router";
import OrderScreen from "../../screens/order";
import { useSession } from "../../session";
export default function OrderRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  return <OrderScreen key={`${session?.user.id ?? "guest"}:${id}`} id={id} />;
}

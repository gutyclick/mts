import CheckoutScreen from "../screens/checkout";
import { useSession } from "../session";
export default function CheckoutRoute() {
  const { session } = useSession();
  return <CheckoutScreen key={session?.user.id ?? "guest"} />;
}

import SupportScreen from "../screens/support";
import { useSession } from "../session";
export default function SupportRoute() {
  const { session } = useSession();
  return <SupportScreen key={session?.user.id ?? "guest"} />;
}

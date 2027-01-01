import { router } from "expo-router";
import { useSession } from "../session";
import { MyTrips } from "../screens/my-trips";
export default function TripsScreen() {
  const { session, ready } = useSession();
  return (
    <MyTrips
      key={session?.user.id ?? "guest"}
      session={session}
      ready={ready}
      signIn={() => router.navigate("/account")}
    />
  );
}

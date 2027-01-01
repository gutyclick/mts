import { ScrollView } from "react-native";
import { AccountScreen } from "../screens/account-pro";
import { useSession } from "../session";
import { styles } from "../ui";
export default function AccountRoute() {
  const { session, ready } = useSession();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
    >
      <AccountScreen session={session} ready={ready} />
    </ScrollView>
  );
}

import "react-native-url-polyfill/auto";
import { createClient, processLock } from "@supabase/supabase-js";
import { accountsConfigured, supabaseKey, supabaseUrl } from "./config";
import { secureStorage } from "./secure-storage";
export const supabase = accountsConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        lock: processLock,
        storage: secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

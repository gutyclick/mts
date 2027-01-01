import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { request } from "./config";
export type CartLine = {
  destination: string;
  planId: string;
  quantity: number;
};
export type CartItem = CartLine & {
  name: { es: string; en: string };
  planName: string;
  dataGb: number;
  days: number;
  retailPriceCents: number;
  network: string;
};
export type Quote = {
  items: CartItem[];
  total: number;
  currency: string;
  legalVersion: string;
  unavailable: CartLine[];
  payments: { enabled: boolean; mode: string; publicKey: string };
};
type CartContextValue = {
  lines: CartLine[];
  quote: Quote | null;
  loading: boolean;
  error: string;
  count: number;
  add: (line: Omit<CartLine, "quantity">) => void;
  quantity: (planId: string, quantity: number) => void;
  clear: () => void;
  refresh: () => void;
};
const CartContext = createContext<CartContextValue | null>(null);
const key = "mytripsim.mobile.cart.v1";
export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<{
    key: string;
    quote: Quote | null;
    error: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((value) => {
        const data = JSON.parse(value ?? "[]");
        if (
          Array.isArray(data) &&
          data.length <= 20 &&
          data.every(
            (line) =>
              typeof line.destination === "string" &&
              typeof line.planId === "string" &&
              Number.isInteger(line.quantity) &&
              line.quantity > 0 &&
              line.quantity <= 10,
          )
        )
          setLines(data);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready)
      void AsyncStorage.setItem(key, JSON.stringify(lines)).catch(() => {});
  }, [lines, ready]);
  const fingerprint = JSON.stringify(lines);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    request<Quote>("cart", undefined, JSON.parse(fingerprint))
      .then((quote) => {
        if (alive) setResult({ key: fingerprint, quote, error: "" });
      })
      .catch((error) => {
        if (alive)
          setResult({ key: fingerprint, quote: null, error: error.message });
      });
    return () => {
      alive = false;
    };
  }, [fingerprint, ready, revision]);
  const current = result?.key === fingerprint ? result : null;
  const value: CartContextValue = {
    lines,
    quote: current?.quote ?? null,
    error: current?.error ?? "",
    loading: !current || !ready,
    count: lines.reduce((count, line) => count + line.quantity, 0),
    add: (line) =>
      setLines((existing) => {
        const found = existing.find((item) => item.planId === line.planId);
        return found
          ? existing.map((item) =>
              item.planId === line.planId
                ? { ...item, quantity: Math.min(10, item.quantity + 1) }
                : item,
            )
          : existing.length < 20
            ? [...existing, { ...line, quantity: 1 }]
            : existing;
      }),
    quantity: (planId, quantity) =>
      setLines((existing) =>
        quantity <= 0
          ? existing.filter((item) => item.planId !== planId)
          : existing.map((item) =>
              item.planId === planId
                ? { ...item, quantity: Math.min(10, quantity) }
                : item,
            ),
      ),
    clear: () => setLines([]),
    refresh: () => setRevision((value) => value + 1),
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("Missing cart provider");
  return value;
}

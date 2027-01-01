export type Destination = {
  slug: string;
  name: { es: string; en: string };
  code: string;
  type: "country" | "region";
  image: string;
  aliases: string[];
};
export type Plan = {
  id: string;
  name: string;
  dataGb: number;
  days: number;
  retailPriceCents: number;
  currency: string;
  activation?: string;
  networks?: string[];
  coverage?: string[];
  coverageNames?: string[];
  technologies?: string[];
  variant?: string;
  topUp?: string;
  apn?: string;
  fairUse?: string;
};
export type Account = {
  purchases: {
    id: string;
    status: string;
    amount_total: number;
    payment_total: number | null;
    payment_currency: string | null;
    livemode: boolean;
    created_at: string;
  }[];
  orders: {
    id: string;
    destination_name: { es: string; en: string };
    destination_slug?: string;
    plan_name: string;
    data_gb: number;
    days: number;
    status: string;
  }[];
  esims: {
    id: string;
    order_id: string;
    status: string;
    used_gb: number | null;
    expires_at: string | null;
    usage_updated_at: string | null;
  }[];
};
export type Profile = {
  id: string;
  status: string;
  smdpAddress: string | null;
  activationCode: string | null;
  installation: { ios: string; android: string } | null;
};

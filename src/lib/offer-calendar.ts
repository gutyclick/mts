import config from "../data/offers.config.json" with { type: "json" };

export type OfferRule = {
  enabled: boolean;
  always?: boolean;
  start?: string;
  end?: string;
};
export function offerState(
  group: string,
  now = new Date(),
  rules: Record<string, OfferRule> = config.groups,
) {
  const rule = rules[group];
  if (!rule?.enabled) return { active: false, endsAt: null };
  if (rule.always) return { active: true, endsAt: null };
  if (!rule.start || !rule.end) return { active: false, endsAt: null };
  // Panama does not observe daylight saving. Ends are exclusive midnight after the final day.
  const local = new Date(now.getTime() + config.utcOffsetHours * 3600000);
  const year = local.getUTCFullYear();
  const day = local.toISOString().slice(5, 10);
  const wraps = rule.start > rule.end;
  const startYear = wraps && day <= rule.end ? year - 1 : year;
  const start = new Date(`${startYear}-${rule.start}T00:00:00-05:00`);
  const end = new Date(
    `${startYear + (wraps ? 1 : 0)}-${rule.end}T00:00:00-05:00`,
  );
  end.setUTCDate(end.getUTCDate() + 1);
  const active = now >= start && now < end;
  return { active, endsAt: active ? end.toISOString() : null };
}

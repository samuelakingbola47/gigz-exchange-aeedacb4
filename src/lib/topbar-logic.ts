// Plain logic behind the top-bar search box and notification bell.
// Kept free of React so it is easy to test.

export type SearchService = { name: string; code: string; category?: string | null };
export type SearchCountry = { name: string; country_code: string };
export type SearchOrder = {
  order_reference: string;
  phone_number: string | null;
  service: string;
  country: string;
  status: string;
};
export type SearchPage = { to: string; label: string };

export type SearchHit = {
  key: string;
  group: "Services" | "Countries" | "Your orders" | "Pages";
  kind: "service" | "country" | "order" | "page";
  label: string;
  hint?: string;
  target: { to: string; search?: Record<string, string> };
};

const has = (value: string | null | undefined, q: string) => (value ?? "").toLowerCase().includes(q);

export function searchAll(
  query: string,
  data: {
    services: SearchService[];
    countries: SearchCountry[];
    orders: SearchOrder[];
    pages: SearchPage[];
    variant: "customer" | "admin";
  },
): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const admin = data.variant === "admin";
  const hits: SearchHit[] = [];

  data.services
    .filter((s) => has(s.name, q) || has(s.code, q) || has(s.category, q))
    .slice(0, 4)
    .forEach((s) =>
      hits.push({
        key: `service:${s.code}`,
        group: "Services",
        kind: "service",
        label: s.name,
        hint: admin ? "Manage service" : "Buy a number",
        target: admin ? { to: "/admin/services" } : { to: "/dashboard/buy", search: { service: s.code } },
      }),
    );

  data.countries
    .filter((c) => has(c.name, q) || has(c.country_code, q))
    .slice(0, 4)
    .forEach((c) =>
      hits.push({
        key: `country:${c.country_code}`,
        group: "Countries",
        kind: "country",
        label: c.name,
        hint: admin ? "Manage country" : "Buy a number",
        target: admin ? { to: "/admin/countries" } : { to: "/dashboard/buy", search: { country: c.country_code } },
      }),
    );

  if (!admin) {
    data.orders
      .filter((o) => has(o.phone_number, q) || has(o.order_reference, q) || has(o.service, q) || has(o.country, q))
      .slice(0, 4)
      .forEach((o) =>
        hits.push({
          key: `order:${o.order_reference}`,
          group: "Your orders",
          kind: "order",
          label: `${o.service} · ${o.country}`,
          hint: o.phone_number ? `${o.phone_number} · ${o.order_reference}` : o.order_reference,
          target: { to: o.status === "waiting" || o.status === "sms_received" ? "/dashboard/orders" : "/dashboard/history" },
        }),
      );
  }

  data.pages
    .filter((p) => has(p.label, q))
    .slice(0, 3)
    .forEach((p) =>
      hits.push({ key: `page:${p.to}`, group: "Pages", kind: "page", label: p.label, hint: "Go to page", target: { to: p.to } }),
    );

  return hits;
}

// ---------------------------------------------------------------- notifications

export type NoteTx = { id: string; type: string; amount: number | string; description: string | null; created_at: string };
export type NoteOrder = {
  id: string;
  service: string;
  country: string;
  phone_number: string | null;
  status: string;
  updated_at: string;
};

export type Note = {
  id: string;
  at: string;
  title: string;
  detail?: string | undefined;
  icon: "wallet" | "phone" | "refund" | "code" | "alert" | "info";
  tone: "good" | "bad" | "neutral";
  to: string;
};

export function buildNotes(tx: NoteTx[], orders: NoteOrder[], money: (n: number) => string, limit = 8): Note[] {
  const notes: Note[] = [];

  for (const t of tx) {
    const amount = Math.abs(Number(t.amount));
    if (t.type === "deposit") {
      notes.push({ id: `tx:${t.id}`, at: t.created_at, title: `Wallet funded +${money(amount)}`, detail: t.description ?? undefined, icon: "wallet", tone: "good", to: "/dashboard/wallet" });
    } else if (t.type === "purchase") {
      notes.push({ id: `tx:${t.id}`, at: t.created_at, title: `Number purchased −${money(amount)}`, detail: t.description ?? undefined, icon: "phone", tone: "neutral", to: "/dashboard/orders" });
    } else if (t.type === "refund") {
      notes.push({ id: `tx:${t.id}`, at: t.created_at, title: `Refund received +${money(amount)}`, detail: t.description ?? undefined, icon: "refund", tone: "good", to: "/dashboard/transactions" });
    } else {
      notes.push({ id: `tx:${t.id}`, at: t.created_at, title: "Wallet balance adjusted", detail: t.description ?? undefined, icon: "info", tone: "neutral", to: "/dashboard/transactions" });
    }
  }

  for (const o of orders) {
    const detail = [o.country, o.phone_number].filter(Boolean).join(" · ");
    if (o.status === "sms_received") {
      notes.push({ id: `order:${o.id}:code`, at: o.updated_at, title: `Code received · ${o.service}`, detail, icon: "code", tone: "good", to: "/dashboard/orders" });
    } else if (o.status === "expired") {
      notes.push({ id: `order:${o.id}:expired`, at: o.updated_at, title: `Number expired · ${o.service}`, detail, icon: "alert", tone: "bad", to: "/dashboard/history" });
    } else if (o.status === "cancelled") {
      notes.push({ id: `order:${o.id}:cancelled`, at: o.updated_at, title: `Order cancelled · ${o.service}`, detail, icon: "alert", tone: "neutral", to: "/dashboard/history" });
    }
  }

  return notes.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, limit);
}

export function timeAgo(iso: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

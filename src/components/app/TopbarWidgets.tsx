import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Bell, BellOff, Check, CircleAlert, Compass, Globe2, ListChecks, MessageSquare, Search, Smartphone, Undo2, Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ngn } from "@/lib/currency";
import { useCountries, useOrders, useServices, useTransactions } from "@/lib/queries";
import { buildNotes, searchAll, timeAgo, type Note, type SearchHit } from "@/lib/topbar-logic";

type PageLink = { to: string; label: string };
type Variant = "customer" | "admin";

// "string" paths come from data we control; the router's strict route typing can't know that.
const useGo = () => {
  const navigate = useNavigate();
  return (to: string, search?: Record<string, string>) => {
    void navigate({ to: to as never, ...(search ? { search: search as never } : {}) });
  };
};

// ------------------------------------------------------------------ search

const hitIcon: Record<SearchHit["kind"], LucideIcon> = {
  service: Smartphone,
  country: Globe2,
  order: ListChecks,
  page: Compass,
};

export function GlobalSearch({ items, variant }: { items: PageLink[]; variant: Variant }) {
  const go = useGo();
  const { data: services = [] } = useServices();
  const { data: countries = [] } = useCountries();
  const { data: orders = [] } = useOrders();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const hits = useMemo(
    () => searchAll(query, { services, countries, orders, pages: items, variant }),
    [query, services, countries, orders, items, variant],
  );

  useEffect(() => setActive(0), [query]);

  const choose = (hit: SearchHit | undefined) => {
    if (!hit) return;
    go(hit.target.to, hit.target.search);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(hits.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(hits[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const showPanel = open && query.trim().length > 0;

  return (
    <div ref={wrapRef} className="relative hidden max-w-md flex-1 md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search orders, numbers, services…"
        className="pl-9"
        aria-label="Search"
        autoComplete="off"
      />
      {showPanel ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 shadow-lg">
          {hits.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">No matches for “{query.trim()}”.</p>
          ) : (
            hits.map((hit, index) => {
              const Icon = hitIcon[hit.kind];
              const showHeading = index === 0 || hits[index - 1]?.group !== hit.group;
              return (
                <div key={hit.key}>
                  {showHeading ? (
                    <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{hit.group}</p>
                  ) : null}
                  <button
                    type="button"
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(hit)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left",
                      index === active ? "bg-secondary" : "hover:bg-secondary/60",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{hit.label}</span>
                      {hit.hint ? <span className="block truncate text-xs text-muted-foreground">{hit.hint}</span> : null}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ notifications

const noteIcon: Record<Note["icon"], LucideIcon> = {
  wallet: Wallet,
  phone: Smartphone,
  refund: Undo2,
  code: MessageSquare,
  alert: CircleAlert,
  info: Check,
};
const toneClass: Record<Note["tone"], string> = {
  good: "bg-success/15 text-success",
  bad: "bg-destructive/15 text-destructive",
  neutral: "bg-secondary text-muted-foreground",
};
const SEEN_KEY = "gx_notifications_seen_at";

export function NotificationBell() {
  const go = useGo();
  const { data: transactions = [] } = useTransactions(8);
  const { data: orders = [] } = useOrders();
  const [lastSeen, setLastSeen] = useState(0);
  const [snapshot, setSnapshot] = useState(0);

  useEffect(() => {
    try {
      setLastSeen(Number(window.localStorage.getItem(SEEN_KEY) ?? 0));
    } catch {
      /* private mode: just treat everything as new */
    }
  }, []);

  const notes = useMemo(() => buildNotes(transactions, orders, ngn), [transactions, orders]);
  const unread = notes.filter((n) => new Date(n.at).getTime() > lastSeen).length;

  const markSeen = () => {
    const now = Date.now();
    setSnapshot(lastSeen); // remember what was new when the menu opened
    setLastSeen(now);
    try {
      window.localStorage.setItem(SEEN_KEY, String(now));
    } catch {
      /* ignore */
    }
  };

  return (
    <DropdownMenu onOpenChange={(isOpen) => { if (isOpen) markSeen(); }}>
      <DropdownMenuTrigger asChild>
        <button
          className="relative grid h-10 w-10 place-items-center rounded-xl border border-border bg-card"
          aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-accent" /> : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <DropdownMenuLabel className="px-4 py-3">Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator className="m-0" />
        {notes.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <BellOff className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium">You're all caught up</p>
            <p className="text-xs text-muted-foreground">Deposits, purchases, codes and refunds will show up here.</p>
          </div>
        ) : (
          <ul className="max-h-96 overflow-y-auto py-1">
            {notes.map((note) => {
              const Icon = noteIcon[note.icon];
              const isNew = new Date(note.at).getTime() > snapshot;
              return (
                <li key={note.id}>
                  <DropdownMenuItem
                    onSelect={() => go(note.to)}
                    className={cn("flex cursor-pointer items-start gap-3 rounded-none px-4 py-3", isNew && "bg-accent/5")}
                  >
                    <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg", toneClass[note.tone])}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{note.title}</span>
                      {note.detail ? <span className="block truncate text-xs text-muted-foreground">{note.detail}</span> : null}
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">{timeAgo(note.at)}</span>
                    </span>
                    {isNew ? <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" /> : null}
                  </DropdownMenuItem>
                </li>
              );
            })}
          </ul>
        )}
        <DropdownMenuSeparator className="m-0" />
        <DropdownMenuItem onSelect={() => go("/dashboard/transactions")} className="cursor-pointer justify-center rounded-none py-3 text-xs font-semibold">
          View all transactions
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

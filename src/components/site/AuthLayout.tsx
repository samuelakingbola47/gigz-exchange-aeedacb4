import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

/**
 * Shared frame for sign up, verify email, forgot/reset password.
 * Uses the same animated backdrop, logo placement and entrance animation as the login page,
 * with a light card so the existing forms stay readable.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const onMove = (e: PointerEvent) => {
      setTilt({
        x: (e.clientX / window.innerWidth - 0.5) * 2,
        y: (e.clientY / window.innerHeight - 0.5) * 2,
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden gradient-ink px-4 py-10 sm:px-6">
      {/* Cinematic backdrop (same as the login page) */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 grid-noise opacity-25" />
        <div
          className="absolute -left-32 top-[-10%] h-[34rem] w-[34rem] rounded-full bg-accent/25 blur-[140px] animate-drift"
          style={{ transform: `translate3d(${tilt.x * -22}px, ${tilt.y * -18}px, 0)` }}
        />
        <div
          className="absolute -right-24 bottom-[-15%] h-[30rem] w-[30rem] rounded-full bg-primary/25 blur-[150px] animate-drift"
          style={{ animationDelay: "-6s", transform: `translate3d(${tilt.x * 26}px, ${tilt.y * 20}px, 0)` }}
        />
        <div className="absolute left-1/2 top-0 h-[42rem] w-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/5 blur-[120px]" />
        <div className="absolute inset-y-0 left-1/3 w-40 skew-x-12 bg-gradient-to-r from-transparent via-white/6 to-transparent animate-sweep" />
        {[
          { c: "left-[12%] top-[22%] h-24 w-24", d: "0s" },
          { c: "left-[8%] bottom-[18%] h-16 w-16", d: "-3s" },
          { c: "right-[14%] top-[16%] h-20 w-20", d: "-5s" },
          { c: "right-[9%] bottom-[24%] h-28 w-28", d: "-7s" },
        ].map((n) => (
          <span
            key={n.c}
            className={cn(
              "absolute hidden rounded-3xl border border-white/10 bg-white/5 backdrop-blur-md animate-float-slow lg:block",
              n.c,
            )}
            style={{ animationDelay: n.d, transform: `translate3d(${tilt.x * 12}px, ${tilt.y * 12}px, 0)` }}
          />
        ))}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
      </div>

      <div className="relative z-10 w-full max-w-[28rem]">
        <div className="animate-rise flex justify-center">
          <Logo tone="light" />
        </div>

        <div
          className="animate-rise mt-7 rounded-3xl bg-background/95 p-6 shadow-[var(--shadow-lift)] ring-1 ring-white/20 backdrop-blur-xl sm:p-8"
          style={{
            animationDelay: "80ms",
            transform: `perspective(1200px) rotateX(${tilt.y * -1.2}deg) rotateY(${tilt.x * 1.6}deg)`,
            transition: "transform 350ms cubic-bezier(0.22,1,0.36,1)",
          }}
        >
          <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-7">{children}</div>
          {footer ? <p className="mt-7 text-center text-sm text-muted-foreground">{footer}</p> : null}
        </div>

        <p className="animate-rise mt-6 text-center text-xs text-ink-foreground/45" style={{ animationDelay: "160ms" }}>
          <Link to="/" className="hover:text-ink-foreground">← Back to website</Link>
        </p>
      </div>
    </main>
  );
}

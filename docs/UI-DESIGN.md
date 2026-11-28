# FundTrail — UI Design & Motion System

> Status: **Draft v1** · Companion to [DESIGN.md](./DESIGN.md) (flows, data, trust vocabulary) and [ARCHITECTURE.md](./ARCHITECTURE.md).
>
> This doc covers what we borrow from Kickstarter, GoFundMe, Giveth and Every.org; FundTrail's own visual identity; a redesign of every main screen; and a heavy, purposeful **Motion** (Framer Motion) animation system with copy-paste components.

> **Library note:** Framer Motion has been renamed **Motion**. Install `motion` and import from `motion/react`. The API is the same as `framer-motion` (`motion.div`, `AnimatePresence`, `useScroll`, …).

---

## 1. Inspiration teardown

Homepages studied on 2026-11-28.

| Site | What works (borrow it) | What doesn't fit FundTrail (skip it) |
|------|-------------------------|--------------------------------|
| **Kickstarter** | Category bar under the search. **Featured project + "recommended" grid**. Thin progress bar flush under each card image. A dense status line per card (`6 days left • 304% funded`). Hand-drawn loop doodles in the margins add personality. Verified-creator badge next to the title. | Lots of imagery with weak hierarchy. Sharp red/green is very commercial. Totals aren't evidence-backed. |
| **GoFundMe** | **Huge, tight, bold headline** (~80 px) with a small pill chip above it ("#1 crowdfunding platform"). **One pill CTA**. **Photo cards fanned along an arc** (great motion candidate). Lime announcement bar. Dark-green pill button with lime text. | Very emotional and photo-led. Almost no numbers on the hero. Trust comes from the brand, not from evidence. |
| **Giveth** | Hero text over a **blurred, fading grid of live project cards**. **Concentric dashed orbit rings**. The stats sentence "*7,463 projects have raised $7.2M+ on Giveth. And kept every cent.*" uses weight contrast to make the numbers pop. "Raised / From N contributors" card footer. | Purple-on-grey feels generic web3. Cards repeat identically. |
| **Every.org** | **Wall of dimmed photo tiles** behind one centered white card with **audience choice** ("For donors" / "For nonprofits"), each a big rounded pill row with an illustration and an arrow. Calm teal palette. | Static. The photo wall is decoration only. |

**FundTrail synthesis:**
- GoFundMe's **bold type and arc of cards**.
- Giveth's **orbit rings and live-number sentence**, with the rings beating to *real Stellar ledgers*.
- Every.org's **audience chooser over a photo wall**, made parallax.
- Kickstarter's **featured grid and status line**, plus our trust badges.

On top of those, one idea of our own: the **trail**. A line that visibly carries money from donor to campaign to disbursement, everywhere in the product.

---

## 2. Concept: "Every dollar leaves a trail"

The product promise is that you can follow the money. So **motion is the explanation, not decoration**:

| Motion moment | What it explains |
|---------------|------------------|
| Coins travelling along a drawn path | Money flows from donors to the campaign and out to recipients |
| Orbit rings pulsing on each new Stellar ledger | The data is live and anchored to a real blockchain heartbeat |
| Checks ticking in sequence in the evidence drawer | *How* FundTrail verified this transaction |
| Badge morph ⏳ → ✓ with a stamp | The moment a contribution becomes verified |
| Marching-ants dashed outline on self-reported items | "This isn't nailed down": not chain-verified |
| Numbers rolling like an odometer | Totals are computed and change when evidence arrives |

### 2.1 Motion trust rules (non-negotiable)

1. **Animation never invents state.** A ✓ or "Verified" only renders after the **server** says `verified`. Things the browser detects early (§6.12) display as **"Detected on Stellar · verifying…"** with the pending style.
2. **Celebration is earned.** Only verified events get the loud motion: the stamp, the glow, confetti on *your own* donation. Self-reported records are deliberately **calm**: no glow, no celebration, just the slow marching-ants outline.
3. **Exact numbers are always in the DOM.** Animated counters render the exact final value for screen readers and copy/paste (`sr-only`). The animation is `aria-hidden`.
4. **Reduced motion is honoured everywhere.** `<MotionConfig reducedMotion="user">` plus `useReducedMotion()` gates on every loop (marquee, rings, coins, ants). Content stays identical; only the movement stops.
5. **Interactions stay fast.** Anything on a click path finishes in ≤ 350 ms and never blocks input. Long "show-off" animations are only for heroes and scrollytelling.

---

## 3. Visual identity

### 3.1 Colour

| Token | Hex | Use |
|-------|-----|-----|
| `--ink` | `#0B0D17` | Text, dark sections, primary button background |
| `--paper` | `#FAFAF7` | Page background (warm off-white) |
| `--surface` | `#FFFFFF` | Cards |
| `--line` | `#E7E7E2` | Hairline borders |
| `--trail` | `#2E5BFF` | **Brand.** Links, trail lines, focus rings, progress bars |
| `--trail-glow` | `#2E5BFF33` | Glows behind trail lines |
| `--signal` | `#D4FF3A` | Highlight accent **on ink only**: chips, marquee, CTA text on dark buttons (GoFundMe-style lime on dark) |
| `--verified` | `#059669` on `#ECFDF5` | Verified on-chain |
| `--pending` | `#B45309` on `#FFFBEB` | Pending / detected |
| `--failed` | `#BE123C` on `#FFF1F2` | Failed |
| `--unmatched` | `#6D28D9` on `#F5F3FF` | Unmatched |
| `--manual` | `#475569` on `#FFFFFF`, dashed | Self-reported |

The brand blue is used **only** for brand and interaction. Status colours are used **only** for status. Never swap them.

### 3.2 Type

| Role | Font | Spec |
|------|------|------|
| Display | **Bricolage Grotesque** (Google, variable) | 800 weight, `letter-spacing: -0.035em`, `line-height: 0.95`; hero 88–128 px desktop / 48–56 px mobile |
| Body / UI | **Inter** | 15–17 px body, 600 for labels |
| Numbers, hashes, memos | **JetBrains Mono** | `font-variant-numeric: tabular-nums`; hashes middle-truncated |

Load all three with `next/font/google` (self-hosted, no layout shift).

### 3.3 Shape, depth, texture

- Radius: cards `24px`, inputs `14px`, buttons **pill** (`9999px`, like GoFundMe and Every.org).
- Depth: `0 1px 0 var(--line), 0 12px 32px -12px rgb(11 13 23 / .18)`. Hover lifts by 4 px and deepens the shadow.
- Texture: a 2% film-grain noise overlay on dark sections. A dotted grid (`radial-gradient` 1 px dots every 24 px) behind data sections, a quiet nod to ledgers.
- Motifs: the **trail line** (2–3 px, rounded caps, brand blue with glow), **orbit rings** (1 px dashed), **receipt edge** (perforated bottom on evidence cards).
- **Generative covers:** campaigns without a photo get a deterministic mesh-gradient cover seeded from their `ref_code` (hues from a hash), with blobs drifting slowly (CSS, 20 s loop). Every campaign looks unique, and there are no stock photos.

### 3.4 Voice

Short, plain, specific. "Verified on Stellar" rather than "Securely processed". "Self-reported by organizer" rather than "Pending verification". Numbers come before adjectives.

---

## 4. Screen redesigns

### 4.1 Landing page `/`

```
┌────────────────────────────────────────────────────────────────────────────┐
│ ● Live on Stellar Testnet · ledger #1,234,567  ← pulses every ledger (lime bar)│
├────────────────────────────────────────────────────────────────────────────┤
│ ◎ FundTrail   Campaigns  How it works  For organizers   [🔍 Search…]  (Start a campaign) │
├────────────────────────────────────────────────────────────────────────────┤
│                    ( Every dollar leaves a trail )   ← chip                │
│                                                                            │
│                        Give in the open.                                   │
│                     Watch every dollar move.       ← word-by-word reveal   │
│                                                                            │
│      Donate USDC on Stellar. Verified on-chain, counted once, public.      │
│                 (Explore campaigns →)  ( How verification works )          │
│                                                     ↑ magnetic buttons     │
│        ·  ·  ·  orbit rings pulsing behind  ·  ·  ·                        │
│     ╭────╮   ╭────╮   ╭──────╮   ╭────╮   ╭────╮   ← fanned arc of 5 live  │
│    ╱ card ╲ ╱card ╲  │ card │  ╱card ╲ ╱ card ╲     campaign cards; trail  │
│   ╰───────╯╰──────╯  ╰──────╯ ╰──────╯╰───────╯     line + coins weave     │
│        ~~~~●~~~~~~~~~~~~●~~~~~~~~~~~~●~~~~          between them           │
├────────────────────────────────────────────────────────────────────────────┤
│ ✓ 25.00 USDC → Clean Water · 9f3a…c21 · 12s ago   ✓ 10.00 → School Meals …  │ ← live ticker
├────────────────────────────────────────────────────────────────────────────┤
│   37 campaigns have received 12,430.00 USDC.                                │
│   Every cent ̲v̲e̲r̲i̲f̲i̲e̲d̲ on-chain.          ← odometer numbers + underline draw   │
├────────────────────────────────────────────────────────────────────────────┤
│ ░░▓▓ parallax photo/cover wall ▓▓░░  ┌─────────────────────────┐ ░░▓▓░░▓▓   │
│ ▓▓░░ (columns drift opposite ways) ░ │  What brings you here?  │ ▓▓░░▓▓░░   │
│ ░░▓▓                                 │ (♥ I want to donate   →)│ ░░▓▓░░▓▓   │
│ ▓▓░░                                 │ (⚑ I run a campaign   →)│ ▓▓░░▓▓░░   │
│ ░░▓▓                                 │ (🔍 I'm auditing      →)│ ░░▓▓░░▓▓   │
│                                      └─────────────────────────┘           │
├────────────────────────────────────────────────────────────────────────────┤
│ [All] [Water] [Education] [Health] [Relief] [Community]   ← layout-animated │
│ ┌─ Featured ────────────────────┐ ┌─ card ─┐ ┌─ card ─┐                     │
│ │ big cover (generative/photo)  │ │        │ │        │  ← tilt + spotlight │
│ │▓▓▓▓▓▓▓▓░░░░ 62% verified       │ └────────┘ └────────┘    on hover        │
│ │ Clean Water · 3,100 / 5,000    │ ┌─ card ─┐ ┌─ card ─┐                    │
│ └───────────────────────────────┘ └────────┘ └────────┘                     │
├──────────────────────────── ink background ───────────────────────────────┤
│  HOW VERIFICATION WORKS (sticky scrollytelling, 4 steps)                    │
│  ① Donor signs in wallet → ② Stellar closes ledger → ③ FundTrail runs 6     │
│  checks → ④ Total updates. Visual on the right morphs per step.             │
├────────────────────────────────────────────────────────────────────────────┤
│  ┌──────── ✓ Verified on-chain ────────┐  ┊┈┈┈┈ ✎ Self-reported ┈┈┈┈┈┊       │
│  │ glow + stamp, explorer link         │  ┊ marching ants, calm, no link ┊   │
│  └─────────────────────────────────────┘  ┊┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┊      │
├────────────────────────────────────────────────────────────────────────────┤
│        Raise in the open.  (Start a campaign)   footer · synced 6s ago ●   │
└────────────────────────────────────────────────────────────────────────────┘
```

| Section | Borrowed from | Motion (see §6) |
|---------|---------------|-----------------|
| Ledger bar | GoFundMe announcement bar | Live dot pulses on each real ledger (§6.4) |
| Hero headline | GoFundMe bold type | Word-by-word reveal with blur and rotation (§6.1) |
| Card arc | GoFundMe photo arc | Cards deal out from a stack on a spring, fan wider on scroll, lift on hover (§6.2) |
| Orbit rings | Giveth | Slow rotation, ripple on each ledger (§6.4) |
| Trail + coins | FundTrail original | Path draws in, coins travel card to card (§6.3) |
| Ticker | — | Infinite marquee of real verified donations; pauses on hover (§6.11) |
| Stats sentence | Giveth | Odometer digits roll and "verified" gets a hand-drawn underline (§6.5) |
| Audience chooser | Every.org | Parallax columns; option rows stagger in; arrow nudges on hover (§6.9) |
| Featured grid | Kickstarter | Layout-animated filtering, progress bars spring-fill, tilt and spotlight hover (§6.6, §6.7) |
| How it works | — | Sticky scrollytelling with 4 morphing scenes (§6.10) |
| Verified vs self-reported | — | Stamp slam vs marching ants (§6.8) |

### 4.2 Campaign page `/c/[slug]` (Kickstarter project page, rebuilt for evidence)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ ← Campaigns                                                               │
│ Clean Water Borehole — Ikorodu                               ● ACTIVE     │
│ by Ikorodu Water Trust ✓ ownership verified · ID 0193…3e40 ⧉ · FT-7K3Q9XQ2 ⧉│
├──────────────────────────────────────────────┬────────────────────────────┤
│                                              │ 1,240.00 USDC  ← odometer  │
│   COVER (photo or generative mesh)           │ verified of 5,000 goal     │
│   slow Ken-Burns zoom, parallax on scroll    │ ▓▓▓▓▓▓░░░░░░░░ 24.8%       │
│                                              │   ↑ spring fill + shimmer  │
│                                              │ 37 donors · 1 pending ⏳    │
│                                              │ ( Donate with wallet )     │ ← magnetic, glow ring
│                                              │ Pay any wallet: memo ⧉     │
│                                              │ ● synced 6s ago            │
├──────────────────────────────────────────────┴────────────────────────────┤
│ [Overview] [Money trail] [Contributions 38] [Disbursements 3] [Activity]   │
│  ‾‾‾‾‾‾‾‾  ← underline slides between tabs (layoutId)                       │
├───────────────────────────────────────────────────────────────────────────┤
│  RECEIVED ✓ 1,240.00 │ SPENT ✓ 800.00 │ BALANCE ✓ 440.00 │ ┊ ✎ 150.00 self-┊│
│  cards stagger in, numbers roll                          │ ┊ reported      ┊│
├───────────────────────────────────────────────────────────────────────────┤
│  MONEY TRAIL (signature viz)                                               │
│   donors ═══════════╗                     ╔═══ ✓ Acme Drilling 500         │
│   (37 bands)        ╠══ CAMPAIGN 1,240 ═══╬═══ ✓ PumpCo 300                │
│                     ║                     ╚┈┈┈ ✎ Surveyor 150 (dashed)     │
│                     ╚══ balance 440                                        │
│   bands draw left→right; hover a band to highlight its records             │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Money trail tab:** an animated flow diagram (Sankey-style). Donors flow into the campaign, and the campaign flows out to disbursements and the remaining balance. **Verified bands are solid** green or blue with glow. **Self-reported bands are dashed slate** and revealed by a wipe. Hovering a band highlights the matching table rows.
- **Contributions table:** rows stagger in (first 15 only). A new verified row slides in from the top with a green flash. A pending row's badge morphs to ✓ in place (§6.8).
- **Evidence drawer:** a spring slide-in from the right, styled as a **receipt** with a perforated edge. The six checks tick in sequence (§6.10) and the raw-JSON panel expands with height animation.

### 4.3 Donate flow (modal, 3 steps)

| Step | Visual | Motion |
|------|--------|--------|
| 1 · Amount | Big amount chips (10 · 25 · 50 · 100 · custom), name/email (private) | Selection pill slides between chips (`layoutId`). Amount digits roll as you type. Privacy note fades in. |
| 2 · Sign | Wallet card ↔ campaign card connected by a trail | Steps slide left/right depending on direction. On "Sign", a **coin flies along an arc** from wallet to campaign. A ledger ring pulses while waiting. |
| 3 · Result | ✓ **VERIFIED ON STELLAR** stamp + tx link | Stamp slams in (scale 2.4 → 1, rotate −18° → −6°), the card shakes once, and **confetti** fires in brand and verified colours, for *your own* donation only. If it's still pending: a calm amber pulse and "we'll update this as soon as Stellar confirms". |

### 4.4 Organizer console

- **Create-campaign wizard:** a progress line fills between steps. Fields slide in per step. The **Campaign ID and memo** are revealed with a "minting" animation: characters scramble, then settle left to right.
- **Receiving-account checks:** three rows (exists → USDC trustline → ownership). Each runs in turn with a spinner that morphs into a ✓ or ✕. During ownership signing, a **scan line** sweeps over a key icon. On success the account card **flips** (rotateY 180°) to reveal a "Verified account" back.
- **Disbursement form:** picking **Self-reported** visibly changes the live preview card. Its solid border animates into a dashed marching-ants outline, and the warning slides in. The motion makes the consequence feel real.
- **Unmatched queue:** assigning a row animates it out of the queue and into the chosen campaign's count, with the counter ticking up by one.

### 4.5 Directory `/campaigns`

- A Kickstarter-style category bar plus status filter chips. Filtering re-flows the grid with `layout` animations; cards fade and scale out or in with `AnimatePresence mode="popLayout"`.
- Infinite scroll with skeleton cards (shimmer).
- Card hover: 3D tilt, cursor spotlight, cover zoom 1.06, and the progress bar shimmer speeds up.

---

## 5. Motion foundation

### 5.1 Packages

```bash
pnpm add motion canvas-confetti @tanstack/react-query lucide-react sonner
pnpm add -D @types/canvas-confetti
```

### 5.2 Tokens — `src/components/motion/tokens.ts`

```ts
export const ease = {
  out:   [0.16, 1, 0.3, 1] as const,    // entrances (expo-out)
  inOut: [0.65, 0, 0.35, 1] as const,   // paths, trails, morphs
  in:    [0.7, 0, 0.84, 0] as const,    // exits
};

export const spring = {
  snappy: { type: "spring", stiffness: 500, damping: 32 } as const, // UI feedback, tabs, pills
  bouncy: { type: "spring", stiffness: 320, damping: 14 } as const, // badges, stamps, digits
  soft:   { type: "spring", stiffness: 140, damping: 20 } as const, // cards, drawers, tilt
  heavy:  { type: "spring", stiffness: 60,  damping: 18, mass: 1.2 } as const, // progress, big numbers
};

export const dur = { xs: 0.12, sm: 0.2, md: 0.35, lg: 0.6, xl: 1.2, epic: 2.4 };
export const stagger = { tight: 0.03, base: 0.06, loose: 0.12 };
```

### 5.3 Provider — `src/components/motion/provider.tsx`

```tsx
"use client";
import { MotionConfig } from "motion/react";
import { spring } from "./tokens";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring.soft}>
      {children}
    </MotionConfig>
  );
}
```

Wrap it in `src/app/layout.tsx`. Optional bundle trim: switch to `LazyMotion` + `m.*` components once the UI settles.

### 5.4 Page enter — `src/app/template.tsx`

```tsx
"use client";
import { motion } from "motion/react";
import { ease } from "@/components/motion/tokens";

export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: ease.out }}>
      {children}
    </motion.div>
  );
}
```

**Card → campaign page morph:** use React's `<ViewTransition>` with Next's `experimental.viewTransition: true`, giving the card cover and the page cover the same `name`. If it's unsupported, the fade above is the fallback.

---

## 6. Signature animations (components)

Every component lives in `src/components/motion/` and is a client component.

### 6.1 Headline reveal — `RevealText.tsx`

```tsx
"use client";
import { motion } from "motion/react";
import { spring, stagger } from "./tokens";

export function RevealText({ text, className }: { text: string; className?: string }) {
  const words = text.split(" ");
  return (
    <motion.h1 className={className} aria-label={text} initial="hidden" animate="show"
      variants={{ show: { transition: { staggerChildren: stagger.base, delayChildren: 0.1 } } }}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom" aria-hidden>
          <motion.span className="inline-block"
            variants={{
              hidden: { y: "110%", rotate: 8, opacity: 0, filter: "blur(10px)" },
              show:   { y: "0%", rotate: 0, opacity: 1, filter: "blur(0px)", transition: spring.snappy },
            }}>
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </motion.h1>
  );
}
```

### 6.2 Fanned card arc — `CardArc.tsx` (GoFundMe-inspired)

```tsx
"use client";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

export function CardArc({ cards }: { cards: React.ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const spread = useTransform(scrollYProgress, [0.2, 0.6], [1, 1.25]);   // fans wider as you scroll
  const mid = (cards.length - 1) / 2;

  return (
    <motion.div ref={ref} style={{ scale: spread }} className="relative mx-auto h-[380px] w-full max-w-6xl">
      {cards.map((card, i) => {
        const off = i - mid;
        return (
          <div key={i} className="absolute bottom-0 left-1/2 -ml-[120px] w-[240px]" style={{ zIndex: 10 - Math.abs(off) }}>
            <motion.div className="origin-bottom"
              initial={{ x: 0, y: 220, rotate: 0, opacity: 0 }}
              whileInView={{ x: off * 235, y: Math.abs(off) ** 1.6 * 28, rotate: off * 11, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 110, damping: 13, delay: 0.35 + Math.abs(off) * 0.09 }}
              whileHover={{ y: Math.abs(off) ** 1.6 * 28 - 28, rotate: off * 6, scale: 1.06, zIndex: 20 }}>
              {card}
            </motion.div>
          </div>
        );
      })}
    </motion.div>
  );
}
```

### 6.3 Money trail with travelling coins — `TrailPath.tsx`

```tsx
"use client";
import { motion, useReducedMotion } from "motion/react";
import { ease } from "./tokens";

// d = SVG path in the SAME pixel space as the container (fixed-size wrapper; scale the wrapper for responsiveness)
export function TrailPath({ d, width, height, coins = 4 }: { d: string; width: number; height: number; coins?: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none absolute inset-0" style={{ width, height }} aria-hidden>
      <svg width={width} height={height} className="absolute inset-0 overflow-visible">
        <defs>
          <linearGradient id="trail" x1="0" x2="1"><stop offset="0" stopColor="#2E5BFF" stopOpacity=".1" /><stop offset=".5" stopColor="#2E5BFF" /><stop offset="1" stopColor="#059669" /></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="4" /></filter>
        </defs>
        <motion.path d={d} stroke="#2E5BFF" strokeOpacity=".35" strokeWidth={8} fill="none" filter="url(#glow)"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: ease.inOut }} />
        <motion.path d={d} stroke="url(#trail)" strokeWidth={3} strokeLinecap="round" fill="none"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: ease.inOut }} />
      </svg>
      {!reduce && Array.from({ length: coins }).map((_, i) => (
        <motion.span key={i}
          className="absolute left-0 top-0 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#D4FF3A] text-[10px] font-bold text-[#0B0D17] shadow-[0_0_18px_#D4FF3A]"
          style={{ offsetPath: `path("${d}")`, offsetRotate: "0deg" }}
          initial={{ offsetDistance: "0%", opacity: 0, scale: 0.5 }}
          animate={{ offsetDistance: "100%", opacity: [0, 1, 1, 0], scale: [0.5, 1, 1, 0.5] }}
          transition={{ duration: 2.6, delay: 1.6 + i * 0.55, repeat: Infinity, repeatDelay: 0.8, ease: "easeInOut" }}>
          $
        </motion.span>
      ))}
    </div>
  );
}
```

### 6.4 Live ledger heartbeat + orbit rings — `useLedgerHeartbeat.ts`, `OrbitRings.tsx`

The browser streams **real** testnet ledgers directly from Horizon. It's free, public and needs no backend.

```ts
"use client";
import { useEffect, useState } from "react";

export function useLedgerHeartbeat(horizon = process.env.NEXT_PUBLIC_HORIZON_URL!) {
  const [ledger, setLedger] = useState<number | null>(null);
  useEffect(() => {
    const es = new EventSource(`${horizon}/ledgers?cursor=now`);
    es.onmessage = (e) => {
      const d = JSON.parse(e.data);            // first message is the string "hello"
      if (d && typeof d === "object" && d.sequence) setLedger(d.sequence);
    };
    return () => es.close();
  }, [horizon]);
  return ledger;
}
```

```tsx
"use client";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useLedgerHeartbeat } from "./useLedgerHeartbeat";

export function OrbitRings() {
  const ledger = useLedgerHeartbeat();
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
      {[320, 520, 720, 920].map((s, i) => (
        <motion.div key={s} className="absolute rounded-full border border-dashed border-[#2E5BFF]/25"
          style={{ width: s, height: s }}
          animate={reduce ? {} : { rotate: i % 2 ? -360 : 360 }}
          transition={{ duration: 80 + i * 30, repeat: Infinity, ease: "linear" }} />
      ))}
      <AnimatePresence>
        {ledger && !reduce && (
          <motion.div key={ledger} className="absolute size-[320px] rounded-full border-2 border-[#2E5BFF]"
            initial={{ scale: 1, opacity: 0.6 }} animate={{ scale: 3, opacity: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 2.2, ease: "easeOut" }} />
        )}
      </AnimatePresence>
    </div>
  );
}
```

### 6.5 Odometer number — `Odometer.tsx`

```tsx
"use client";
import { motion } from "motion/react";
import { spring } from "./tokens";

function Digit({ d }: { d: number }) {
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col" animate={{ y: `${-d * 10}%` }} transition={spring.bouncy}>
        {Array.from({ length: 10 }, (_, i) => <span key={i} className="h-[1em] leading-none">{i}</span>)}
      </motion.span>
    </span>
  );
}

/** value = exact decimal string from the API, e.g. "1240.0000000" */
export function Odometer({ value, decimals = 2 }: { value: string; decimals?: number }) {
  const shown = Number(value).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span className="font-mono tabular-nums">
      <span className="sr-only">{value} USDC</span>
      <span aria-hidden className="inline-flex leading-none">
        {shown.split("").map((ch, i) => (/\d/.test(ch) ? <Digit key={i} d={+ch} /> : <span key={i}>{ch}</span>))}
      </span>
    </span>
  );
}
```

Pair it with a hand-drawn **underline** on the word "verified": an SVG squiggle `motion.path` with `pathLength 0 → 1` on `whileInView`.

### 6.6 Spring progress bar with shimmer and milestones — `TrailProgress.tsx`

```tsx
"use client";
import { motion } from "motion/react";
import { spring } from "./tokens";

export function TrailProgress({ pct }: { pct: number }) {
  const p = Math.min(pct, 100);
  return (
    <div className="relative h-3 overflow-hidden rounded-full bg-[#E7E7E2]" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-gradient-to-r from-[#2E5BFF] to-[#059669]"
        initial={{ scaleX: 0 }} whileInView={{ scaleX: p / 100 }} viewport={{ once: true }} transition={{ ...spring.heavy, delay: 0.2 }} />
      <div className="absolute inset-0 animate-[shimmer_2.4s_linear_infinite] bg-[linear-gradient(110deg,transparent_35%,rgba(255,255,255,.55)_50%,transparent_65%)] bg-[length:200%_100%] motion-reduce:animate-none" />
      {[25, 50, 75].map((m) => (
        <motion.span key={m} className="absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-white" style={{ left: `${m}%` }}
          initial={{ scale: 0 }} whileInView={{ scale: p >= m ? 1.6 : 1 }} viewport={{ once: true }}
          transition={{ ...spring.bouncy, delay: 0.2 + (m / 100) * 1.2 }} />
      ))}
    </div>
  );
}
// tailwind.config: keyframes.shimmer = { to: { backgroundPosition: "-200% 0" } }
```

### 6.7 Tilt card with cursor spotlight — `TiltCard.tsx`

```tsx
"use client";
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "motion/react";
import { spring } from "./tokens";

export function TiltCard({ children }: { children: React.ReactNode }) {
  const mx = useMotionValue(0.5), my = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(my, [0, 1], [7, -7]), spring.soft);
  const rotateY = useSpring(useTransform(mx, [0, 1], [-7, 7]), spring.soft);
  const gx = useTransform(mx, (v) => `${v * 100}%`), gy = useTransform(my, (v) => `${v * 100}%`);
  const glow = useMotionTemplate`radial-gradient(420px circle at ${gx} ${gy}, rgba(46,91,255,.16), transparent 60%)`;

  return (
    <motion.div style={{ rotateX, rotateY, transformPerspective: 900 }} whileHover={{ y: -4 }}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width); my.set((e.clientY - r.top) / r.height); }}
      onPointerLeave={() => { mx.set(0.5); my.set(0.5); }}
      className="group relative rounded-3xl border border-[#E7E7E2] bg-white shadow-sm">
      <motion.div className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity group-hover:opacity-100" style={{ background: glow }} />
      {children}
    </motion.div>
  );
}
```

### 6.8 Status badge morph, verified stamp, confetti — `StatusBadge.tsx`, `VerifiedStamp.tsx`

```tsx
"use client";
import { AnimatePresence, motion } from "motion/react";
import { spring } from "./tokens";

const styles = {
  verified:  "bg-[#ECFDF5] text-[#059669] border-[#059669]/30",
  pending:   "bg-[#FFFBEB] text-[#B45309] border-[#B45309]/30",
  failed:    "bg-[#FFF1F2] text-[#BE123C] border-[#BE123C]/30",
  unmatched: "bg-[#F5F3FF] text-[#6D28D9] border-[#6D28D9]/30",
  manual:    "ants bg-white text-[#475569] border-transparent",   // dashed animated outline, see CSS below
} as const;

export function StatusBadge({ status, label, icon }: { status: keyof typeof styles; label: string; icon: React.ReactNode }) {
  return (
    <span className="relative inline-flex" aria-live="polite">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={status} layout
          initial={{ scale: 0.5, opacity: 0, filter: "blur(4px)" }}
          animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
          exit={{ scale: 1.5, opacity: 0 }}
          transition={spring.bouncy}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
          {icon}{label}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
```

```css
/* globals.css: marching ants for SELF-REPORTED (calm, slow, never celebratory) */
.ants { background-image:
  linear-gradient(90deg,#475569 50%,transparent 0), linear-gradient(90deg,#475569 50%,transparent 0),
  linear-gradient(0deg,#475569 50%,transparent 0),  linear-gradient(0deg,#475569 50%,transparent 0);
  background-repeat: repeat-x, repeat-x, repeat-y, repeat-y;
  background-size: 8px 1.5px, 8px 1.5px, 1.5px 8px, 1.5px 8px;
  background-position: 0 0, 0 100%, 0 0, 100% 0;
  animation: ants 1.6s linear infinite; }
@keyframes ants { to { background-position: 16px 0, -16px 100%, 0 -16px, 100% 16px; } }
@media (prefers-reduced-motion: reduce) { .ants { animation: none; } }
```

```tsx
"use client";
import { motion, useAnimate } from "motion/react";
import confetti from "canvas-confetti";
import { useEffect } from "react";

export function VerifiedStamp({ celebrate = false }: { celebrate?: boolean }) {
  const [scope, animate] = useAnimate();
  useEffect(() => {
    (async () => {
      await animate(scope.current, { scale: [2.4, 1], rotate: [-18, -6], opacity: [0, 1] }, { type: "spring", stiffness: 420, damping: 16 });
      await animate(scope.current.parentElement!, { x: [0, -6, 6, -3, 3, 0] }, { duration: 0.35 });
      if (celebrate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        confetti({ particleCount: 140, spread: 75, origin: { y: 0.6 }, colors: ["#2E5BFF", "#059669", "#D4FF3A", "#0B0D17"] });
      }
    })();
  }, []);
  return (
    <motion.div ref={scope} className="rounded-xl border-4 border-[#059669] px-5 py-2 font-black uppercase tracking-widest text-[#059669]">
      ✓ Verified on Stellar
    </motion.div>
  );
}
```

**New verified row:** the row mounts inside `AnimatePresence` with `initial={{ opacity: 0, y: -12, backgroundColor: "rgba(5,150,105,.22)" }}` and `animate={{ opacity: 1, y: 0, backgroundColor: "rgba(5,150,105,0)" }}` over 1.4 s, so it slides in and the green flash fades.

### 6.9 Parallax wall + audience chooser — `AudienceWall.tsx` (Every.org-inspired)

```tsx
"use client";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

export function AudienceWall({ columns, children }: { columns: React.ReactNode[][]; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const up = useTransform(scrollYProgress, [0, 1], [80, -220]);
  const down = useTransform(scrollYProgress, [0, 1], [-220, 80]);
  return (
    <section ref={ref} className="relative h-[110vh] overflow-hidden bg-[#0B0D17]">
      <div className="absolute inset-0 grid grid-cols-5 gap-5 px-5 opacity-45">
        {columns.map((col, i) => (
          <motion.div key={i} style={{ y: i % 2 ? down : up }} className="flex flex-col gap-5">{col}</motion.div>
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B0D17] via-transparent to-[#0B0D17]" />
      <motion.div className="relative z-10 mx-auto mt-[20vh] w-full max-w-xl rounded-[28px] bg-white p-10"
        initial={{ opacity: 0, y: 40, scale: 0.96 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, margin: "-120px" }}>
        {children /* option rows: motion.a with variants stagger; arrow whileHover={{ x: 6 }} */}
      </motion.div>
    </section>
  );
}
```

### 6.10 Sticky scrollytelling + sequential checks — `HowItWorks.tsx`, `ChecksList.tsx`

```tsx
"use client";
import { motion, useMotionValueEvent, useScroll, AnimatePresence } from "motion/react";
import { useRef, useState } from "react";

const STEPS = ["Donor signs in their wallet", "Stellar closes the ledger", "FundTrail runs 6 checks", "The total updates — once"];

export function HowItWorks({ scenes }: { scenes: React.ReactNode[] }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [step, setStep] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setStep(Math.min(3, Math.floor(v * 4))));
  return (
    <section ref={ref} className="relative h-[400vh] bg-[#0B0D17] text-white">
      <div className="sticky top-0 grid h-screen grid-cols-2 items-center gap-16 px-16">
        <ol className="space-y-6">
          {STEPS.map((s, i) => (
            <motion.li key={s} animate={{ opacity: i === step ? 1 : 0.3, x: i === step ? 0 : -8 }} className="text-4xl font-extrabold">
              <span className="mr-4 font-mono text-[#D4FF3A]">0{i + 1}</span>{s}
            </motion.li>
          ))}
        </ol>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, scale: 0.92, rotateX: 12 }} animate={{ opacity: 1, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }} transition={{ duration: 0.45 }}>
            {scenes[step]}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
```

```tsx
"use client";
import { motion } from "motion/react";

export function ChecksList({ checks }: { checks: { label: string; ok: boolean }[] }) {
  return (
    <motion.ul initial="hidden" animate="show" className="space-y-2"
      variants={{ show: { transition: { staggerChildren: 0.22, delayChildren: 0.2 } } }}>
      {checks.map((c) => (
        <motion.li key={c.label} className="flex items-center gap-3"
          variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}>
          <svg viewBox="0 0 24 24" className={`size-5 ${c.ok ? "text-[#059669]" : "text-[#BE123C]"}`} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
            <motion.path d={c.ok ? "M4 12l5 5L20 6" : "M6 6l12 12M18 6L6 18"}
              variants={{ hidden: { pathLength: 0 }, show: { pathLength: 1, transition: { duration: 0.35 } } }} />
          </svg>
          {c.label}
        </motion.li>
      ))}
    </motion.ul>
  );
}
```

### 6.11 Live verified-donation ticker — `LiveTicker.tsx`

A CSS-driven marquee (cheaper than JS, pauses on hover) fed by `GET /api/v1/activity/recent`. The list is duplicated so the loop is seamless. New items enter at the right edge.

```tsx
<div className="group overflow-hidden border-y border-[#E7E7E2] bg-[#0B0D17] py-3 text-[#D4FF3A]">
  <div className="flex w-max animate-[marquee_45s_linear_infinite] gap-10 font-mono text-sm group-hover:[animation-play-state:paused] motion-reduce:animate-none">
    {[...items, ...items].map((it, i) => <span key={i}>✓ {it.amount} USDC → {it.campaign} · {it.hashShort} · {it.ago}</span>)}
  </div>
</div>
// tailwind keyframes.marquee = { to: { transform: "translateX(-50%)" } }
```

### 6.12 Instant "incoming payment" detection while someone is watching

The campaign page opens a **browser-side Horizon stream** of its receiving account's payments. This needs no server and no Neon compute.

```ts
const es = new EventSource(`${HORIZON}/accounts/${receivingAccount}/payments?cursor=now`);
es.onmessage = (e) => {
  const p = JSON.parse(e.data);
  if (p?.to === receivingAccount) {
    addGhostRow(p);                                                     // "Detected on Stellar · verifying…" (pending style)
    fetch(`/api/v1/campaigns/${id}/refresh`, { method: "POST" });       // server verifies via ingestOperation
  }
};
```

The ghost row is a **hint only**. It turns into a real ✓ row only when the next `/updates` poll returns the server-verified record (trust rule 1). Together with the polling in DESIGN §9.9, detection while someone is watching takes about 5 s, even though there is no backend worker.

### 6.13 Magnetic CTA — `MagneticButton.tsx`

```tsx
"use client";
import { motion, useMotionValue, useSpring } from "motion/react";
import { spring } from "./tokens";

export function MagneticButton(props: React.ComponentProps<typeof motion.button>) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, spring.soft), sy = useSpring(y, spring.soft);
  return (
    <motion.button {...props} style={{ x: sx, y: sy, ...props.style }}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * 0.3); y.set((e.clientY - r.top - r.height / 2) * 0.4); }}
      onPointerLeave={() => { x.set(0); y.set(0); }}
      whileTap={{ scale: 0.94 }}
      className={`rounded-full bg-[#0B0D17] px-7 py-4 font-semibold text-[#D4FF3A] shadow-[0_10px_30px_-10px_#2E5BFF] ${props.className ?? ""}`} />
  );
}
```

### 6.14 Smaller touches (quick wins)

| Element | Motion |
|---------|--------|
| Tabs | Shared underline `motion.span layoutId="tab-underline"` with `spring.snappy` |
| Copy buttons (hash, memo, ID) | The icon morphs ⧉ → ✓ with a "Copied" tooltip pop (`AnimatePresence`) |
| Memo / Campaign ID reveal | Characters scramble through random base32, then settle left to right (40 ms per char) |
| Drawers / modals | Spring slide plus backdrop blur fade. Content staggers 30 ms per block. |
| Raw JSON expander | `animate={{ height: "auto" }}` with an opacity crossfade |
| Skeletons | Same shimmer gradient as the progress bar |
| Toasts (sonner) | Verified toasts get a tiny ✓ path draw. Failures shake once. |
| Hover underline on links | `scaleX` from left, `origin-left` |
| Dark-mode toggle (optional) | `document.startViewTransition` + circular `clip-path` reveal from the toggle |
| Number change on poll | The odometer rolls only the digits that changed. The card gets a soft green glow pulse for 1 s. |

---

## 7. Performance and accessibility budget

| Rule | Target |
|------|--------|
| Animate only `transform`, `opacity` (and `filter` **only** on hero text and the stamp) | 60 fps on a mid-range Android |
| Pause off-screen loops (`whileInView`, `useInView`) | No rAF work for invisible sections |
| Table row stagger capped at the first 15 rows | Large tables render instantly |
| Lighthouse (mobile) | Performance ≥ 90, Accessibility ≥ 95, **CLS 0** (odometers reserve width with tabular digits) |
| JS for motion | Lazy-load scrollytelling, confetti and the card arc with `next/dynamic` |
| Reduced motion | Every loop is gated. The page is fully usable and identical in content. |
| Focus | Visible 2 px `--trail` focus ring. Magnetic and tilt effects don't apply to keyboard focus. |
| Colour | Status is never shown by colour alone (icon + text). AA contrast on all badges. |

---

## 8. File map and build order

```
src/components/motion/
  tokens.ts  provider.tsx  RevealText.tsx  CardArc.tsx  TrailPath.tsx
  useLedgerHeartbeat.ts  OrbitRings.tsx  Odometer.tsx  TrailProgress.tsx
  TiltCard.tsx  MagneticButton.tsx  AudienceWall.tsx  HowItWorks.tsx
  LiveTicker.tsx  ScrambleText.tsx
src/components/trust/
  StatusBadge.tsx  VerifiedStamp.tsx  ChecksList.tsx  EvidenceDrawer.tsx  MoneyTrail.tsx  CopyChip.tsx
```

Build in this order. Each step is shippable on its own.
1. **Foundation:** tokens, provider, fonts, colour tokens, `template.tsx`.
2. **Trust primitives:** StatusBadge (+ ants), Odometer, TrailProgress, ChecksList, VerifiedStamp, CopyChip.
3. **Campaign page:** funding panel, tabs, tables with row animations, evidence drawer, polling, browser Horizon stream.
4. **Donate modal:** steps, coin flight, stamp, confetti.
5. **Landing:** RevealText, CardArc, OrbitRings + heartbeat, TrailPath, ticker, stats sentence.
6. **Landing extras:** AudienceWall, HowItWorks scrollytelling, verified-vs-self-reported section.
7. **Console:** wizard stepper, account checks with flip, disbursement preview morph, unmatched-queue fly-out.
8. **Polish:** MoneyTrail Sankey (dashed self-reported bands revealed with a `clip-path` wipe, because `pathLength` uses `stroke-dasharray` internally), reduced-motion audit, Lighthouse pass.

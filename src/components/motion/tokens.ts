export const ease = {
  out: [0.16, 1, 0.3, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
  in: [0.7, 0, 0.84, 0] as const,
};

export const spring = {
  snappy: { type: "spring", stiffness: 500, damping: 32 } as const,
  bouncy: { type: "spring", stiffness: 320, damping: 14 } as const,
  soft: { type: "spring", stiffness: 140, damping: 20 } as const,
  heavy: { type: "spring", stiffness: 60, damping: 18, mass: 1.2 } as const,
};

export const stagger = { tight: 0.03, base: 0.06, loose: 0.12 };

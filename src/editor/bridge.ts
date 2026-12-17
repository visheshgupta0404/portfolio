/** Lets the lazily loaded editor talk to the running particle scene without importing it. */
export const bridge: {
  preview: (spec: string, color: string) => void;
  release: () => void;
} = { preview: () => {}, release: () => {} };

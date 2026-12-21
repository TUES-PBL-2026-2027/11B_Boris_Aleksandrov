// Live phone formatting for Bulgarian numbers: "0888 123 456" or "+359 888 123 456".
export function formatPhone(value: string) {
  const plus = value.trim().startsWith("+");
  const digits = value.replace(/\D/g, "");
  const group = (d: string, sizes: number[]) => {
    const out: string[] = [];
    for (const n of sizes) { if (!d) break; out.push(d.slice(0, n)); d = d.slice(n); }
    return out.join(" ");
  };
  return plus ? "+" + group(digits.slice(0, 12), [3, 3, 3, 3]) : group(digits.slice(0, 10), [4, 3, 3]);
}

// Same rule the server enforces: a Bulgarian number, nine digits after 0 or +359.
export const validPhone = (value: string) => /^(0\d{9}|\+359\d{9})$/.test(value.replace(/\s/g, ""));

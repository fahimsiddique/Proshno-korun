import type { Lang } from "./i18n";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function num(n: number | string, lang: Lang) {
  const s = String(n);
  return lang === "bn" ? s.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]) : s;
}

export function timeAgo(iso: string, lang: Lang) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.floor(diff / 60000);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (lang === "bn") {
    if (m < 1) return "এইমাত্র";
    if (m < 60) return `${num(m, lang)} মিনিট আগে`;
    if (h < 24) return `${num(h, lang)} ঘণ্টা আগে`;
    return `${num(d, lang)} দিন আগে`;
  }
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${d}d ago`;
}

/** "AI আসবে ৪ঘ ১০মি পরে" / "AI joins in 4h 10m" */
export function aiCountdown(dueIso: string, lang: Lang) {
  const diff = new Date(dueIso).getTime() - Date.now();
  if (diff <= 0) return lang === "bn" ? "AI যেকোনো মুহূর্তে আসবে" : "AI joins any minute";
  const totalM = Math.ceil(diff / 60000);
  const h = Math.floor(totalM / 60);
  const m = totalM % 60;
  if (lang === "bn") {
    const parts = [h ? `${num(h, lang)}ঘ` : "", m ? `${num(m, lang)}মি` : ""].filter(Boolean).join(" ");
    return `AI আসবে ${parts} পরে`;
  }
  return `AI joins in ${[h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ")}`;
}

/** Share of the waiting period already passed (0-100). */
export function aiProgress(createdIso: string, dueIso: string) {
  const start = new Date(createdIso).getTime();
  const end = new Date(dueIso).getTime();
  if (end <= start) return 100;
  return Math.min(100, Math.max(0, Math.round(((Date.now() - start) / (end - start)) * 100)));
}

export function initials(name: string) {
  const t = name.trim();
  if (!t) return "?";
  const first = Array.from(t)[0];
  // Bangla: take the first letter (plus a following vowel sign if any)
  if (/[ঀ-৿]/.test(first)) return Array.from(t).slice(0, 2).join("").replace(/[\s]/g, "");
  return first.toUpperCase();
}

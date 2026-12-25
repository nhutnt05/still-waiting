// Privacy (docs/03 §9): strip email- and phone-shaped text from staff notes before saving.
// Pure; returns how many were removed so the caller can log the count (never the values).

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;

export function stripContacts(text: string): { text: string; removed: number } {
  let removed = 0;
  const out = text
    .replace(EMAIL, () => {
      removed++;
      return "[contact removed]";
    })
    .replace(PHONE, () => {
      removed++;
      return "[contact removed]";
    });
  return { text: out, removed };
}

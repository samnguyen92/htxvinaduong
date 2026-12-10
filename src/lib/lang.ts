/**
 * Nhận biết khách viết tiếng Việt hay tiếng Anh. Dùng chung cho bot (máy chủ) và Hộp thư (trình duyệt).
 * Mặc định tiếng Việt: chỉ coi là tiếng Anh khi có dấu hiệu rõ ràng.
 */

export type Lang = "vi" | "en";

export const LANGS: Lang[] = ["vi", "en"];

export function isLang(v: unknown): v is Lang {
  return v === "vi" || v === "en";
}

/** Có chữ cái tiếng Việt có dấu thì chắc chắn là tiếng Việt. */
const VI_CHARS = /[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i;

/** Từ tiếng Anh thông dụng trong tin nhắn hỏi thuê xe. */
const EN_WORDS = new Set(
  `hi hello hey thanks thank please pls yes no okay
  i im i'm my me we you your our us he she they it is are was were be been am do does did don't can could would should will
  what which who where when why how much many price prices cost costs rent rental rent rate rates
  car cars vehicle vehicles van vans bus seat seats seater driver drivers owner company business
  day days week weeks month months year hour hours today tomorrow weekend
  and or but with without for from about of on at by into to this that these those there here
  want need like looking available book booking hire join member contact call phone number email
  address office open opening close hotline deposit contract invoice monthly daily weekly
  any some have has had get got know tell help info information service services airport`.split(/\s+/),
);

/** Từ tiếng Việt viết không dấu hay gặp (khách gõ không dấu). Không chứa từ trùng nghĩa tiếng Anh. */
const VI_ASCII_WORDS = new Set(
  `toi minh ban anh chi em co khong ko k dc duoc cho xe thue gia bao nhieu hoi la gi nao
  oi nhe nha vay sao lam roi chua muon ve va voi cua hay thi ma nhung cac mot hai ba
  ngay thang tuan nam gio sang chieu toi nay mai hom cong ty tai xe chu gia nhap hop tac xa
  so dien thoai lien he dia chi o dau duong quan phuong cho minh xin`.split(/\s+/),
);

/**
 * "vi" | "en" khi chắc chắn, null khi không đoán được (ví dụ "ok", "7", "Innova 2022").
 */
export function detectLang(text: string): Lang | null {
  const t = text.trim();
  if (!t) return null;
  if (VI_CHARS.test(t)) return "vi";
  const words = t.toLowerCase().match(/[a-z']+/g) ?? [];
  if (!words.length) return null;
  let en = 0;
  let vi = 0;
  for (const w of words) {
    if (EN_WORDS.has(w)) en++;
    if (VI_ASCII_WORDS.has(w)) vi++;
  }
  if (vi > en) return "vi";
  if (en >= 2 && en > vi) return "en";
  // Câu rất ngắn như "Hello", "Thanks", "Price?".
  if (en === 1 && vi === 0 && words.length <= 2) return "en";
  return null;
}

/**
 * Ngôn ngữ để trả lời: theo tin nhắn mới nhất đoán được (duyệt từ mới tới cũ),
 * không đoán được thì theo gợi ý (ví dụ khách đang ở bản tiếng Anh của website), cuối cùng là tiếng Việt.
 */
export function resolveLang(textsNewestFirst: string[], hint?: Lang | null): Lang {
  for (const t of textsNewestFirst) {
    const l = detectLang(t);
    if (l) return l;
  }
  return hint ?? "vi";
}

import hljs from "highlight.js/lib/common";
/** Renklendirilmiş HTML. highlight.js kodun kendisini kaçışlar, bu yüzden güvenlidir. */
export const highlight = (code: string, lang: string) =>
  hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang, ignoreIllegals: true }).value : hljs.highlightAuto(code).value;

/** Bazı modeller sayfanın kodunu kod bloğuna almadan yazar. Bloğu tamamlar. */
export function fenceHtml(text: string): string {
  const at = text.search(/<!doctype html|<html[\s>]/i);
  if (at < 0 || (text.slice(0, at).match(/^```/gm) ?? []).length % 2 === 1) return text;
  const close = text.toLowerCase().indexOf("</html>", at);
  const end = close < 0 ? text.length : close + 7;
  const rest = text.slice(end).replace(/^\s*```\s*$/m, "");
  return `${text.slice(0, at).trimEnd()}\n\n\`\`\`html\n${text.slice(at, end)}${close < 0 ? "" : "\n```\n"}${rest}`.trimStart();
}
/** Metin açık bir kod bloğunda mı bitiyor? */
export const inCode = (text: string) => (fenceHtml(text).match(/^```/gm) ?? []).length % 2 === 1;

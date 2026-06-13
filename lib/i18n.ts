export type Translator = (key: string) => string

export function tt(t: Translator, key: string, fallback: string): string {
  const translated = t(key)
  return translated === key ? fallback : translated
}

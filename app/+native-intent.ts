// iOS paylaşımı kaydet://dataUrl=… ile açıyor, o adreste ekran yok.
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return path.includes('dataUrl=') ? '/' : path;
}

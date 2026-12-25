export const panelClass = 'min-w-0 rounded-[18px] border border-edge bg-panel'

export const buttonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-edge px-3 text-sm font-semibold transition hover:bg-white/8'

export const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#3b82f6] px-4 text-sm font-bold text-[#070c17] transition hover:bg-[#77aaff]'

export const fieldClass =
  'mt-2 min-h-11 w-full rounded-lg border border-edge bg-base px-3 text-white'

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US')
}

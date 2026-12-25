export interface ToastNoticeProps {
  message: string
}

export function ToastNotice({ message }: ToastNoticeProps) {
  return (
    <div
      role="status"
      className={`pointer-events-none fixed right-4 bottom-4 z-10 rounded-xl border border-[#39452d] bg-[#1a2419] px-4 py-3 text-sm font-bold text-[#c9f795] transition ${
        message ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {message}
    </div>
  )
}

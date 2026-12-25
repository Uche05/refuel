import { FluidFuelSilhouette } from '../components/FluidFuelSilhouette'
import { Icon } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { panelClass, primaryButtonClass } from '../components/ui/styles'

export interface ConnectPageProps {
  completionPct: number
  isConnecting: boolean
  isLiveApi: boolean
  mode: 'demo' | 'oauth'
  onConnect: () => void
}

export function Connect({
  completionPct,
  isConnecting,
  isLiveApi,
  mode,
  onConnect,
}: ConnectPageProps) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className={`${panelClass} flex flex-col items-start justify-center p-6 sm:p-9`}>
        <Logo />
        <h2 className="mt-6 max-w-[420px] text-3xl font-bold tracking-tight">
          Calories, macros, and creatine fueled by your actual Hevy workouts.
        </h2>
        <button
          className={`${primaryButtonClass} mt-6 disabled:opacity-60`}
          disabled={isConnecting}
          onClick={onConnect}
        >
          <Icon name="link" size={17} />
          {isConnecting
            ? 'Connecting...'
            : mode === 'oauth'
              ? 'Reconnect Hevy Account'
              : 'Connect with Hevy'}
          <Icon name="arrow" size={16} />
        </button>
        <div className="mt-4 flex items-center gap-2 text-sm text-muted">
          <Icon name="shield" size={17} />
          Workouts · Routines · Body Measurements (read-only)
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          {mode === 'oauth'
            ? 'Your Hevy account is connected via OAuth 2.0 (read-only). Refuel syncs workouts and body measurements through your FastAPI backend.'
            : isLiveApi
              ? 'Clicking Connect with Hevy redirects securely to hevy.com/oauth/authorize via your FastAPI backend.'
              : 'Demo mode is active (VITE_USE_MOCK_API=true). Set VITE_USE_MOCK_API=false to connect a real Hevy account.'}
        </p>
      </section>

      <section className={`${panelClass} p-5`}>
        <FluidFuelSilhouette pct={completionPct} />
        <div className="mt-3 rounded-xl border border-[#564126] bg-[#231c13] p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#ffd185]">
            <Icon name="trend" size={16} />
            Sample insight
          </div>
          <p className="mt-1 text-sm text-[#d8cbbb]">
            Volume is dipping as weight drops. Consider more pre-session carbs before changing your
            split.
          </p>
        </div>
      </section>
    </div>
  )
}

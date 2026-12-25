import { Icon } from './Icon'

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-10 place-items-center rounded-[11px] bg-lime text-[#101409]">
        <Icon name="bolt" size={23} />
      </div>
      <div>
        <div className="text-[17px] leading-tight font-extrabold tracking-[-.04em]">
          Refuel<span className="text-lime">.</span>
        </div>
        <div className="mt-0.5 text-xs font-medium text-muted">for Hevy</div>
      </div>
    </div>
  )
}

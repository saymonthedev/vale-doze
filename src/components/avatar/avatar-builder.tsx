'use client'

import {
  BaseballCapIcon,
  EyeglassesIcon,
  HandPalmIcon,
  HoodieIcon,
  MaskHappyIcon,
  ScissorsIcon,
  CardsIcon,
  CloverIcon,
} from '@phosphor-icons/react/dist/ssr'
import { useId, useRef, useState, type ComponentType } from 'react'
import { SuitIcon } from '@/components/brand/suit'
import { avatarPart, type Avatar, type AvatarKey, type Suit } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import { Truqueiro } from './truqueiro'

type TabIcon = ComponentType<{ className?: string; weight?: 'fill' | 'bold' }>

function MustacheIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn('size-[1em]', className)} aria-hidden="true">
      <path d="M12 10.1c1-1.7 2.6-2.5 4.2-2.3 2 .2 2.9 1.9 4.2 1.9.9 0 1.6-.6 2-1.5.6 4.4-2.3 7.7-6 7.7-2 0-3.5-.9-4.4-2.3-.9 1.4-2.4 2.3-4.4 2.3-3.7 0-6.6-3.3-6-7.7.4.9 1.1 1.5 2 1.5 1.3 0 2.2-1.7 4.2-1.9 1.6-.2 3.2.6 4.2 2.3Z" />
    </svg>
  )
}

const TABS: { label: string; icon: TabIcon; keys: AvatarKey[] }[] = [
  { label: 'Sinal', icon: MaskHappyIcon, keys: ['sinal'] },
  { label: 'Chapéu', icon: BaseballCapIcon, keys: ['chapeu', 'corchapeu'] },
  { label: 'Cabelo', icon: ScissorsIcon, keys: ['cabelo', 'corcabelo'] },
  { label: 'Barba', icon: MustacheIcon, keys: ['barba'] },
  { label: 'Óculos', icon: EyeglassesIcon, keys: ['oculos'] },
  { label: 'Amuleto', icon: CloverIcon, keys: ['extra'] },
  { label: 'Camisa', icon: HoodieIcon, keys: ['camisa', 'corcamisa'] },
  { label: 'Pele', icon: HandPalmIcon, keys: ['pele'] },
  { label: 'Carta', icon: CardsIcon, keys: ['fundo', 'naipe'] },
]

export function AvatarBuilder({ avatar, onChange }: { avatar: Avatar; onChange: (avatar: Avatar) => void }) {
  const [active, setActive] = useState(0)
  const id = useId()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  function moveFocus(event: React.KeyboardEvent, index: number) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = (index + step + TABS.length) % TABS.length
    setActive(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className="flex min-h-0 flex-col">
      <div role="tablist" aria-label="Partes do truqueiro" className="scroll-limpo -mx-5 flex shrink-0 gap-1.5 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {TABS.map((tab, index) => (
          <button
            key={tab.label}
            ref={(element) => {
              tabs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`${id}-t${index}`}
            aria-selected={active === index}
            aria-controls={`${id}-p`}
            tabIndex={active === index ? 0 : -1}
            onKeyDown={(event) => moveFocus(event, index)}
            onClick={(event) => {
              setActive(index)
              event.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
            }}
            className={cn(
              'flex h-11 shrink-0 items-center gap-2 rounded-full px-4 type-label text-[0.95rem] transition-colors',
              active === index ? 'bg-ivory text-ink' : 'bg-felt-800 text-fog hover:bg-felt-700 hover:text-ivory',
            )}
          >
            <tab.icon weight={active === index ? 'fill' : 'bold'} className="text-lg" />
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t${active}`} className="mt-4 flex flex-col gap-5">
        {TABS[active].keys.map((key) => (
          <PartPicker key={key} part={key} avatar={avatar} onChange={onChange} />
        ))}
      </div>
    </div>
  )
}

function PartPicker({ part, avatar, onChange }: { part: AvatarKey; avatar: Avatar; onChange: (avatar: Avatar) => void }) {
  const { label, options, swatches } = avatarPart(part)
  const name = useId()
  // Sem chapéu, a cor do chapéu não muda nada. O mesmo vale para quem é careca.
  const useless = (part === 'corchapeu' && avatar.chapeu === 'nenhum') || (part === 'corcabelo' && avatar.cabelo === 'careca' && avatar.barba === 'nenhuma')

  return (
    <fieldset className={cn('min-w-0 transition-opacity', useless && 'opacity-35')} disabled={useless}>
      <legend className={cn('mb-2.5 type-label text-[0.95rem] text-fog', !swatches && part !== 'naipe' && 'sr-only')}>{label}</legend>
      {swatches ? (
        <div className="flex flex-wrap gap-2.5">
          {options.map((option) => (
            <label key={option.value} title={option.label} className="relative size-11 cursor-pointer rounded-full has-checked:ring-3 has-checked:ring-ivory has-checked:ring-offset-3 has-checked:ring-offset-felt-900 has-focus-visible:outline-2 has-focus-visible:outline-offset-6 has-focus-visible:outline-canary">
              <input type="radio" name={name} className="absolute inset-0 cursor-pointer appearance-none opacity-0" checked={avatar[part] === option.value} onChange={() => onChange({ ...avatar, [part]: option.value })} aria-label={option.label} />
              <span className="block size-full rounded-full shadow-[inset_0_0_0_1.5px_rgb(255_255_255/.2),inset_0_-5px_8px_rgb(0_0_0/.16)]" style={{ background: swatches[option.value] }} />
            </label>
          ))}
        </div>
      ) : (
        <div className={cn('grid gap-2.5', part === 'naipe' ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-5')}>
          {options.map((option) => {
            const checked = avatar[part] === option.value
            return (
              <label key={option.value} className="group flex cursor-pointer flex-col items-center gap-1.5 text-center">
                <span
                  className={cn(
                    'relative grid aspect-square w-full place-items-center overflow-hidden rounded-[18px] transition-[background-color,box-shadow,transform] duration-150 group-active:scale-95 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-canary',
                    checked ? 'bg-felt-500 shadow-[inset_0_0_0_3px_var(--color-ivory)]' : 'bg-felt-800 group-hover:bg-felt-700',
                  )}
                >
                  <input type="radio" name={name} className="absolute inset-0 z-1 cursor-pointer appearance-none opacity-0" checked={checked} onChange={() => onChange({ ...avatar, [part]: option.value })} />
                  {part === 'naipe' ? (
                    <SuitIcon suit={option.value as Suit} className={cn('size-9', ['copas', 'ouros'].includes(option.value) ? 'text-copas-light' : 'text-ivory')} />
                  ) : (
                    <Truqueiro avatar={{ ...avatar, [part]: option.value }} id={`${name}-${option.value}`} background={false} className="absolute inset-x-[4%] bottom-0 w-[92%]" />
                  )}
                </span>
                <span className={cn('w-full truncate text-xs leading-tight', checked ? 'font-semibold text-ivory' : 'text-fog')}>{option.label}</span>
              </label>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}

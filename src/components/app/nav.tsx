'use client'

import { GearSixIcon, HouseIcon, PlusIcon, UserIcon, UsersThreeIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, type ReactNode, type Ref } from 'react'
import { Chip } from '@/components/brand/chip'
import { cn } from '@/lib/cn'

const ITEMS = [
  { href: '/dashboard', label: 'Início', icon: HouseIcon },
  { href: '/grupos', label: 'Grupos', icon: UsersThreeIcon },
  { href: '/perfil', label: 'Perfil', icon: UserIcon },
  { href: '/conta', label: 'Conta', icon: GearSixIcon },
] as const

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false
  return href === '/perfil' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
}

/** Dentro de um grupo, "nova partida" já sabe qual é o grupo. */
function newMatchHref(pathname: string | null) {
  const slug = pathname?.match(/^\/grupos\/([^/]+)/)?.[1]
  return slug && slug !== 'novo' ? `/grupos/${slug}/partidas/nova` : '/nova'
}

export function BottomNav() {
  const pathname = usePathname()
  // Montar a partida é tarefa de tela cheia: a barra dá lugar ao botão "Começar partida".
  return pathname.endsWith('/partidas/nova') ? null : <BottomBar pathname={pathname} />
}

export function BottomBar({ pathname }: { pathname: string | null }) {
  const cell = 'flex flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs type-label transition-colors'
  const link = ({ href, label, icon: Icon }: (typeof ITEMS)[number]) => {
    const active = isActive(pathname, href)
    return (
      <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={cn(cell, active ? 'text-ivory' : 'text-fog-dim')}>
        <Icon weight={active ? 'fill' : 'bold'} className="text-2xl" aria-hidden="true" />
        {label}
      </Link>
    )
  }
  return (
    // O espaço no fim da tela vem com a barra e some com ela, para ela nunca cobrir o que está embaixo.
    <div className="h-[calc(6.5rem+env(safe-area-inset-bottom))] lg:hidden">
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-ivory/10 bg-felt-950 pb-[env(safe-area-inset-bottom)] in-data-foco:hidden">
        <div className="mx-auto flex h-16 max-w-md items-stretch px-2">
          {link(ITEMS[0])}
          {link(ITEMS[1])}
          <Link href={newMatchHref(pathname)} className={cn(cell, 'relative text-ivory')}>
            <Chip tone="copas" className="absolute -top-6 left-1/2 size-15 -translate-x-1/2 drop-shadow-[0_6px_10px_rgb(0_0_0/.55)] transition-transform active:translate-y-0.5">
              <PlusIcon weight="bold" className="size-[42cqw]" aria-hidden="true" />
            </Chip>
            <span className="mt-auto mb-[0.6rem] whitespace-nowrap">Nova partida</span>
          </Link>
          {link(ITEMS[2])}
          {link(ITEMS[3])}
        </div>
      </nav>
    </div>
  )
}

export function SideNav() {
  return <SideLinks pathname={usePathname()} />
}

export function SideLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Principal" className="flex flex-col gap-1">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-11 items-center gap-3 rounded-xl px-3.5 type-label text-[0.98rem] transition-colors',
              active ? 'bg-felt-700 text-ivory' : 'text-fog hover:bg-ivory/6 hover:text-ivory',
            )}
          >
            <Icon weight={active ? 'fill' : 'bold'} className="text-xl" aria-hidden="true" />
            {label}
          </Link>
        )
      })}
      <Link
        href={newMatchHref(pathname)}
        className="mt-3 flex h-12 items-center justify-center gap-2 rounded-xl bg-copas type-label text-ivory shadow-[0_3px_0_var(--color-copas-dark)] transition-transform hover:bg-[#e44537] active:translate-y-[3px] active:shadow-none"
      >
        <PlusIcon weight="bold" aria-hidden="true" />
        Nova partida
      </Link>
    </nav>
  )
}

/** Abas do grupo. A aba atual fica marcada no pano. */
export function Tabs({ label, items }: { label: string; items: { href: string; label: ReactNode }[] }) {
  const pathname = usePathname()
  const bar = useRef<HTMLElement>(null)
  // Com a letra do aparelho aumentada, as abas passam da tela. A atual fica sempre à vista.
  useEffect(() => {
    const current = bar.current?.querySelector<HTMLElement>('[aria-current]')
    if (bar.current && current) bar.current.scrollLeft = current.offsetLeft - (bar.current.clientWidth - current.offsetWidth) / 2
  }, [pathname])
  return <TabLinks ref={bar} label={label} items={items} pathname={pathname} />
}

export function TabLinks({ ref, label, items, pathname }: { ref?: Ref<HTMLElement>; label: string; items: { href: string; label: ReactNode }[]; pathname: string | null }) {
  return (
    <nav
      ref={ref}
      aria-label={label}
      className="scroll-limpo relative -mx-4 flex justify-between gap-3 overflow-x-auto border-b border-ivory/12 px-4 sm:-mx-6 sm:justify-start sm:gap-6 sm:px-6 lg:mx-0 lg:px-0"
    >
      {items.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex h-12 shrink-0 items-center type-label text-[1.02rem] transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:rounded-t-full after:transition-colors',
              active ? 'text-ivory after:bg-canary' : 'text-fog hover:text-ivory',
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

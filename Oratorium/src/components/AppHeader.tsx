import { Link, NavLink } from 'react-router-dom'

const NAV_LINK = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3 py-1 text-sm transition ${
    isActive
      ? 'bg-amber-100 font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
      : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300 dark:hover:bg-white/5'
  }`

export function AppHeader() {
  return (
    <header className="border-b border-black/5 bg-white/80 backdrop-blur dark:border-white/10 dark:bg-neutral-950/80">
      <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 py-3 xl:px-6">
        <Link to="/hoje" className="flex items-center gap-2">
          <img src="/icon-source.svg" alt="" className="h-7 w-7 rounded-md" />
          <span className="font-serif-reading text-lg text-neutral-900 dark:text-neutral-50">Oratorium</span>
        </Link>
        <nav aria-label="Seções" className="ml-auto flex gap-1">
          <NavLink to="/hoje" className={NAV_LINK}>
            Hoje
          </NavLink>
          <NavLink to="/mes" className={NAV_LINK}>
            O mês
          </NavLink>
          <NavLink to="/santos" className={NAV_LINK}>
            Santos
          </NavLink>
          <NavLink to="/missal/votivas" className={NAV_LINK}>
            Votivas
          </NavLink>
        </nav>
      </div>
    </header>
  )
}

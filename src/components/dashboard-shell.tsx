import { type ReactNode, useEffect, useState } from 'react'
import { ChevronDown, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X, type LucideIcon } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { NavLink, Outlet, useLocation } from 'react-router'

import { PageBreadcrumbs } from '@/components/page-breadcrumbs'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export interface DashboardNavChild {
  to: string
  label: string
  end?: boolean
}

export interface DashboardNavLink {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  children?: readonly DashboardNavChild[]
}

export function DashboardShell({
  areaLabel,
  links,
  name,
  email,
  contextLabel,
  contextControl,
  onSignOut,
}: {
  areaLabel: string
  links: readonly DashboardNavLink[]
  name: string
  email: string
  contextLabel?: string
  contextControl?: ReactNode
  onSignOut: () => void
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)')
    const closeDrawer = () => {
      if (desktop.matches) setDrawerOpen(false)
    }
    desktop.addEventListener('change', closeDrawer)
    return () => desktop.removeEventListener('change', closeDrawer)
  }, [])

  return (
    <div className="flex h-svh overflow-hidden bg-background print:h-auto print:overflow-visible">
      <aside
        className={cn(
          'hidden h-full shrink-0 flex-col border-r bg-card transition-[width] duration-200 md:flex print:hidden',
          collapsed ? 'w-16' : 'w-56',
        )}
      >
        <SidebarBody areaLabel={areaLabel} links={links} collapsed={collapsed} />
        <div className="border-t p-2">
          <Button
            type="button"
            variant="ghost"
            size={collapsed ? 'icon' : 'default'}
            className={cn('w-full', collapsed ? 'px-0' : 'justify-start')}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((open) => !open)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            {collapsed ? <span className="sr-only">Expand sidebar</span> : 'Collapse'}
          </Button>
        </div>
      </aside>
      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogPortal>
          <DialogOverlay />
          <DialogPrimitive.Content
            data-slot="sidebar-drawer"
            className="fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[calc(100%-2rem)] flex-col gap-4 border-r bg-card p-4 outline-none data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <DialogTitle className="text-2xl leading-tight font-[560] tracking-tight text-foreground">
                  RunSchool
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs">{areaLabel}</DialogDescription>
              </div>
              <DialogClose asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Close menu">
                  <X />
                </Button>
              </DialogClose>
            </div>
            <SidebarBody
              areaLabel={areaLabel}
              links={links}
              showBrand={false}
              onNavigate={() => setDrawerOpen(false)}
            />
          </DialogPrimitive.Content>
        </DialogPortal>
      </Dialog>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 flex-wrap items-center gap-3 border-b px-4 py-3 print:hidden">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu />
          </Button>
          <PageBreadcrumbs className="min-w-0 flex-1" />
          {contextControl ? (
            <div className="min-w-0">{contextControl}</div>
          ) : contextLabel ? (
            <p className="hidden min-w-0 truncate text-sm text-muted-foreground lg:block">{contextLabel}</p>
          ) : null}
          <AccountMenu name={name} email={email} onSignOut={onSignOut} />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-4 print:overflow-visible print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function SidebarBody({
  areaLabel,
  links,
  collapsed = false,
  showBrand = true,
  onNavigate,
}: {
  areaLabel: string
  links: readonly DashboardNavLink[]
  collapsed?: boolean
  showBrand?: boolean
  onNavigate?: () => void
}) {
  return (
    <>
      {showBrand && !collapsed ? (
        <div className="px-5 py-6">
          <p className="text-2xl leading-tight font-[560] tracking-tight">RunSchool</p>
          <p className="mt-1 text-xs text-muted-foreground">{areaLabel}</p>
        </div>
      ) : null}
      <nav className={cn('flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto', collapsed ? 'px-2 pt-3' : 'px-3')}>
        {links.map((link) => (
          <ShellNavLink key={link.to} {...link} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
      </nav>
    </>
  )
}

function AccountMenu({
  name,
  email,
  onSignOut,
}: {
  name: string
  email: string
  onSignOut: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="icon"
          className="rounded-full text-sm"
          aria-label={`Account menu for ${name || 'account'}`}
        >
          {initials(name)}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-sm font-medium text-foreground">{name}</span>
          {email ? <span className="block text-xs text-muted-foreground">{email}</span> : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSignOut}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ShellNavLink({
  to,
  label,
  icon: Icon,
  end,
  children,
  collapsed = false,
  onNavigate,
}: DashboardNavLink & { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const childActive = children?.some((child) => childIsActive(pathname, child)) ?? false
  if (children?.length && collapsed) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            title={label}
            aria-label={label}
            className={cn(
              'flex w-full cursor-pointer items-center justify-center rounded-lg px-2 py-2 text-sm transition-colors',
              childActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start">
          {children.map((child) => (
            <DropdownMenuItem key={child.to} asChild>
              <NavLink to={child.to} end={child.end} onClick={onNavigate}>
                {child.label}
              </NavLink>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  if (!children?.length) {
    return (
      <NavLink
        to={to}
        end={end}
        title={collapsed ? label : undefined}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors',
            collapsed && 'justify-center px-2',
            isActive
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )
        }
      >
        <Icon />
        <span className={cn(collapsed && 'sr-only')}>{label}</span>
      </NavLink>
    )
  }

  return (
    <NavDropdown label={label} icon={Icon} openByDefault={childActive}>
      {children.map((child) => (
        <NavLink
          key={child.to}
          to={child.to}
          end={child.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'rounded-lg py-2 pr-3 pl-9 text-sm whitespace-nowrap transition-colors',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )
          }
        >
          {child.label}
        </NavLink>
      ))}
    </NavDropdown>
  )
}

function NavDropdown({
  label,
  icon: Icon,
  openByDefault,
  children,
}: {
  label: string
  icon: LucideIcon
  openByDefault: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(openByDefault)
  const [wasActive, setWasActive] = useState(openByDefault)
  if (openByDefault !== wasActive) {
    setWasActive(openByDefault)
    if (openByDefault) setOpen(true)
  }

  return (
    <div className="flex flex-col gap-0.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
          openByDefault
            ? 'text-foreground'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )}
      >
        <Icon />
        <span className="flex-1 text-left">{label}</span>
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open ? children : null}
    </div>
  )
}

function childIsActive(pathname: string, child: DashboardNavChild) {
  if (child.end) return pathname === child.to
  return pathname === child.to || pathname.startsWith(`${child.to}/`)
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

import { Outlet } from 'react-router'
import { useMe } from '@/features/auth/api/queries'
import { ThemeToggle } from '@/shared/ui/molecules/ThemeToggle'
import { ToastHost } from '@/shared/ui/molecules/Toast'
import { AppShell } from '@/shared/ui/organisms/AppShell'
import { AppSheets } from './AppSheets'
import { sidebarNav, tabNav } from './navigation'
import { useOpenEntry } from './useOpenEntry'

/** The signed-in frame: navigation, the routed page, and the global toast. */
export function AppLayout() {
  const me = useMe()
  const { openNew } = useOpenEntry()
  return (
    <>
      <AppShell
        nav={sidebarNav}
        tabs={tabNav}
        onNew={openNew}
        footer={
          <>
            <ThemeToggle compact />
            {me.data ? <span>{me.data.email}</span> : null}
          </>
        }
      >
        <Outlet />
      </AppShell>
      <AppSheets />
      <ToastHost />
    </>
  )
}

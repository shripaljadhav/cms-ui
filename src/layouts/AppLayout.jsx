import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/common/Sidebar'
import Topbar from '../components/common/Topbar'
import { PRODUCT_UI } from '../config/productUi'

export default function AppLayout() {
  useEffect(() => {
    if (!PRODUCT_UI) return
    document.documentElement.setAttribute('data-ui', 'studio')
    return () => document.documentElement.removeAttribute('data-ui')
  }, [])

  return (
    <div className="app-layout" data-ui={PRODUCT_UI ? 'studio' : undefined}>
      <Sidebar />
      <div className="app-main">
        <Topbar />
        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
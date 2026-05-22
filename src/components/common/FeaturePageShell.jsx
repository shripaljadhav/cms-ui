import { PRODUCT_UI } from '../../config/productUi'

/** Page chrome: title, optional actions. Marketing subtitles/eyebrows only in demo mode. */
export default function FeaturePageShell({ eyebrow, title, subtitle, actions, children }) {
  const showEyebrow = !PRODUCT_UI && eyebrow
  const showSubtitle = !PRODUCT_UI && subtitle

  const showHeader = !PRODUCT_UI || actions

  return (
    <div className="page-shell">
      {showHeader ? (
        <div className={`page-header-card ${PRODUCT_UI ? 'page-header-card--compact' : ''}`}>
          <div className="page-header-content">
            <div>
              {showEyebrow ? <p className="section-eyebrow">{eyebrow}</p> : null}
              {!PRODUCT_UI ? <h1 className="page-title">{title}</h1> : null}
              {showSubtitle ? <p className="page-subtitle">{subtitle}</p> : null}
            </div>
            {actions ? <div className="page-header-actions">{actions}</div> : null}
          </div>
        </div>
      ) : null}
      {children}
    </div>
  )
}

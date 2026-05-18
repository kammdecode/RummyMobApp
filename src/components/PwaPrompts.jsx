import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function PwaPrompts() {
  const [installEvent, setInstallEvent] = useState(null)
  const [showInstall, setShowInstall] = useState(false)
  const [iosHint, setIosHint] = useState(false)

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker
  } = useRegisterSW({
    onRegisterError(err) { console.warn('SW register error', err) }
  })

  useEffect(() => {
    // Don't prompt if already installed
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    if (isStandalone) return

    const dismissedAt = Number(localStorage.getItem('pwa.installDismissedAt') || 0)
    const recentlyDismissed = Date.now() - dismissedAt < 7 * 24 * 60 * 60 * 1000

    const handler = (e) => {
      e.preventDefault()
      setInstallEvent(e)
      if (!recentlyDismissed) setShowInstall(true)
    }
    window.addEventListener('beforeinstallprompt', handler)

    // iOS Safari has no beforeinstallprompt — show a hint instead.
    const ua = window.navigator.userAgent.toLowerCase()
    const isIOS = /iphone|ipad|ipod/.test(ua) && !window.MSStream
    const isSafari = /^((?!chrome|android|crios|fxios).)*safari/.test(ua)
    if (isIOS && isSafari && !recentlyDismissed) setIosHint(true)

    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const accept = async () => {
    if (!installEvent) return
    installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome !== 'accepted') {
      localStorage.setItem('pwa.installDismissedAt', String(Date.now()))
    }
    setShowInstall(false)
    setInstallEvent(null)
  }

  const dismissInstall = () => {
    localStorage.setItem('pwa.installDismissedAt', String(Date.now()))
    setShowInstall(false)
    setIosHint(false)
  }

  return (
    <>
      {showInstall && (
        <div className="pwa-toast install">
          <div>
            <b>Install Rummy Scorer</b>
            <div className="muted">Add to your home screen for quick access &amp; offline play.</div>
          </div>
          <div className="row">
            <button className="ghost-sm" onClick={dismissInstall}>Not now</button>
            <button className="primary" onClick={accept}>Install</button>
          </div>
        </div>
      )}
      {iosHint && (
        <div className="pwa-toast install">
          <div>
            <b>Install on iPhone</b>
            <div className="muted">Tap <span aria-label="Share">⬆️</span> then <b>“Add to Home Screen”</b>.</div>
          </div>
          <button className="ghost-sm" onClick={dismissInstall}>Got it</button>
        </div>
      )}
      {offlineReady && (
        <div className="pwa-toast info">
          <span>✅ Ready to work offline</span>
          <button className="ghost-sm" onClick={() => setOfflineReady(false)}>Dismiss</button>
        </div>
      )}
      {needRefresh && (
        <div className="pwa-toast update">
          <span>🔄 A new version is available</span>
          <div className="row">
            <button className="ghost-sm" onClick={() => setNeedRefresh(false)}>Later</button>
            <button className="primary" onClick={() => updateServiceWorker(true)}>Reload</button>
          </div>
        </div>
      )}
    </>
  )
}

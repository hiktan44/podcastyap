'use client'

import Script from 'next/script'
import { useEffect } from 'react'

export const SESYAZ_AGENT_ID = '34d3a7f0'
export const SESYAZ_SCRIPT_SRC = 'https://sesyaz.com/voice-bot.js'
export const SESYAZ_CONFIG_ID = 'sesyaz-podcastyap-config'
export const SESYAZ_SCRIPT_ID = 'sesyaz-podcastyap-widget'

const panelConfig = `
  window.VoiceBotConfig = {
    position: 'bottom-right',
    offsetBottom: 20,
    offsetX: 20,
    appUrl: 'https://sesyaz.com/?embed=true&agent=${SESYAZ_AGENT_ID}'
  };
`

function widgetRoot() {
  return document.getElementById('voice-bot-container')
}

function hideLandingWidget() {
  const widget = widgetRoot()
  widget?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.click()
  const frame = widget?.querySelector<HTMLIFrameElement>('iframe')
  if (frame && frame.getAttribute('src') !== 'about:blank') {
    frame.dataset.landingSrc = frame.src
    frame.src = 'about:blank'
  }
  if (widget) widget.style.display = 'none'
}

function showLandingWidget() {
  const widget = widgetRoot()
  if (widget) widget.style.display = ''
  const current = document.querySelector<HTMLIFrameElement>('#voice-bot-container iframe[data-landing-src]')
  if (current?.dataset.landingSrc) {
    current.src = current.dataset.landingSrc
    delete current.dataset.landingSrc
  }
}

export function SesyazLandingEmbed() {
  useEffect(() => {
    let active = true
    showLandingWidget()

    // voice-bot.js gövdeye kendi kabını ekler; iniş sayfasından çıkıldıktan sonra
    // yüklenirse diğer sayfalarda görünmesin.
    const observer = new MutationObserver(() => {
      if (!active) hideLandingWidget()
      else showLandingWidget()
    })
    observer.observe(document.body, { childList: true })

    return () => {
      active = false
      observer.disconnect()
      hideLandingWidget()
    }
  }, [])

  return (
    <div id="podcastyap-public-assistant" hidden>
      <Script id={SESYAZ_CONFIG_ID} strategy="afterInteractive">{panelConfig}</Script>
      <Script id={SESYAZ_SCRIPT_ID} src={SESYAZ_SCRIPT_SRC} strategy="afterInteractive" />
    </div>
  )
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SESYAZ_AGENT_ID, SESYAZ_CONFIG_ID, SESYAZ_SCRIPT_ID, SESYAZ_SCRIPT_SRC } from '@/components/landing/SesyazLandingEmbed'

test('Sesyaz gömülü kodu standart ajan kimliğini kullanır', () => {
  assert.equal(SESYAZ_AGENT_ID, '34d3a7f0')
  assert.equal(SESYAZ_SCRIPT_SRC, 'https://sesyaz.com/voice-bot.js')
  assert.equal(SESYAZ_CONFIG_ID, 'sesyaz-podcastyap-config')
  assert.equal(SESYAZ_SCRIPT_ID, 'sesyaz-podcastyap-widget')
})

test('Sesyaz yalnızca kamuya açık ana sayfaya eklenir ve betik kimlikleri tektir', () => {
  const home = readFileSync(new URL('../src/app/page.tsx', import.meta.url), 'utf8')
  const layout = readFileSync(new URL('../src/app/layout.tsx', import.meta.url), 'utf8')
  const embed = readFileSync(new URL('../src/components/landing/SesyazLandingEmbed.tsx', import.meta.url), 'utf8')
  const nextConfig = readFileSync(new URL('../next.config.js', import.meta.url), 'utf8')

  assert.match(home, /SesyazLandingEmbed/)
  assert.doesNotMatch(layout, /sesyaz\.com|VoiceBotConfig|SesyazLandingEmbed/)
  assert.match(embed, /agent=\$\{SESYAZ_AGENT_ID\}/)
  assert.match(embed, /id=\{SESYAZ_CONFIG_ID\}/)
  assert.match(embed, /id=\{SESYAZ_SCRIPT_ID\}/)
  assert.match(embed, /src=\{SESYAZ_SCRIPT_SRC\}/)
  assert.doesNotMatch(nextConfig, /Content-Security-Policy|Permissions-Policy/)
})

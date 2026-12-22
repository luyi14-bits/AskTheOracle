// Run with node tests/pwa.mjs and Playwright Chromium. CHROMIUM_PATH is optional.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { once } from 'node:events'

const { chromium } = createRequire(import.meta.url)('playwright')
const root = new URL('../', import.meta.url)
const prefix = '/AskTheOracle/'
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
    '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' }
const files = ['index.html', 'ui/base.css', 'ui/ritual.css', 'ui/app.js', 'ui/dial.js',
    'ui/motion.css', 'ui/motion.js', 'ui/daily.js', 'ui/lot.js', 'ui/forms.js', 'ui/toss.js', 'LICENSE',
    'js/stroke-data.js', 'js/plain-data.js', 'js/gua-data.js', 'js/journal.js', 'js/bazi.js', 'js/interpretation.js', 'vendor/lunar-1.7.9/lunar.js', 'art/coins.svg', 'art/night.webp', 'art/night-portrait.webp',
  'ui/reading.css', 'vendor/type/ma.woff2', 'vendor/type/noto.woff2',
    'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.json']
const site = new Map()
for (const file of [...files, 'sw.js']) site.set(file, await readFile(new URL(file, root)))
const manifest = JSON.parse(site.get('manifest.json'))
for (const size of [192, 512]) {
    const icon = manifest.icons.find(i => i.type === 'image/png' && i.sizes === size + 'x' + size)
    const data = site.get(icon.src)
    assert.equal(data.readUInt32BE(16), size)
    assert.equal(data.readUInt32BE(20), size)
}

let revision = 'initial'
const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    if (path === '/other/' || req.method !== 'GET') return res.end('network')
    const file = path.slice(prefix.length) || 'index.html'
    if (!path.startsWith(prefix) || !site.has(file) ||
        (revision === 'incomplete' && file === 'js/plain-data.js')) {
        res.writeHead(404).end()
        return
    }
    let body = site.get(file)
    if (file === 'sw.js' && revision !== 'initial') {
        // Simulate two future deployments without writing into the checkout.
        body = body.toString().replace(/(const cacheName = prefix \+ ')[^']+/, '$1' + revision)
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', types[extname(file)] || 'text/plain; charset=utf-8')
    if (file === 'index.html') res.setHeader('X-Revision', revision)
    res.end(body)
})
const browser = await chromium.launch({
    headless: true, args: ['--mute-audio'], executablePath: process.env.CHROMIUM_PATH || undefined
})
try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const scope = 'http://127.0.0.1:' + server.address().port + prefix
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => {
        if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) errors.push(msg.text())
    })
    await page.goto(new URL('/other/', scope).href)
    const sibling = 'asktheoracle:' + new URL('/other/', scope).href + ':old'
    await page.evaluate(async ({ scope, sibling }) => {
        const cache = await caches.open(sibling)
        await cache.put('/other/', new Response('stale'))
        await cache.put(scope + 'js/plain-data.js', new Response('wrong app'))
        await caches.open('asktheoracle:' + scope + ':old')
    }, { scope, sibling })

    // Do not register from the test: a broken CSP or app bootstrap must fail here.
    await page.goto(scope)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), scope)
    assert.equal(await page.evaluate(async () => (await fetch('/other/')).text()), 'network')
    assert.equal(await page.evaluate(async () => (await fetch('./', { method: 'POST' })).text()), 'network')
    const names = await page.evaluate(() => caches.keys())
    assert(names.includes(sibling))
    assert(!names.includes('asktheoracle:' + scope + ':old'))
    const initial = names.find(n => n.startsWith('asktheoracle:' + scope + ':'))
    assert(initial)

    async function update(next) {
        revision = next
        return page.evaluate(async () => {
            const registration = await navigator.serviceWorker.ready
            await registration.update()
            const worker = registration.installing || registration.waiting || registration.active
            return new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error('worker update timed out')), 10000)
                function check() {
                    if (worker.state === 'activated' || worker.state === 'redundant') {
                        clearTimeout(timer)
                        resolve(worker.state)
                    }
                }
                worker.addEventListener('statechange', check)
                check()
            })
        })
    }
    assert.equal(await update('incomplete'), 'redundant')
    assert((await page.evaluate(() => caches.keys())).includes(initial))
    await context.setOffline(true)
    const lastGood = await page.goto(scope + '?interrupted')
    assert.equal(lastGood.headers()['x-revision'], 'initial')
    assert.equal(await page.evaluate(() => Object.keys(PLAIN_DATA).length), 64)
    await context.setOffline(false)
    assert.equal(await update('complete'), 'activated')
    const after = await page.evaluate(() => caches.keys())
    assert.deepEqual(after.sort(), [sibling, 'asktheoracle:' + scope + ':complete'].sort())
    const live = await page.goto(scope + 'index.html?source=update')
    assert.equal(live.headers()['x-revision'], 'complete')

    await context.setOffline(true)
    for (const url of [scope + '?from=home', scope + 'index.html?lang=zh']) {
        const response = await page.goto(url)
        assert(response.fromServiceWorker())
        assert.equal(await page.evaluate(() => Object.keys(PLAIN_DATA).length), 64)
    }
    await page.locator('#tab-daily').click()
    await page.locator('#btn-daily-cast').click()
    await page.locator('#result').waitFor({ state: 'visible' })
    assert((await page.locator('#gua-name').innerText()).trim())
    await page.locator('#btn-save').click()
    await page.reload()
    await page.locator('#btn-journal').click()
    await page.locator('#journal-list summary').waitFor({ state: 'visible' })
    assert.equal(await page.locator('#journal-list summary').count(), 1)
    await page.locator('#journal-list summary').first().click()
    // The native details toggle event queues lazy content after the click.
    await page.locator('#journal-list .reading-extra > summary').first().click()
    await page.locator('#journal-list .yao-line-item').last().waitFor({ state: 'visible' })
    assert.equal(await page.locator('#journal-list .yao-line-item').count(), 6)
    await page.locator('#btn-close').click()
    await page.locator('#tab-birth').click()
    for (const [key, value] of Object.entries({year: 2024, month: 2, day: 10, hour: 13, minute: 30})) {
        await page.fill('#birth-' + key, String(value))
    }
    await page.selectOption('#birth-city', '乌鲁木齐')
    await page.click('#btn-birth-cast')
    assert.match(await page.locator('.chart-clock').innerText(), /11:06/)
    assert.deepEqual(await page.locator('.chart tr:nth-child(2) td').allTextContents(), ['甲辰', '丙寅', '甲辰', '庚午'])
    const hashes = await page.evaluate(async paths => Promise.all(paths.map(async path => {
        const r = await fetch(path + '?v=offline')
        if (!r.ok) throw new Error('Missing offline asset ' + path)
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer())))
    })), files)
    files.forEach((file, index) => {
        assert.deepEqual(Buffer.from(hashes[index]), createHash('sha256').update(site.get(file)).digest(), file)
    })
    assert.deepEqual(errors, [])
    console.log('PWA OK: app registration, nested scope, cache isolation, failed and successful upgrade, offline daily reading, journal re-open + ' +
        files.length + ' resources including 64 explanations, both PNG sizes')
} finally {
    await browser.close()
    server.close()
}

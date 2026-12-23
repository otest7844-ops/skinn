import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import { io as createSocket } from 'socket.io-client'
import { createMosswingServer } from './server.mjs'

function emitAck(socket, event, payload = {}) {
  return new Promise((resolve) => socket.emit(event, payload, resolve))
}

function waitFor(socket, event, predicate = () => true, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, listener)
      reject(new Error(`Timed out waiting for ${event}`))
    }, timeout)
    function listener(payload) {
      if (!predicate(payload)) return
      clearTimeout(timer)
      socket.off(event, listener)
      resolve(payload)
    }
    socket.on(event, listener)
  })
}

test('reports live online player counts per game without exposing player profiles', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })

  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, {
      transports: ['websocket'],
      reconnection: false,
    })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const first = await connect()
  const second = await connect()
  const created = await emitAck(first, 'arena:room:create', { game: 'ping-pong', name: 'Joueur A' })
  assert.equal(created.ok, true)
  const joined = await emitAck(second, 'arena:room:join', {
    game: 'ping-pong',
    code: created.code,
    name: 'Joueur B',
  })
  assert.equal(joined.ok, true)

  const aliasPlayer = await connect()
  const aliasRoom = await emitAck(aliasPlayer, 'arena:room:create', {
    game: 'tic-tac-toe',
    name: 'Joueur C',
  })
  assert.equal(aliasRoom.ok, true)

  const response = await fetch(`http://127.0.0.1:${address.port}/api/arcade/online`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const payload = await response.json()
  assert.deepEqual(Object.keys(payload), ['counts'])
  assert.equal(payload.counts['ping-pong'], 2)
  assert.equal(payload.counts['tic-tac-toe'], 1)
  assert.equal(payload.counts['quantum-duel'], 1)
  assert.equal(payload.counts['kiko-quest'], 0)
})

test('allows the configured frontend origin for Socket.IO and rejects unknown origins', async (context) => {
  const previousAllowedOrigins = process.env.AUTH_ALLOWED_ORIGINS
  process.env.AUTH_ALLOWED_ORIGINS = 'https://skinn-app.onrender.com'
  const server = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    seasonalDatabasePath: ':memory:',
  })
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
    if (previousAllowedOrigins === undefined) delete process.env.AUTH_ALLOWED_ORIGINS
    else process.env.AUTH_ALLOWED_ORIGINS = previousAllowedOrigins
  })

  const address = await server.start()
  const url = `http://127.0.0.1:${address.port}`

  async function connectWithOrigin(origin) {
    const socket = createSocket(url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Origin: origin },
    })
    sockets.push(socket)

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        socket.disconnect()
        reject(new Error('Timed out waiting for the Socket.IO origin check'))
      }, 3000)
      socket.once('connect', () => {
        clearTimeout(timeout)
        resolve({ connected: true, error: null })
      })
      socket.once('connect_error', (error) => {
        clearTimeout(timeout)
        resolve({ connected: false, error: error.message })
      })
    })
  }

  assert.deepEqual(await connectWithOrigin('https://skinn-app.onrender.com'), {
    connected: true,
    error: null,
  })
  assert.deepEqual(await connectWithOrigin('https://untrusted.example'), {
    connected: false,
    error: 'Origine non autorisée.',
  })
})

test('verifies the NOX papyrus code on the server without returning its verifier', async (context) => {
  const code = 'a-test-papyrus-code'
  const codeHash = createHash('sha256').update(code).digest('hex')
  const gameServer = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    robotPapyrusCodeHash: codeHash,
  })
  const address = await gameServer.start()
  context.after(() => gameServer.stop())
  const url = `http://127.0.0.1:${address.port}/api/robot/verify-code`
  const headers = { 'Content-Type': 'application/json' }

  const validCode = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ code }),
  })
  assert.equal(validCode.status, 200)
  assert.deepEqual(await validCode.json(), { ok: true })
  assert.equal(validCode.headers.get('cache-control'), 'no-store')

  const invalidCode = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ code: 'wrong-code' }),
  })
  assert.equal(invalidCode.status, 401)
  assert.equal((await invalidCode.json()).error, 'Code incorrect. Réessaie.')

  const invalidPayload = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ code: 123 }),
  })
  assert.equal(invalidPayload.status, 400)
})

test('reports an unconfigured NOX papyrus code verifier', async (context) => {
  const gameServer = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    robotPapyrusCodeHash: null,
  })
  const address = await gameServer.start()
  context.after(() => gameServer.stop())

  const response = await fetch(`http://127.0.0.1:${address.port}/api/robot/verify-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'anything' }),
  })
  assert.equal(response.status, 503)
})

test('requires a configured admin password before enabling admin login', async (context) => {
  const gameServer = createMosswingServer({ port: 0, authDatabasePath: ':memory:', adminPassword: null })
  const address = await gameServer.start()
  context.after(() => gameServer.stop())

  const response = await fetch(`http://127.0.0.1:${address.port}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '2008', password: 'anything' }),
  })

  assert.equal(response.status, 503)
  assert.match((await response.json()).error, /not configured|n’est pas configuré/i)
})

test('limits repeated admin login failures by client address', async (context) => {
  const gameServer = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    adminPassword: 'a-test-admin-password',
  })
  const address = await gameServer.start()
  context.after(() => gameServer.stop())
  const url = `http://127.0.0.1:${address.port}/api/admin/login`

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: '2008', password: 'wrong-password' }),
    })
    assert.equal(response.status, 401)
  }

  const limited = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '2008', password: 'a-test-admin-password' }),
  })
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers.get('retry-after')) > 0)
})

test('publishes maintenance status and labels admin financial metrics as simulated', async (context) => {
  const gameServer = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    seasonalDatabasePath: ':memory:',
    adminPassword: 'a-test-admin-password',
  })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
  context.after(async () => {
    socket.disconnect()
    await gameServer.stop()
  })
  await once(socket, 'connect')

  const publicInitial = await fetch(`${url}/api/site/status`)
  assert.equal(publicInitial.status, 200)
  assert.equal(publicInitial.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await publicInitial.json(), { maintenanceEnabled: false })

  const login = await fetch(`${url}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '2008', password: 'a-test-admin-password' }),
  })
  const { token } = await login.json()
  const headers = { Authorization: `Bearer ${token}` }
  const stateResponse = await fetch(`${url}/api/admin/state`, { headers })
  const state = await stateResponse.json()
  assert.equal(stateResponse.status, 200)
  assert.equal(state.finance.simulated, true)
  assert.equal(state.analytics.totalUsers, 0)
  assert.equal(state.analytics.inactiveUsers, 0)
  assert.equal(state.analytics.registrationTrend.length, 12)

  const maintenanceEvent = waitFor(socket, 'site:maintenance')
  const changed = await fetch(`${url}/api/admin/maintenance`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled: true }),
  })
  assert.equal(changed.status, 200)
  assert.deepEqual(await maintenanceEvent, { enabled: true })
  assert.deepEqual(await (await fetch(`${url}/api/site/status`)).json(), { maintenanceEnabled: true })
})

test('protects admin routes with revocable, server-issued sessions', async (context) => {
  const gameServer = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    adminPassword: 'a-test-admin-password',
  })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  context.after(() => gameServer.stop())

  const stateWithoutAuth = await fetch(`${url}/api/admin/state`)
  assert.equal(stateWithoutAuth.status, 401)

  const maintenanceWithoutAuth = await fetch(`${url}/api/admin/maintenance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled: true }),
  })
  assert.equal(maintenanceWithoutAuth.status, 401)

  const invalidLogin = await fetch(`${url}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '2008', password: 'wrong-password' }),
  })
  assert.equal(invalidLogin.status, 401)

  const login = await fetch(`${url}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '2008', password: 'a-test-admin-password' }),
  })
  assert.equal(login.status, 200)
  const { token } = await login.json()
  assert.match(token, /^[A-Za-z0-9_-]{43}$/)

  const headers = { Authorization: `Bearer ${token}` }
  const stateWithAuth = await fetch(`${url}/api/admin/state`, { headers })
  assert.equal(stateWithAuth.status, 200)
  assert.equal((await stateWithAuth.json()).maintenanceEnabled, false)

  const maintenanceWithAuth = await fetch(`${url}/api/admin/maintenance`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled: true }),
  })
  assert.equal(maintenanceWithAuth.status, 200)
  assert.equal((await maintenanceWithAuth.json()).maintenanceEnabled, true)

  const invalidMaintenanceValue = await fetch(`${url}/api/admin/maintenance`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled: 'false' }),
  })
  assert.equal(invalidMaintenanceValue.status, 400)

  const allowedPreflight = await fetch(`${url}/api/admin/state`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  })
  assert.equal(allowedPreflight.status, 204)
  assert.equal(allowedPreflight.headers.get('access-control-allow-headers'), 'Authorization, Content-Type')

  const rejectedPreflight = await fetch(`${url}/api/admin/state`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://untrusted.example',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  })
  assert.equal(rejectedPreflight.status, 403)
  assert.equal(rejectedPreflight.headers.get('access-control-allow-origin'), null)

  const logout = await fetch(`${url}/api/admin/logout`, { method: 'POST', headers })
  assert.equal(logout.status, 204)
  const stateAfterLogout = await fetch(`${url}/api/admin/state`, { headers })
  assert.equal(stateAfterLogout.status, 401)
})

test('shares seasonal event configuration through the public and protected admin API', async (context) => {
  const gameServer = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    seasonalDatabasePath: ':memory:',
    adminPassword: 'a-test-admin-password',
  })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await gameServer.stop()
  })

  const publicInitial = await fetch(`${url}/api/seasonal-events`)
  assert.equal(publicInitial.status, 200)
  assert.deepEqual(await publicInitial.json(), { events: null, updatedAt: null })

  const denied = await fetch(`${url}/api/admin/seasonal-events`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ events: [] }),
  })
  assert.equal(denied.status, 401)

  const login = await fetch(`${url}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: '2008', password: 'a-test-admin-password' }),
  })
  const { token } = await login.json()
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  const invalid = await fetch(`${url}/api/admin/seasonal-events`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ events: [{ id: 'winter', schedule: { type: 'annual', startMonthDay: '13-40', endMonthDay: '12-31' } }] }),
  })
  assert.equal(invalid.status, 400)

  const allowedPreflight = await fetch(`${url}/api/admin/seasonal-events`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'PUT',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  })
  assert.equal(allowedPreflight.status, 204)
  assert.match(allowedPreflight.headers.get('access-control-allow-methods') ?? '', /\bPUT\b/)

  const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
  sockets.push(socket)
  await once(socket, 'connect')
  const eventUpdate = waitFor(socket, 'seasonal-events:updated')
  const events = [{
    id: 'winter',
    title: 'Noël',
    kind: 'christmas',
    enabled: true,
    forceActive: false,
    priority: 90,
    schedule: { type: 'annual', startMonthDay: '12-01', endMonthDay: '12-26' },
    decorations: ['snow'],
    reward: { enabled: false, label: 'Cadeau', amount: 0 },
  }]
  const saved = await fetch(`${url}/api/admin/seasonal-events`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ events }),
  })
  assert.equal(saved.status, 200)
  const savedConfiguration = await saved.json()
  assert.deepEqual(savedConfiguration.events, events)
  assert.equal(typeof savedConfiguration.updatedAt, 'string')
  assert.deepEqual(await eventUpdate, savedConfiguration)

  const publicUpdated = await fetch(`${url}/api/seasonal-events`)
  assert.deepEqual(await publicUpdated.json(), savedConfiguration)
  const adminRead = await fetch(`${url}/api/admin/seasonal-events`, { headers: { Authorization: `Bearer ${token}` } })
  assert.deepEqual(await adminRead.json(), savedConfiguration)
})

test('creates two-player rooms, rejects a third player, and starts a shared round', async (context) => {
  const gameServer = createMosswingServer({ port: 0, countdownMs: 40, roundLimitMs: 100 })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const sockets = []

  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await gameServer.stop()
  })

  async function connect() {
    const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const host = await connect()
  const guest = await connect()
  const third = await connect()

  const created = await emitAck(host, 'room:create', { name: 'Pilote A' })
  assert.equal(created.ok, true)
  assert.match(created.code, /^[A-HJ-NP-Z2-9]{6}$/)

  const joined = await emitAck(guest, 'room:join', { code: created.code, name: 'Pilote B' })
  assert.equal(joined.ok, true)
  const denied = await emitAck(third, 'room:join', { code: created.code })
  assert.equal(denied.ok, false)

  const started = Promise.all([
    waitFor(host, 'game:started'),
    waitFor(guest, 'game:started'),
  ])
  await Promise.all([
    emitAck(host, 'room:ready', { ready: true }),
    emitAck(guest, 'room:ready', { ready: true }),
  ])
  const starts = await started
  assert.equal(starts[0].seed, starts[1].seed)
  assert.equal(starts[0].round, starts[1].round)

  const ownState = waitFor(host, 'room:state', (state) => state.phase === 'running')
  const guestState = waitFor(guest, 'room:state', (state) => state.phase === 'running')
  const guestSeesFlap = waitFor(guest, 'room:state', (state) => state.phase === 'running' && state.players[0].vy === 6.5)
  const acceptedFlap = await emitAck(host, 'game:flap')
  assert.equal(acceptedFlap.ok, true)
  const [hostSnapshot, guestSnapshot] = await Promise.all([ownState, guestState])
  await guestSeesFlap
  assert.equal(hostSnapshot.players.length, 2)
  assert.equal(hostSnapshot.players[0].name, 'Pilote A')
  assert.equal(hostSnapshot.players[1].name, 'Pilote B')
  assert.deepEqual(hostSnapshot.gates, guestSnapshot.gates)
  assert.notEqual(hostSnapshot.players[0].x, hostSnapshot.players[1].x)

  const result = await waitFor(host, 'room:state', (state) => state.phase === 'finished')
  assert.equal(result.result, 'temps')
  assert.equal(result.winnerSlot, null)

  const hostRematchState = waitFor(host, 'room:state', (state) => state.phase === 'finished' && state.players[0].ready)
  assert.equal((await emitAck(host, 'room:rematch')).ok, true)
  assert.equal((await hostRematchState).phase, 'finished')

  const rematchStarted = Promise.all([
    waitFor(host, 'game:started', (event) => event.round === 2),
    waitFor(guest, 'game:started', (event) => event.round === 2),
  ])
  assert.equal((await emitAck(guest, 'room:rematch')).ok, true)
  const nextRound = await rematchStarted
  assert.equal(nextRound[0].seed, nextRound[1].seed)
})

test('lists public Mosswing rooms and requires matching demo stakes', async (context) => {
  const gameServer = createMosswingServer({ port: 0 })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await gameServer.stop()
  })

  async function connect() {
    const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const host = await connect()
  const guest = await connect()
  const hostWallet = 'mosswing-host-wallet'
  const guestWallet = 'mosswing-guest-wallet'
  const listed = waitFor(host, 'mosswing:public-rooms', (rooms) => rooms.some((room) => room.stake === 100))
  const hostBalance = waitFor(host, 'arena:demo-wallet', (wallet) => wallet.balance === 9_900)
  const created = await emitAck(host, 'room:create', {
    name: 'Pilote A',
    walletId: hostWallet,
    isPublic: true,
    stake: 100,
  })
  assert.equal(created.ok, true)
  assert.equal((await hostBalance).balance, 9_900)
  assert.equal((await listed)[0].game, 'mosswing-online')

  assert.equal((await emitAck(guest, 'room:join', {
    code: created.code,
    walletId: guestWallet,
    stake: 50,
  })).ok, false)
  const guestBalance = waitFor(guest, 'arena:demo-wallet', (wallet) => wallet.balance === 9_900)
  assert.equal((await emitAck(guest, 'room:join', {
    code: created.code,
    name: 'Pilote B',
    walletId: guestWallet,
    stake: 100,
  })).ok, true)
  assert.equal((await guestBalance).balance, 9_900)

  const returnedHostBalance = waitFor(host, 'arena:demo-wallet', (wallet) => wallet.balance === 10_000)
  const closed = waitFor(guest, 'room:closed')
  assert.equal((await emitAck(host, 'room:leave')).ok, true)
  await closed
  assert.equal((await returnedHostBalance).balance, 10_000)
})

test('matches Mosswing players only when their demo stakes are identical', async (context) => {
  const gameServer = createMosswingServer({ port: 0 })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await gameServer.stop()
  })

  async function connect() {
    const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const first = await connect()
  const differentStake = await connect()
  const matchingStake = await connect()
  const otherMatchingStake = await connect()
  const firstWallet = 'mosswing-queue-shared'
  const secondWallet = 'mosswing-queue-b'
  const thirdWallet = firstWallet
  const fourthWallet = 'mosswing-queue-d'

  assert.equal((await emitAck(first, 'matchmaking:join', {
    name: 'Pilote A',
    walletId: firstWallet,
    stake: 100,
  })).queued, true)
  assert.equal((await emitAck(differentStake, 'matchmaking:join', {
    name: 'Pilote B',
    walletId: secondWallet,
    stake: 200,
  })).queued, true)

  const firstRoom = waitFor(first, 'room:state', (room) => room.players.length === 2)
  const thirdRoom = waitFor(matchingStake, 'room:state', (room) => room.players.length === 2)
  const firstBalance = waitFor(first, 'arena:demo-wallet', (wallet) => wallet.balance === 9_800)
  const thirdBalance = waitFor(matchingStake, 'arena:demo-wallet', (wallet) => wallet.balance === 9_800)
  const firstMatch = await emitAck(matchingStake, 'matchmaking:join', {
    name: 'Pilote C',
    walletId: thirdWallet,
    stake: 100,
  })
  assert.equal(firstMatch.queued, false)
  const [firstState, thirdState] = await Promise.all([firstRoom, thirdRoom])
  assert.equal(firstState.stake, 100)
  assert.deepEqual(firstState.players.map((player) => player.name), ['Pilote A', 'Pilote C'])
  assert.equal(thirdState.code, firstState.code)
  await Promise.all([firstBalance, thirdBalance])

  const secondRoom = waitFor(differentStake, 'room:state', (room) => room.players.length === 2)
  const fourthRoom = waitFor(otherMatchingStake, 'room:state', (room) => room.players.length === 2)
  const secondBalance = waitFor(differentStake, 'arena:demo-wallet', (wallet) => wallet.balance === 9_800)
  const fourthBalance = waitFor(otherMatchingStake, 'arena:demo-wallet', (wallet) => wallet.balance === 9_800)
  const secondMatch = await emitAck(otherMatchingStake, 'matchmaking:join', {
    name: 'Pilote D',
    walletId: fourthWallet,
    stake: 200,
  })
  assert.equal(secondMatch.queued, false)
  const [secondState, fourthState] = await Promise.all([secondRoom, fourthRoom])
  assert.equal(secondState.stake, 200)
  assert.deepEqual(secondState.players.map((player) => player.name), ['Pilote B', 'Pilote D'])
  assert.equal(fourthState.code, secondState.code)
  await Promise.all([secondBalance, fourthBalance])
})

test('keeps the round active after one player is eliminated and broadcasts both creatures', async (context) => {
  const gameServer = createMosswingServer({ port: 0, countdownMs: 40, roundLimitMs: 5000 })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const sockets = []
  let flapTimer

  context.after(async () => {
    if (flapTimer) clearInterval(flapTimer)
    sockets.forEach((socket) => socket.disconnect())
    await gameServer.stop()
  })

  async function connect() {
    const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const survivor = await connect()
  const opponent = await connect()
  const created = await emitAck(survivor, 'room:create', { name: 'Survivor' })
  await emitAck(opponent, 'room:join', { code: created.code, name: 'Opponent' })
  const started = waitFor(survivor, 'game:started')
  await Promise.all([
    emitAck(survivor, 'room:ready', { ready: true }),
    emitAck(opponent, 'room:ready', { ready: true }),
  ])
  await started

  flapTimer = setInterval(() => survivor.emit('game:flap'), 400)
  const eliminatedState = await waitFor(
    survivor,
    'room:state',
    (state) => state.phase === 'running' && state.players.some((player) => !player.alive),
    4000,
  )
  assert.equal(eliminatedState.phase, 'running')
  assert.equal(eliminatedState.players.filter((player) => player.alive).length, 1)
  assert.ok(eliminatedState.gates.length > 0)
  const eliminatedSlot = eliminatedState.players.findIndex((player) => !player.alive)
  const survivingSlot = 1 - eliminatedSlot
  const eliminatedSocket = eliminatedSlot === 0 ? survivor : opponent
  const survivingPlayer = eliminatedState.players[survivingSlot]
  assert.equal((await emitAck(eliminatedSocket, 'game:flap')).ok, false)
  const survivorContinues = waitFor(
    survivor,
    'room:state',
    (state) => state.phase === 'running'
      && state.players[survivingSlot].distance > survivingPlayer.distance,
  )
  clearInterval(flapTimer)
  flapTimer = null
  assert.equal((await survivorContinues).phase, 'running')

  const result = await waitFor(survivor, 'room:state', (state) => state.phase === 'finished', 4000)
  assert.equal(result.winnerSlot, survivingSlot)
})

test('restores a disconnected player with the room token after the former grace period', async (context) => {
  const gameServer = createMosswingServer({ port: 0, roomGraceMs: 30 })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const sockets = []

  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await gameServer.stop()
  })

  async function connect() {
    const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const host = await connect()
  const guest = await connect()
  const created = await emitAck(host, 'room:create')
  const joined = await emitAck(guest, 'room:join', { code: created.code })
  guest.disconnect()
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert.equal(gameServer.rooms.has(created.code), true)

  const replacement = await connect()
  const restored = await emitAck(replacement, 'room:reconnect', { code: joined.code, token: joined.token })
  assert.equal(restored.ok, true)
  assert.equal(restored.slot, 1)
  assert.equal(gameServer.rooms.has(created.code), true)
})

test('pauses a running round during disconnect and resumes it after reconnect', async (context) => {
  const gameServer = createMosswingServer({ port: 0, countdownMs: 40, roomGraceMs: 600, roundLimitMs: 5000 })
  const address = await gameServer.start()
  const url = `http://127.0.0.1:${address.port}`
  const sockets = []

  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await gameServer.stop()
  })

  async function connect() {
    const socket = createSocket(url, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const host = await connect()
  const guest = await connect()
  const created = await emitAck(host, 'room:create')
  const joined = await emitAck(guest, 'room:join', { code: created.code })
  const started = waitFor(host, 'game:started')
  await Promise.all([
    emitAck(host, 'room:ready', { ready: true }),
    emitAck(guest, 'room:ready', { ready: true }),
  ])
  await started

  const paused = waitFor(host, 'room:state', (state) => state.phase === 'paused')
  guest.disconnect()
  await paused

  const replacement = await connect()
  const resumed = waitFor(host, 'room:state', (state) => state.phase === 'running')
  const restored = await emitAck(replacement, 'room:reconnect', { code: joined.code, token: joined.token })
  assert.equal(restored.ok, true)
  await resumed
  assert.equal(gameServer.rooms.get(created.code).phase, 'running')
})

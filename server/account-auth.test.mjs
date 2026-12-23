import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { io as createSocket } from 'socket.io-client'
import { createMosswingServer } from './server.mjs'

async function createChallenge(baseUrl) {
  const response = await fetch(`${baseUrl}/api/auth/captcha`)
  assert.equal(response.status, 200)
  return response.json()
}

function captchaAnswer(challenge) {
  const match = challenge.question.match(/^(\d+) \+ (\d+) = \?$/)
  assert.ok(match)
  return String(Number(match[1]) + Number(match[2]))
}

async function registerAccount(baseUrl, challenge, overrides = {}) {
  return fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      challengeId: challenge.challengeId,
      captchaAnswer: '2',
      name: 'Joueur Test',
      country: 'CI',
      deviceType: 'phone',
      deviceToken: 'a'.repeat(64),
      termsRead: true,
      acceptances: { contract: true, rules: true, financial: true, terms: true },
      ...overrides,
    }),
  })
}

function emitAck(socket, event, payload = {}) {
  return new Promise((resolve) => socket.emit(event, payload, resolve))
}

function waitFor(socket, event, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, listener)
      reject(new Error(`Timed out waiting for ${event}`))
    }, 3000)
    function listener(payload) {
      if (!predicate(payload)) return
      clearTimeout(timer)
      socket.off(event, listener)
      resolve(payload)
    }
    socket.on(event, listener)
  })
}

function cookieToken(header, name) {
  const token = header.match(new RegExp(`(?:^|,\\s*)${name}=([a-f0-9]{64})`))?.[1]
  assert.ok(token, `Expected ${name} cookie`)
  return token
}

test('creates a demo account with an eight-letter password and an HttpOnly session', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`
  const challenge = await createChallenge(baseUrl)
  assert.ok(challenge.countryCodes.includes('CI'))
  assert.ok(challenge.countryCodes.includes('US'))
  const response = await registerAccount(baseUrl, challenge, {
    captchaAnswer: String(Number(captchaAnswer(challenge)) + 1),
  })

  assert.equal(response.status, 400)
  const refreshedChallenge = await createChallenge(baseUrl)
  const created = await registerAccount(baseUrl, refreshedChallenge, { captchaAnswer: captchaAnswer(refreshedChallenge) })
  assert.equal(created.status, 201)
  const data = await created.json()
  assert.match(data.credentials.id, /^\d{10}$/)
  assert.match(data.credentials.password, /^[A-Za-z]{8}$/)
  assert.equal(data.account.country, 'CI')
  assert.equal(data.account.deviceType, 'phone')
  const setCookie = created.headers.get('set-cookie')
  assert.match(setCookie, /HttpOnly/)
  assert.match(setCookie, /SameSite=Strict/)
  assert.match(setCookie, /chicago_session=.*Path=\/api\/auth/)
  assert.match(setCookie, /chicago_socket_session=.*Path=\/socket\.io/)

  const cookie = created.headers.get('set-cookie').split(';')[0]
  const session = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } })
  assert.equal(session.status, 200)
  assert.equal((await session.json()).account.id, data.credentials.id)
})

test('lists all registered player profiles without exposing account details or the shared demo', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`

  for (const [name, deviceToken] of [['Profil Alpha', 'a'], ['Profil Beta', 'b']]) {
    const challenge = await createChallenge(baseUrl)
    const created = await registerAccount(baseUrl, challenge, {
      captchaAnswer: captchaAnswer(challenge),
      name,
      deviceToken: deviceToken.repeat(64),
    })
    assert.equal(created.status, 201)
  }

  const response = await fetch(`${baseUrl}/api/auth/public-players`)
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.deepEqual(data.players.map(({ name }) => name).sort(), ['Profil Alpha', 'Profil Beta'])
  assert.ok(data.players.every((player) => Object.keys(player).join(',') === 'name'))
})

test('admin branch links award virtual points once and suspensions block only later logins', async (context) => {
  const server = createMosswingServer({
    port: 0,
    authDatabasePath: ':memory:',
    adminPassword: 'a-test-admin-password',
  })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`

  const challenge = await createChallenge(baseUrl)
  const deviceToken = 'c'.repeat(64)
  const registered = await registerAccount(baseUrl, challenge, {
    captchaAnswer: captchaAnswer(challenge),
    name: 'Profil Branches',
    deviceToken,
  })
  assert.equal(registered.status, 201)
  const createdAccount = await registered.json()
  const cookieHeader = registered.headers.get('set-cookie')
  const userCookie = cookieHeader.match(/chicago_session=[a-f0-9]{64}/)?.[0]
  const socketCookie = cookieHeader.match(/chicago_socket_session=[a-f0-9]{64}/)?.[0]
  assert.ok(userCookie)
  assert.ok(socketCookie)

  const login = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: '2008', password: 'a-test-admin-password' }),
  })
  const { token } = await login.json()
  const adminHeaders = { Authorization: `Bearer ${token}`, 'content-type': 'application/json' }

  const unauthorized = await fetch(`${baseUrl}/api/admin/branches`)
  assert.equal(unauthorized.status, 401)

  const profile = await fetch(`${baseUrl}/api/auth/profile`, {
    method: 'PUT',
    headers: { Cookie: userCookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      nickname: 'Profil Branches',
      gender: 'autre',
      age: 25,
      avatar: '/images/profile-avatars/avatar-01.webp',
    }),
  })
  assert.equal(profile.status, 200)

  const campaignResponse = await fetch(`${baseUrl}/api/admin/branches/bonuses`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ name: 'Bonus test', amountPoints: 500 }),
  })
  assert.equal(campaignResponse.status, 201)
  const campaign = await campaignResponse.json()

  const socket = createSocket(baseUrl, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Cookie: socketCookie },
  })
  context.after(() => socket.disconnect())
  await once(socket, 'connect')

  const awardEvent = waitFor(socket, 'bonus:awarded')
  const linkResponse = await fetch(`${baseUrl}/api/admin/branches/links`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      accountId: createdAccount.credentials.id,
      campaignId: campaign.id,
      durationSeconds: 10,
    }),
  })
  assert.equal(linkResponse.status, 201)
  const linkResult = await linkResponse.json()
  assert.equal(linkResult.award.amountPoints, 500)
  assert.equal(linkResult.award.balance, 500)
  assert.equal((await awardEvent).balancePoints, 500)

  const bonusResponse = await fetch(`${baseUrl}/api/auth/bonuses`, { headers: { Cookie: userCookie } })
  assert.equal(bonusResponse.status, 200)
  assert.equal((await bonusResponse.json()).balancePoints, 500)

  const duplicateLink = await fetch(`${baseUrl}/api/admin/branches/links`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      accountId: createdAccount.credentials.id,
      campaignId: campaign.id,
      durationSeconds: 10,
    }),
  })
  assert.equal(duplicateLink.status, 409)

  const suspended = await fetch(`${baseUrl}/api/admin/branches/users/${createdAccount.credentials.id}/suspension`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ suspended: true }),
  })
  assert.equal(suspended.status, 200)
  assert.equal((await (await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: userCookie } })).json()).account.id, createdAccount.credentials.id)

  const loginChallenge = await createChallenge(baseUrl)
  const blockedLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: createdAccount.credentials.id,
      password: createdAccount.credentials.password,
      challengeId: loginChallenge.challengeId,
      captchaAnswer: captchaAnswer(loginChallenge),
      deviceType: 'phone',
      deviceToken,
    }),
  })
  assert.equal(blockedLogin.status, 403)

  const stateResponse = await fetch(`${baseUrl}/api/admin/branches`, { headers: adminHeaders })
  const state = await stateResponse.json()
  const user = state.users.find(({ id }) => id === createdAccount.credentials.id)
  assert.equal(user.name, 'Profil Branches')
  assert.equal(user.age, 25)
  assert.equal(user.avatar, '/images/profile-avatars/avatar-01.webp')
  assert.equal(user.bonusBalance, 500)
  assert.equal(user.suspended, true)
  assert.equal(state.audit.some(({ action }) => action === 'bonus_awarded'), true)
})

test('rejects generated-password formats that are not eight alphabetic letters', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`
  const challenge = await createChallenge(baseUrl)
  const created = await registerAccount(baseUrl, challenge, { captchaAnswer: captchaAnswer(challenge) })
  const credentials = (await created.json()).credentials

  for (const password of ['ABCDEFG', 'ABCDEF12', 'ABCDEF!@']) {
    const loginChallenge = await createChallenge(baseUrl)
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        challengeId: loginChallenge.challengeId,
        captchaAnswer: captchaAnswer(loginChallenge),
        id: credentials.id,
        password,
        deviceType: 'phone',
        deviceToken: 'b'.repeat(64),
      }),
    })
    assert.equal(response.status, 400)
  }
})

test('requires all four terms and rejects a second account on the same browser', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`

  const challenge = await createChallenge(baseUrl)
  const unreadTerms = await registerAccount(baseUrl, challenge, { captchaAnswer: captchaAnswer(challenge), termsRead: false })
  assert.equal(unreadTerms.status, 400)

  const termsChallenge = await createChallenge(baseUrl)
  const missingAcceptance = await registerAccount(baseUrl, challenge, {
    challengeId: termsChallenge.challengeId,
    captchaAnswer: captchaAnswer(termsChallenge),
    acceptances: { contract: true, rules: true, financial: false, terms: true },
  })
  assert.equal(missingAcceptance.status, 400)

  const nextChallenge = await createChallenge(baseUrl)
  const created = await registerAccount(baseUrl, nextChallenge, { captchaAnswer: captchaAnswer(nextChallenge) })
  assert.equal(created.status, 201)
  const duplicateChallenge = await createChallenge(baseUrl)
  const duplicate = await registerAccount(baseUrl, duplicateChallenge, {
    captchaAnswer: captchaAnswer(duplicateChallenge),
    deviceToken: 'a'.repeat(64),
  })
  assert.equal(duplicate.status, 409)
})

test('logs in with generated credentials and transfers the single active browser session', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`
  const challenge = await createChallenge(baseUrl)
  const created = await registerAccount(baseUrl, challenge, { captchaAnswer: captchaAnswer(challenge) })
  const credentials = (await created.json()).credentials
  const originalCookie = created.headers.get('set-cookie').split(';')[0]

  const loginChallenge = await createChallenge(baseUrl)
  const loggedIn = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      challengeId: loginChallenge.challengeId,
      captchaAnswer: captchaAnswer(loginChallenge),
      id: credentials.id,
      password: credentials.password,
      deviceType: 'tablet',
      deviceToken: 'b'.repeat(64),
    }),
  })
  assert.equal(loggedIn.status, 200)
  assert.equal((await loggedIn.json()).account.id, credentials.id)
  const oldSession = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: originalCookie } })
  assert.equal(oldSession.status, 401)

  const activeCookie = loggedIn.headers.get('set-cookie').split(';')[0]
  const logout = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'DELETE',
    headers: { cookie: activeCookie },
  })
  assert.equal(logout.status, 204)
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/)
  assert.match(logout.headers.get('set-cookie'), /chicago_socket_session=;.*Path=\/socket\.io; Max-Age=0/)
  const closedSession = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: activeCookie } })
  assert.equal(closedSession.status, 401)
})

test('shared demo credentials open concurrent temporary sessions', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`

  async function login(password) {
    return fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: '17', password }),
    })
  }

  const firstLogin = await login('2008')
  assert.equal(firstLogin.status, 200)
  const firstAccount = await firstLogin.json()
  assert.equal(firstAccount.account.id, '17')
  assert.match(firstLogin.headers.get('set-cookie'), /Max-Age=43200/)
  const firstCookie = firstLogin.headers.get('set-cookie').split(';')[0]

  const secondLogin = await login('2008')
  assert.equal(secondLogin.status, 200)
  const secondCookie = secondLogin.headers.get('set-cookie').split(';')[0]
  for (const cookie of [firstCookie, secondCookie]) {
    const session = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } })
    assert.equal(session.status, 200)
    assert.equal((await session.json()).account.id, '17')
  }

  const incorrectPassword = await login('2009')
  assert.equal(incorrectPassword.status, 400)
  assert.equal(incorrectPassword.headers.get('set-cookie'), null)
})

test('allows an authenticated player to transfer a browser to another account', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`

  const firstChallenge = await createChallenge(baseUrl)
  const firstResponse = await registerAccount(baseUrl, firstChallenge, {
    captchaAnswer: captchaAnswer(firstChallenge),
    deviceToken: 'a'.repeat(64),
  })
  assert.equal(firstResponse.status, 201)
  const firstAccount = (await firstResponse.json()).credentials

  const secondChallenge = await createChallenge(baseUrl)
  const secondResponse = await registerAccount(baseUrl, secondChallenge, {
    captchaAnswer: captchaAnswer(secondChallenge),
    deviceToken: 'b'.repeat(64),
  })
  assert.equal(secondResponse.status, 201)
  const secondAccount = (await secondResponse.json()).credentials

  const loginChallenge = await createChallenge(baseUrl)
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      challengeId: loginChallenge.challengeId,
      captchaAnswer: captchaAnswer(loginChallenge),
      id: secondAccount.id,
      password: secondAccount.password,
      deviceType: 'phone',
      deviceToken: 'a'.repeat(64),
    }),
  })
  assert.equal(login.status, 200)
  assert.equal((await login.json()).account.id, secondAccount.id)

  const switchBackChallenge = await createChallenge(baseUrl)
  const switchBack = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      challengeId: switchBackChallenge.challengeId,
      captchaAnswer: captchaAnswer(switchBackChallenge),
      id: firstAccount.id,
      password: firstAccount.password,
      deviceType: 'phone',
      deviceToken: 'a'.repeat(64),
    }),
  })
  assert.equal(switchBack.status, 200)
  assert.equal((await switchBack.json()).account.id, firstAccount.id)
})

test('does not set an account session when the CAPTCHA is wrong', async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await server.start()
  context.after(() => server.stop())
  const baseUrl = `http://127.0.0.1:${address.port}`
  const challenge = await createChallenge(baseUrl)
  const response = await registerAccount(baseUrl, challenge, {
    captchaAnswer: String(Number(captchaAnswer(challenge)) + 1),
  })
  assert.equal(response.status, 400)
  assert.equal(response.headers.get('set-cookie'), null)
})

test('closes authentication storage when the multiplayer port cannot be acquired', async (context) => {
  const activeServer = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
  const address = await activeServer.start()
  context.after(() => activeServer.stop())
  const duplicateServer = createMosswingServer({ port: address.port, authDatabasePath: ':memory:' })
  await assert.rejects(duplicateServer.start(), (error) => error.code === 'EADDRINUSE')
  await duplicateServer.stop()
})

test('records authenticated game net gains once from the server-settled pot', { timeout: 10_000 }, async (context) => {
  const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:', countdownMs: 20 })
  const address = await server.start()
  const baseUrl = `http://127.0.0.1:${address.port}`
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })

  async function createPlayer(deviceToken) {
    const challenge = await createChallenge(baseUrl)
    const response = await registerAccount(baseUrl, challenge, {
      captchaAnswer: captchaAnswer(challenge),
      deviceToken,
    })
    assert.equal(response.status, 201)
    const account = (await response.json()).account
    const setCookie = response.headers.get('set-cookie')
    return {
      account,
      sessionToken: cookieToken(setCookie, 'chicago_session'),
    }
  }

  const hostAccount = await createPlayer('a'.repeat(64))
  const guestAccount = await createPlayer('b'.repeat(64))
  const unauthenticated = await fetch(`${baseUrl}/api/auth/progression`)
  assert.equal(unauthenticated.status, 401)
  const unauthenticatedPerformance = await fetch(`${baseUrl}/api/auth/performance`)
  assert.equal(unauthenticatedPerformance.status, 401)

  async function progression(sessionToken) {
    const response = await fetch(`${baseUrl}/api/auth/progression`, {
      headers: { Cookie: `chicago_session=${sessionToken}` },
    })
    assert.equal(response.status, 200)
    return response.json()
  }

  const hostInitialResponse = await fetch(`${baseUrl}/api/auth/progression`, {
    headers: { Cookie: `chicago_session=${hostAccount.sessionToken}` },
  })
  const guestInitialResponse = await fetch(`${baseUrl}/api/auth/progression`, {
    headers: { Cookie: `chicago_session=${guestAccount.sessionToken}` },
  })
  assert.equal(hostInitialResponse.status, 200)
  assert.equal(guestInitialResponse.status, 200)
  assert.deepEqual(await hostInitialResponse.json(), { netGains: 0, peakNetGains: 0 })
  assert.deepEqual(await guestInitialResponse.json(), { netGains: 0, peakNetGains: 0 })
  const hostSocketToken = cookieToken(hostInitialResponse.headers.get('set-cookie'), 'chicago_socket_session')
  const guestSocketToken = cookieToken(guestInitialResponse.headers.get('set-cookie'), 'chicago_socket_session')

  async function connect(socketToken) {
    const socket = createSocket(baseUrl, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Cookie: `chicago_socket_session=${socketToken}` },
    })
    sockets.push(socket)
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup()
        reject(new Error('Timed out connecting authenticated socket'))
      }, 3000)
      const onConnect = () => {
        cleanup()
        resolve()
      }
      const onError = (error) => {
        cleanup()
        reject(error)
      }
      function cleanup() {
        clearTimeout(timer)
        socket.off('connect', onConnect)
        socket.off('connect_error', onError)
      }
      socket.once('connect', onConnect)
      socket.once('connect_error', onError)
    })
    return socket
  }

  const host = await connect(hostSocketToken)
  const guest = await connect(guestSocketToken)
  const created = await emitAck(host, 'arena:room:create', {
    game: 'tic-tac-toe',
    name: 'Hôte',
    stake: 500,
    walletId: 'client-chosen-wallet',
  })
  assert.equal(created.ok, true)
  const joined = await emitAck(guest, 'arena:room:join', {
    game: 'tic-tac-toe',
    code: created.code,
    name: 'Invité',
    stake: 500,
  })
  assert.equal(joined.ok, true)
  assert.equal(server.arenaRooms.get(created.code).players[0].walletId, `account-${hostAccount.account.id}`)

  const hostStarted = waitFor(host, 'arena:state', (state) => state.phase === 'running')
  const guestStarted = waitFor(guest, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(host, 'arena:room:ready', { ready: true }),
    emitAck(guest, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([hostStarted, guestStarted])
  await emitAck(host, 'arena:ttt:move', { cell: 0 })
  await emitAck(guest, 'arena:ttt:move', { cell: 3 })
  await emitAck(host, 'arena:ttt:move', { cell: 1 })
  await emitAck(guest, 'arena:ttt:move', { cell: 4 })
  const finished = waitFor(host, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(host, 'arena:ttt:move', { cell: 2 })).ok, true)
  assert.equal((await finished).winnerSlot, 0)

  assert.deepEqual(await progression(hostAccount.sessionToken), { netGains: 500, peakNetGains: 500 })
  assert.deepEqual(await progression(guestAccount.sessionToken), { netGains: -500, peakNetGains: 0 })
  const settledRoom = server.arenaRooms.get(created.code)
  assert.equal(server.accountAuth.recordNetGain(hostAccount.account.id, `${settledRoom.roundSettlementId}:0`, 500), false)
  assert.equal(server.accountAuth.recordNetGain(guestAccount.account.id, `${settledRoom.roundSettlementId}:1`, -500), false)

  const hostPerformanceResponse = await fetch(`${baseUrl}/api/auth/performance`, {
    headers: { Cookie: `chicago_session=${hostAccount.sessionToken}` },
  })
  const guestPerformanceResponse = await fetch(`${baseUrl}/api/auth/performance`, {
    headers: { Cookie: `chicago_session=${guestAccount.sessionToken}` },
  })
  assert.equal(hostPerformanceResponse.status, 200)
  assert.equal(guestPerformanceResponse.status, 200)
  const hostPerformance = await hostPerformanceResponse.json()
  const guestPerformance = await guestPerformanceResponse.json()
  assert.deepEqual(hostPerformance.player, { rank: 1, played: 1, wins: 1, losses: 0, draws: 0 })
  assert.deepEqual(guestPerformance.player, { rank: 2, played: 1, wins: 0, losses: 1, draws: 0 })
  assert.deepEqual(hostPerformance.leaderboard.map(({ rank, name, wins, losses }) => ({ rank, name, wins, losses })), [
    { rank: 1, name: 'Joueur Test', wins: 1, losses: 0 },
    { rank: 2, name: 'Joueur Test', wins: 0, losses: 1 },
  ])
  assert.deepEqual(
    (({ game, opponent, outcome, netAmount }) => ({ game, opponent, outcome, netAmount }))(hostPerformance.history[0]),
    { game: 'tic-tac-toe', opponent: 'Invité', outcome: 'win', netAmount: 500 },
  )
  assert.deepEqual(
    (({ game, opponent, outcome, netAmount }) => ({ game, opponent, outcome, netAmount }))(guestPerformance.history[0]),
    { game: 'tic-tac-toe', opponent: 'Hôte', outcome: 'loss', netAmount: -500 },
  )
  assert.equal(hostPerformance.historyHasMore, false)
  assert.equal(server.accountAuth.recordNetGain(hostAccount.account.id, 'later-loss', -700), true)
  assert.deepEqual(await progression(hostAccount.sessionToken), { netGains: -200, peakNetGains: 500 })
})

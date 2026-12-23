import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { io as createSocket } from 'socket.io-client'
import { createMosswingServer } from './server.mjs'
import { findWordSearchPath } from '../shared/word-search.mjs'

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

async function registerSocketAccount(baseUrl, name, deviceToken) {
  const challengeResponse = await fetch(`${baseUrl}/api/auth/captcha`)
  assert.equal(challengeResponse.status, 200)
  const challenge = await challengeResponse.json()
  const match = challenge.question.match(/^(\d+) \+ (\d+) = \?$/)
  assert.ok(match)
  const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      challengeId: challenge.challengeId,
      captchaAnswer: String(Number(match[1]) + Number(match[2])),
      name,
      country: 'CI',
      deviceType: 'computer',
      deviceToken,
      termsRead: true,
      acceptances: { contract: true, rules: true, financial: true, terms: true },
    }),
  })
  assert.equal(registerResponse.status, 201)
  const cookie = registerResponse.headers.get('set-cookie') ?? ''
  const socketToken = cookie.match(/(?:^|,\s*)chicago_socket_session=([a-f0-9]{64})/)?.[1]
  assert.ok(socketToken)
  return { account: (await registerResponse.json()).account, cookie: `chicago_socket_session=${socketToken}` }
}

async function setup(context, game, countdownMs = 20, stake = 0, roomOptions = {}) {
  const server = createMosswingServer({ port: 0, countdownMs, roomGraceMs: 30 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }
  const first = await connect()
  const second = await connect()
  const created = await emitAck(first, 'arena:room:create', { game, name: 'Pilote A', stake, ...roomOptions })
  assert.equal(created.ok, true)
  const joined = await emitAck(second, 'arena:room:join', { game, code: created.code, name: 'Pilote B', stake })
  assert.equal(joined.ok, true)
  return { server, first, second, created, joined }
}

async function setupMatchmaking(context) {
  const server = createMosswingServer({ port: 0 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }
  return { server, connect }
}

test('arena voice signaling relays validated WebRTC signals only to the opponent in the room', async (context) => {
  const { connect } = await setupMatchmaking(context)
  const first = await connect()
  const second = await connect()
  const outsider = await connect()
  const created = await emitAck(first, 'arena:room:create', { game: 'tic-tac-toe', name: 'Pilote A' })
  assert.equal(created.ok, true)
  const joined = await emitAck(second, 'arena:room:join', {
    game: 'tic-tac-toe',
    code: created.code,
    name: 'Pilote B',
  })
  assert.equal(joined.ok, true)

  const offer = {
    kind: 'description',
    description: { type: 'offer', sdp: 'v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\n' },
  }
  const receivedOffer = waitFor(second, 'arena:voice:signal')
  assert.equal((await emitAck(first, 'arena:voice:signal', offer)).ok, true)
  assert.deepEqual(await receivedOffer, { senderSlot: 0, signal: offer })

  const candidate = {
    kind: 'candidate',
    candidate: {
      candidate: 'candidate:1 1 UDP 2122252543 192.0.2.1 54321 typ host',
      sdpMid: '0',
      sdpMLineIndex: 0,
    },
  }
  const receivedCandidate = waitFor(first, 'arena:voice:signal')
  assert.equal((await emitAck(second, 'arena:voice:signal', candidate)).ok, true)
  assert.deepEqual(await receivedCandidate, { senderSlot: 1, signal: candidate })

  assert.equal((await emitAck(outsider, 'arena:voice:signal', offer)).ok, false)
  assert.equal((await emitAck(first, 'arena:voice:signal', {
    kind: 'description',
    description: { type: 'offer', sdp: 'x'.repeat(16_001) },
  })).ok, false)
  assert.equal((await emitAck(first, 'arena:voice:signal', {
    kind: 'candidate',
    candidate: { candidate: 5, sdpMid: '0', sdpMLineIndex: 0 },
  })).ok, false)
})

test('arena chat relays bounded messages between room players and returns private history', async (context) => {
  const { connect } = await setupMatchmaking(context)
  const first = await connect()
  const second = await connect()
  const outsider = await connect()
  const created = await emitAck(first, 'arena:room:create', { game: 'tic-tac-toe', name: 'Pilote A' })
  assert.equal(created.ok, true)
  assert.equal((await emitAck(second, 'arena:room:join', {
    game: 'tic-tac-toe',
    code: created.code,
    name: 'Pilote B',
  })).ok, true)

  const message = { text: 'Bonne partie : https://example.com/duel' }
  const received = waitFor(second, 'arena:chat:message')
  assert.equal((await emitAck(first, 'arena:chat:send', message)).ok, true)
  const delivered = await received
  assert.equal(delivered.senderSlot, 0)
  assert.equal(delivered.senderName, 'Pilote A')
  assert.equal(delivered.text, message.text)
  assert.equal(Number.isFinite(delivered.createdAt), true)

  const history = await emitAck(first, 'arena:chat:history:request')
  assert.equal(history.ok, true)
  assert.deepEqual(history.messages, [delivered])
  assert.equal((await emitAck(outsider, 'arena:chat:send', { text: 'Intrusion' })).ok, false)
  assert.equal((await emitAck(first, 'arena:chat:send', { text: '   ' })).ok, false)
  assert.equal((await emitAck(first, 'arena:chat:send', { text: 'x'.repeat(501) })).ok, false)

  for (let index = 0; index < 9; index += 1) {
    assert.equal((await emitAck(first, 'arena:chat:send', { text: `message ${index}` })).ok, true)
  }
  assert.equal((await emitAck(first, 'arena:chat:send', { text: 'rate limited' })).ok, false)
})

test('creates and joins rooms for every supported arena game, including public Canon Duel rooms', async (context) => {
  const server = createMosswingServer({ port: 0 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })

  test('authenticated players can decline and accept private challenges, then transfer the room to the game socket', async (context) => {
    const server = createMosswingServer({ port: 0, authDatabasePath: ':memory:' })
    const address = await server.start()
    const baseUrl = `http://127.0.0.1:${address.port}`
    const sockets = []
    context.after(async () => {
      sockets.forEach((socket) => socket.disconnect())
      await server.stop()
    })

    async function connect(cookie) {
      const socket = createSocket(baseUrl, {
        transports: ['websocket'],
        reconnection: false,
        ...(cookie ? { extraHeaders: { Cookie: cookie } } : {}),
      })
      sockets.push(socket)
      await once(socket, 'connect')
      return socket
    }

    const senderAccount = await registerSocketAccount(baseUrl, 'Defieur Test', '1'.repeat(64))
    const targetAccount = await registerSocketAccount(baseUrl, 'Adversaire Test', '2'.repeat(64))
    const sender = await connect(senderAccount.cookie)
    const target = await connect(targetAccount.cookie)
    const anonymous = await connect()

    const unauthorized = await emitAck(anonymous, 'arena:challenge:send', {
      targetName: targetAccount.account.name,
      game: 'tic-tac-toe',
      stake: 0,
    })
    assert.deepEqual(unauthorized, { ok: false, error: 'Connectez-vous pour lancer un défi.' })

    const offline = await emitAck(sender, 'arena:challenge:send', {
      targetName: 'Joueur Absent',
      game: 'tic-tac-toe',
      stake: 0,
    })
    assert.equal(offline.ok, false)

    const firstIncoming = waitFor(target, 'arena:challenge:incoming')
    const firstSent = await emitAck(sender, 'arena:challenge:send', {
      targetName: targetAccount.account.name,
      game: 'tic-tac-toe',
      stake: 500,
    })
    assert.equal(firstSent.ok, true)
    assert.equal((await firstIncoming).challengerName, senderAccount.account.name)
    const declinedStatus = waitFor(sender, 'arena:challenge:status', (event) => event.id === firstSent.id)
    const declined = await emitAck(target, 'arena:challenge:respond', { id: firstSent.id, decision: 'decline' })
    assert.equal(declined.ok, true)
    assert.equal((await declinedStatus).status, 'declined')

    const incoming = waitFor(target, 'arena:challenge:incoming')
    const sent = await emitAck(sender, 'arena:challenge:send', {
      targetName: targetAccount.account.name,
      game: 'tic-tac-toe',
      stake: 500,
    })
    assert.equal(sent.ok, true)
    assert.equal((await incoming).game, 'tic-tac-toe')

    const senderAccepted = waitFor(sender, 'arena:challenge:accepted')
    const targetAccepted = waitFor(target, 'arena:challenge:accepted')
    const senderRoom = waitFor(sender, 'arena:state', (state) => state.game === 'tic-tac-toe' && state.players?.length === 2)
    const accepted = await emitAck(target, 'arena:challenge:respond', { id: sent.id, decision: 'accept' })
    assert.equal(accepted.ok, true)
    const [senderJoin, targetJoin, state] = await Promise.all([senderAccepted, targetAccepted, senderRoom])
    assert.equal(senderJoin.code, targetJoin.code)
    assert.notEqual(senderJoin.token, targetJoin.token)
    assert.equal(state.game, 'tic-tac-toe')
    assert.equal(state.stake, 500)

    const replacementSocket = await connect(senderAccount.cookie)
    const reconnect = await emitAck(replacementSocket, 'arena:room:reconnect', {
      code: senderJoin.code,
      token: senderJoin.token,
    })
    assert.equal(reconnect.ok, true)
    assert.equal(reconnect.slot, 0)
  })

  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const games = [
    'tic-tac-toe', 'ping-pong', 'basketball-stars', 'cannon-duel', 'ball-rush',
    'football-19', 'head-football', 'striker-3d', 'tap-tape-arena', 'memo-5x5', 'click-color', 'word-search', 'dictation-duel', 'quiz-arena', 'logo-quiz', 'forest-bridge', 'damned-maze', 'princess-race',
    'grotte-aux-couteaux', 'colonnes-du-canyon', 'arena-helice', 'duel-de-troncs', 'chess-3d', 'embuscade',
    'moto-taxi-afrique', 'chemin-de-couleurs', 'duel-de-cartes', 'ghasaq', 'counter-siege', 'dashbot',
    'piaf-plume', 'lave-montante', 'mirror-run', 'cube-2x2-chrono', 'dino-duel', 'kiko-quest',
  ]
  for (const game of games) {
    const host = await connect()
    const guest = await connect()
    const waitingForHost = waitFor(host, 'arena:state', (state) => state.game === game && state.players.length === 1)
    const created = await emitAck(host, 'arena:room:create', {
      game,
      name: 'Hôte',
      isPublic: game === 'cannon-duel',
      stake: game === 'cannon-duel' ? 1 : 0,
    })

    test('shares Ghasaq cooperative waves and relays the second player’s shots to the host', async (context) => {
      const { first, second } = await setup(context, 'ghasaq', 20, 0, { ghasaqMode: 'coop' })
      const firstRunning = waitFor(first, 'arena:state', (state) => state.phase === 'running')
      const secondRunning = waitFor(second, 'arena:state', (state) => state.phase === 'running')
      await Promise.all([
        emitAck(first, 'arena:room:ready', { ready: true }),
        emitAck(second, 'arena:room:ready', { ready: true }),
      ])
      const [hostRoom, guestRoom] = await Promise.all([firstRunning, secondRunning])
      assert.equal(hostRoom.ghasaqMode, 'coop')
      assert.equal(guestRoom.gameState.mode, 'coop')

      const sharedEnemies = waitFor(second, 'arena:state', (state) => state.gameState?.enemies?.length === 1)
      const hostSnapshot = await emitAck(first, 'arena:input', {
        input: {
          type: 'snapshot',
          state: {
            player: { slot: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
            enemies: [{ id: 1, kind: 'raider', role: 'rifle', x: 1, y: 0, z: -2, yaw: 0 }],
            wave: 1,
            hour: 17,
            toSpawn: 0,
          },
        },
      })
      assert.equal(hostSnapshot.ok, true)
      assert.equal((await sharedEnemies).gameState.enemies[0].id, 1)

      const relayedShot = waitFor(first, 'arena:remote-input', ({ slot, input }) => slot === 1 && input?.type === 'shot')
      const guestSnapshot = await emitAck(second, 'arena:input', {
        input: { type: 'snapshot', state: { player: { slot: 1, x: 0, y: 0, z: 5, yaw: 0, pitch: 0 } } },
      })
      assert.equal(guestSnapshot.ok, true)
      const shot = await emitAck(second, 'arena:input', {
        input: { type: 'shot', weapon: 'rifle', direction: { x: 0, y: 0, z: -1 } },
      })
      assert.equal(shot.ok, true)
      assert.equal((await relayedShot).input.origin.z, 5)

      const damagedGuest = waitFor(second, 'arena:state', (state) => state.gameState?.players?.[1]?.hp < 100)
      const damage = await emitAck(first, 'arena:input', { input: { type: 'coop-damage', damage: 40 } })
      assert.equal(damage.ok, true)
      assert.ok((await damagedGuest).gameState.players[1].hp < 100)
    })

    test('resolves Ghasaq duel hits and publishes the damaged player state', async (context) => {
      const { first, second } = await setup(context, 'ghasaq', 20, 0, { ghasaqMode: 'duel' })
      const firstRunning = waitFor(first, 'arena:state', (state) => state.phase === 'running')
      const secondRunning = waitFor(second, 'arena:state', (state) => state.phase === 'running')
      await Promise.all([
        emitAck(first, 'arena:room:ready', { ready: true }),
        emitAck(second, 'arena:room:ready', { ready: true }),
      ])
      await Promise.all([firstRunning, secondRunning])

      await Promise.all([
        emitAck(first, 'arena:input', {
          input: { type: 'snapshot', state: { player: { slot: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } } },
        }),
        emitAck(second, 'arena:input', {
          input: { type: 'snapshot', state: { player: { slot: 1, x: 0, y: 0, z: -5, yaw: Math.PI, pitch: 0 } } },
        }),
      ])
      const damagedPlayer = waitFor(second, 'arena:state', (state) => state.gameState?.players?.[1]?.hp < 100)
      const shot = await emitAck(first, 'arena:input', {
        input: { type: 'shot', weapon: 'dmr', direction: { x: 0, y: 0, z: -1 } },
      })
      assert.equal(shot.ok, true)
      const state = await damagedPlayer
      assert.ok(state.gameState.players[1].hp < 100)
      assert.equal(state.phase, 'running')
    })
    assert.equal(created.ok, true, `${game} room creation`)
    await waitingForHost

    const waitingForGuest = waitFor(guest, 'arena:state', (state) => state.game === game && state.players.length === 2)
    const joined = await emitAck(guest, 'arena:room:join', {
      game,
      code: created.code,
      name: 'Invité',
      stake: game === 'cannon-duel' ? 1 : 0,
    })
    assert.equal(joined.ok, true, `${game} room join`)
    assert.equal((await waitingForGuest).yourSlot, 1)
  }
})

test('arena matchmaking pairs connected players with the same game and stake', async (context) => {
  const { server, connect } = await setupMatchmaking(context)
  const first = await connect()
  const differentStake = await connect()
  const differentGame = await connect()
  const matchingPlayer = await connect()

  assert.deepEqual(await emitAck(first, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 100, name: 'Pilote A',
  }), { ok: true, queued: true })
  assert.deepEqual(await emitAck(differentStake, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 200, name: 'Pilote B',
  }), { ok: true, queued: true })
  assert.deepEqual(await emitAck(differentGame, 'arena:matchmaking:join', {
    game: 'basketball-stars', stake: 100, name: 'Pilote C',
  }), { ok: true, queued: true })

  const profileUpdate = waitFor(first, 'arena:matchmaking:profiles', ({ profiles }) =>
    profiles.some((profile) => profile.name === 'Pilote D'))
  const opponentFound = waitFor(first, 'arena:matchmaking:found', ({ opponent }) =>
    opponent.name === 'Pilote D')
  const matchedState = waitFor(first, 'arena:state', (state) =>
    state.game === 'ping-pong' && state.players.length === 2)
  const result = await emitAck(matchingPlayer, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 100, name: 'Pilote D',
  })

  assert.equal(result.ok, true)
  assert.equal(result.queued, false)
  const [profiles] = await Promise.all([profileUpdate, opponentFound])
  assert.deepEqual(profiles.profiles.map((profile) => profile.name), ['Pilote D'])
  const roomState = await matchedState
  assert.deepEqual(roomState.players.map((player) => player.name), ['Pilote A', 'Pilote D'])
  const room = server.arenaRooms.get(result.code)
  assert.equal(room.stake, 100)
  assert.deepEqual(room.escrowed, [100, 100])
  assert.deepEqual(await emitAck(first, 'arena:matchmaking:cancel'), { ok: false, matched: true })
  assert.equal(server.arenaRooms.size, 1)
})

test('arena matchmaking shares validated avatar data with the matched opponent', async (context) => {
  const { connect } = await setupMatchmaking(context)
  const first = await connect()
  const second = await connect()
  const avatar = `data:image/png;base64,${'a'.repeat(120)}`
  const fallbackAvatar = '/images/extracted/avatar-light.png'
  const firstFound = waitFor(first, 'arena:matchmaking:found')
  const secondFound = waitFor(second, 'arena:matchmaking:found')
  const matchedState = waitFor(first, 'arena:state', (state) =>
    state.game === 'ping-pong' && state.players.length === 2)

  assert.deepEqual(await emitAck(first, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Pilote A', avatar,
  }), { ok: true, queued: true })
  const result = await emitAck(second, 'arena:matchmaking:join', {
    game: 'ping-pong',
    stake: 0,
    name: 'Pilote B',
    avatar: 'data:image/svg+xml,<svg onload=alert(1)>',
  })

  assert.equal(result.ok, true)
  assert.equal(result.queued, false)
  const [firstMatch, secondMatch, roomState] = await Promise.all([firstFound, secondFound, matchedState])
  assert.equal(firstMatch.opponent.avatar, fallbackAvatar)
  assert.equal(secondMatch.opponent.avatar, avatar)
  assert.equal(roomState.players[0].avatar, avatar)
  assert.equal(roomState.players[1].avatar, fallbackAvatar)
})

test('arena matchmaking pairs guest sessions that share their demo wallet', async (context) => {
  const { server, connect } = await setupMatchmaking(context)
  const first = await connect()
  const second = await connect()
  const walletId = 'shared-demo-wallet'
  const matchedState = waitFor(first, 'arena:state', (state) =>
    state.game === 'ping-pong' && state.players.length === 2)

  assert.deepEqual(await emitAck(first, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 100, name: 'Pilote A', walletId,
  }), { ok: true, queued: true })

  const result = await emitAck(second, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 100, name: 'Pilote B', walletId,
  })

  assert.equal(result.ok, true)
  assert.equal(result.queued, false)
  const roomState = await matchedState
  assert.deepEqual(roomState.players.map((player) => player.name), ['Pilote A', 'Pilote B'])
  assert.deepEqual(server.arenaRooms.get(result.code).escrowed, [100, 100])
})

test('arena matchmaking does not match the same authenticated account against itself', async (context) => {
  const { server, connect } = await setupMatchmaking(context)
  const first = await connect()
  const second = await connect()
  const accountId = 'same-account'
  server.io.sockets.sockets.get(first.id).data.accountId = accountId
  server.io.sockets.sockets.get(second.id).data.accountId = accountId

  assert.deepEqual(await emitAck(first, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Pilote A',
  }), { ok: true, queued: true })
  assert.deepEqual(await emitAck(second, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Pilote B',
  }), {
    ok: false,
    error: 'Ce compte recherche déjà un adversaire pour ce jeu et cette mise.',
  })
  assert.equal(server.arenaRooms.size, 0)
})

test('cancelling arena matchmaking removes the player from the queue', async (context) => {
  const { server, connect } = await setupMatchmaking(context)
  const cancelled = await connect()
  const queued = await connect()
  const matchingPlayer = await connect()

  assert.equal((await emitAck(cancelled, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Annulé',
  })).queued, true)
  assert.deepEqual(await emitAck(cancelled, 'arena:matchmaking:cancel'), { ok: true })
  assert.equal((await emitAck(queued, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Pilote B',
  })).queued, true)

  const result = await emitAck(matchingPlayer, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Pilote C',
  })
  assert.equal(result.ok, true)
  assert.equal(result.queued, false)
  const room = server.arenaRooms.get(result.code)
  assert.deepEqual(room.players.map((player) => player.name), ['Pilote B', 'Pilote C'])
  assert.equal(server.arenaRooms.size, 1)
})

test('arena matchmaking pairs Logo Quiz players in the same game and stake', async (context) => {
  const { server, connect } = await setupMatchmaking(context)
  const first = await connect()
  const second = await connect()

  assert.equal((await emitAck(first, 'arena:matchmaking:join', {
    game: 'logo-quiz', stake: 500, name: 'Quiz A',
  })).queued, true)
  const matchedState = waitFor(first, 'arena:state', (state) =>
    state.game === 'logo-quiz' && state.players.length === 2)
  const result = await emitAck(second, 'arena:matchmaking:join', {
    game: 'logo-quiz', stake: 500, name: 'Quiz B',
  })

  assert.equal(result.ok, true)
  assert.equal(result.queued, false)
  assert.deepEqual((await matchedState).players.map((player) => player.name), ['Quiz A', 'Quiz B'])
  assert.equal(server.arenaRooms.get(result.code).stake, 500)
})

test('disconnecting removes a player from arena matchmaking', async (context) => {
  const { server, connect } = await setupMatchmaking(context)
  const disconnected = await connect()
  const queued = await connect()
  const matchingPlayer = await connect()

  assert.equal((await emitAck(disconnected, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Déconnecté',
  })).queued, true)
  const serverDisconnect = once(server.io.sockets.sockets.get(disconnected.id), 'disconnect')
  disconnected.disconnect()
  await serverDisconnect

  assert.equal((await emitAck(queued, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Pilote B',
  })).queued, true)
  const result = await emitAck(matchingPlayer, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 0, name: 'Pilote C',
  })

  assert.equal(result.ok, true)
  assert.equal(result.queued, false)
  const room = server.arenaRooms.get(result.code)
  assert.deepEqual(room.players.map((player) => player.name), ['Pilote B', 'Pilote C'])
  assert.equal(server.arenaRooms.size, 1)
})

test('arena matchmaking joins a compatible public room', async (context) => {
  const { server, connect } = await setupMatchmaking(context)
  const host = await connect()
  const searcher = await connect()
  const hostState = waitFor(host, 'arena:state', (state) => state.players.length === 2)
  const created = await emitAck(host, 'arena:room:create', {
    game: 'ping-pong', name: 'Hôte public', isPublic: true, stake: 100,
  })
  const result = await emitAck(searcher, 'arena:matchmaking:join', {
    game: 'ping-pong', stake: 100, name: 'Chercheur',
  })

  assert.equal(result.ok, true)
  assert.equal(result.code, created.code)
  assert.equal((await hostState).players.map((player) => player.name).join(', '), 'Hôte public, Chercheur')
  assert.equal(server.arenaRooms.size, 1)
})

test('relays Striker 3D inputs and confirms the result with both players', async (context) => {
  const { first, second } = await setup(context, 'striker-3d')
  const firstStarted = waitFor(first, 'arena:state', (room) => room.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (room) => room.phase === 'running')
  await emitAck(first, 'arena:room:ready', { ready: true })
  await emitAck(second, 'arena:room:ready', { ready: true })
  await Promise.all([firstStarted, secondStarted])

  const firstTeamState = waitFor(first, 'arena:state',
    (room) => room.gameState.teamSelections?.[0] === 'ARGENTINA')
  const firstTeamChoice = await emitAck(first, 'arena:game:action', {
    type: 'striker-3d:team-select',
    team: 'ARGENTINA',
  })
  assert.equal(firstTeamChoice.ok, true)
  await firstTeamState
  const invalidTeamChoice = await emitAck(second, 'arena:game:action', {
    type: 'striker-3d:team-select',
    team: 'UNKNOWN',
  })
  assert.equal(invalidTeamChoice.ok, false)
  const bothTeamState = waitFor(second, 'arena:state',
    (room) => room.gameState.teamSelections?.[0] === 'ARGENTINA' &&
      room.gameState.teamSelections?.[1] === 'SPAIN')
  const secondTeamChoice = await emitAck(second, 'arena:game:action', {
    type: 'striker-3d:team-select',
    team: 'SPAIN',
  })
  assert.equal(secondTeamChoice.ok, true)
  await bothTeamState

  const relayed = waitFor(second, 'arena:striker-3d:input')
  const command = await emitAck(first, 'arena:game:action', {
    type: 'striker-3d:input',
    input: {
      move: { x: 2, y: -0.5 },
      sprint: true,
      shoot: { pressed: true, heldSecs: 0.3 },
      pause: { pressed: true },
    },
  })
  assert.equal(command.ok, true)
  const received = await relayed
  assert.equal(received.slot, 0)
  assert.deepEqual(received.input.move, { x: 1, y: -0.5 })
  assert.equal(received.input.sprint, true)
  assert.equal(received.input.pause.pressed, true)

  const finishedState = waitFor(first, 'arena:state', (room) => room.phase === 'finished')
  const finished = await emitAck(first, 'arena:game:action', {
    type: 'striker-3d:finished',
    scores: [2, 1],
  })
  assert.equal(finished.ok, true)
  const guestFinished = await emitAck(second, 'arena:game:action', {
    type: 'striker-3d:finished',
    scores: [2, 1],
  })
  assert.equal(guestFinished.ok, true)
  const result = await finishedState
  assert.deepEqual(result.gameState.scores, [2, 1])
  assert.equal(result.gameState.resultStatus, 'verified')
  assert.equal(result.winnerSlot, 0)
})

test('keeps Striker 3D rooms free and treats mismatched client results as unconfirmed', async (context) => {
  const server = createMosswingServer({ port: 0, countdownMs: 20 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const host = await connect()
  const rejectedStake = await emitAck(host, 'arena:room:create', {
    game: 'striker-3d',
    name: 'Hôte',
    stake: 25,
  })
  assert.equal(rejectedStake.ok, false)

  const guest = await connect()
  const created = await emitAck(host, 'arena:room:create', {
    game: 'striker-3d',
    name: 'Hôte',
    stake: 0,
    isPublic: true,
  })
  assert.equal(created.ok, true)
  const joined = await emitAck(guest, 'arena:room:join', {
    game: 'striker-3d',
    code: created.code,
    name: 'Invité',
    stake: 0,
  })
  assert.equal(joined.ok, true)

  const hostStarted = waitFor(host, 'arena:state', (room) => room.phase === 'running')
  const guestStarted = waitFor(guest, 'arena:state', (room) => room.phase === 'running')
  await Promise.all([
    emitAck(host, 'arena:room:ready', { ready: true }),
    emitAck(guest, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([hostStarted, guestStarted])

  const hostReport = await emitAck(host, 'arena:game:action', {
    type: 'striker-3d:finished',
    scores: [4, 1],
  })
  assert.equal(hostReport.ok, true)
  const finishedState = waitFor(host, 'arena:state', (room) => room.phase === 'finished')
  const guestReport = await emitAck(guest, 'arena:game:action', {
    type: 'striker-3d:finished',
    scores: [1, 4],
  })
  assert.equal(guestReport.ok, true)
  const result = await finishedState
  assert.equal(result.winnerSlot, null)
  assert.equal(result.stake, 0)
  assert.equal(result.gameState.scores, null)
  assert.equal(result.gameState.resultStatus, 'disputed')
})

test('runs Quiz Arena as an online duel with private jokers and server-checked answers', async (context) => {
  const { server, first, second, created } = await setup(context, 'quiz-arena')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.game === 'quiz-arena' && state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.game === 'quiz-arena' && state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstRoom, secondRoom] = await Promise.all([firstStarted, secondStarted])
  assert.ok(firstRoom.gameState.roundRemainingMs <= 15_000 && firstRoom.gameState.roundRemainingMs > 14_000)
  assert.equal(firstRoom.gameState.question.prompt, secondRoom.gameState.question.prompt)
  assert.equal(firstRoom.gameState.question.options.length, 4)
  assert.equal('correctIndex' in firstRoom.gameState.question, false)

  const hostJoker = waitFor(first, 'arena:state', (state) => state.gameState?.eliminated?.length === 2)
  const guestJoker = waitFor(second, 'arena:state', (state) => state.gameState?.phase === 'question'
    && state.gameState?.jokers?.[1] === 3 && state.gameState?.eliminated?.length === 0)
  assert.equal((await emitAck(first, 'arena:game:action', { type: 'quiz:joker' })).ok, true)
  assert.equal((await hostJoker).gameState.eliminated.length, 2)
  assert.deepEqual((await guestJoker).gameState.eliminated, [])

  const state = server.arenaRooms.get(created.code).gameState
  const correctIndex = state.questions[0].correctIndex
  const wrongIndex = (correctIndex + 1) % 4
  const hostWaiting = waitFor(first, 'arena:state', (next) => next.gameState?.submitted?.[0] === true
    && next.gameState?.phase === 'question')
  assert.equal((await emitAck(first, 'arena:game:action', { type: 'quiz:answer', answer: correctIndex })).ok, true)
  const waitingState = await hostWaiting
  assert.equal('answers' in waitingState.gameState, false)
  assert.equal('results' in waitingState.gameState, false)

  const firstReveal = waitFor(first, 'arena:state', (next) => next.gameState?.phase === 'reveal')
  const secondReveal = waitFor(second, 'arena:state', (next) => next.gameState?.phase === 'reveal')
  assert.equal((await emitAck(second, 'arena:game:action', { type: 'quiz:answer', answer: wrongIndex })).ok, true)
  const secondWaiting = await waitFor(second, 'arena:state', (next) => next.gameState?.submitted?.[1] === true
    && next.gameState?.phase === 'question')
  assert.equal('answers' in secondWaiting.gameState, false)
  assert.equal('results' in secondWaiting.gameState, false)
  assert.deepEqual(state.scores, [0, 0])
  state.roundDeadline = Date.now()
  const [firstResult, secondResult] = await Promise.all([firstReveal, secondReveal])
  assert.ok(firstResult.gameState.revealRemainingMs <= 5000 && firstResult.gameState.revealRemainingMs > 4800)
  assert.equal(firstResult.gameState.question.correctIndex, correctIndex)
  assert.deepEqual(firstResult.gameState.scores, [100, 0])
  assert.equal('answers' in firstResult.gameState, false)
  assert.equal('answers' in secondResult.gameState, false)
  assert.equal('results' in firstResult.gameState, false)
  assert.equal('results' in secondResult.gameState, false)
})

test('runs Logo Quiz in a timed online duel with private answer feedback', async (context) => {
  const { server, first, second, created } = await setup(context, 'logo-quiz')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.game === 'logo-quiz' && state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.game === 'logo-quiz' && state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstRoom, secondRoom] = await Promise.all([firstStarted, secondStarted])
  assert.ok(firstRoom.gameState.logoQuiz.roundRemainingMs <= 15_000 && firstRoom.gameState.logoQuiz.roundRemainingMs > 14_000)
  assert.equal(firstRoom.gameState.logoQuiz.question.logoId, secondRoom.gameState.logoQuiz.question.logoId)
  assert.equal('answer' in firstRoom.gameState.logoQuiz.question, false)

  const match = server.arenaRooms.get(created.code).gameState
  const correctAnswer = match.questions[0].answer
  const hostFeedback = waitFor(first, 'arena:state', (state) => state.gameState?.logoQuiz?.answerResult === 'correct'
    && state.gameState?.logoQuiz?.phase === 'question')
  const guestViewUpdate = waitFor(second, 'arena:state', (state) => state.gameState?.logoQuiz?.submitted?.[0] === true
    && state.gameState?.logoQuiz?.phase === 'question')
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'logo-quiz:answer',
    answer: correctAnswer,
  })).ok, true)
  const [hostAnswerView, guestView] = await Promise.all([hostFeedback, guestViewUpdate])
  assert.equal(hostAnswerView.gameState.logoQuiz.answerResult, 'correct')
  assert.equal(guestView.gameState.logoQuiz.answerResult, null)
  assert.equal('answer' in guestView.gameState.logoQuiz.question, false)

  const firstReveal = waitFor(first, 'arena:state', (state) => state.gameState?.logoQuiz?.phase === 'reveal')
  const secondReveal = waitFor(second, 'arena:state', (state) => state.gameState?.logoQuiz?.phase === 'reveal')
  assert.equal((await emitAck(second, 'arena:game:action', {
    type: 'logo-quiz:answer',
    answer: 'incorrect',
  })).ok, true)
  const [hostResult, guestResult] = await Promise.all([firstReveal, secondReveal])
  assert.equal(hostResult.gameState.logoQuiz.question.answer, correctAnswer)
  assert.equal(hostResult.gameState.logoQuiz.answerResult, 'correct')
  assert.equal(guestResult.gameState.logoQuiz.answerResult, 'wrong')
  assert.equal(hostResult.gameState.logoQuiz.scores[0] > 0, true)
  assert.equal(hostResult.gameState.logoQuiz.scores[1], 0)
})

test('finishes Logo Quiz from its authoritative match state', async (context) => {
  const { server, first, second, created } = await setup(context, 'logo-quiz')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.game === 'logo-quiz' && state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await firstStarted

  const firstFinished = waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  const secondFinished = waitFor(second, 'arena:state', (state) => state.phase === 'finished')
  const match = server.arenaRooms.get(created.code).gameState
  match.status = 'finished'
  match.winner = 1

  const [firstResult, secondResult] = await Promise.all([firstFinished, secondFinished])
  assert.equal(firstResult.winnerSlot, 1)
  assert.equal(secondResult.winnerSlot, 1)
})

test('runs the three supplied games in free online score races', async (context) => {
  for (const game of ['piaf-plume', 'lave-montante', 'mirror-run']) {
    const { server, first, second, created } = await setup(context, game)
    const firstStarted = waitFor(first, 'arena:state', (state) => state.game === game && state.phase === 'running')
    const secondStarted = waitFor(second, 'arena:state', (state) => state.game === game && state.phase === 'running')
    await Promise.all([
      emitAck(first, 'arena:room:ready', { ready: true }),
      emitAck(second, 'arena:room:ready', { ready: true }),
    ])
    const [firstRoom, secondRoom] = await Promise.all([firstStarted, secondStarted])
    assert.equal(firstRoom.stake, 0)
    assert.equal(firstRoom.isPublic, false)
    assert.equal(firstRoom.gameState.status, 'playing')

    const waiting = waitFor(first, 'arena:state', (state) => state.game === game && state.gameState?.scores?.[0] === 120)
    assert.equal((await emitAck(first, 'arena:input', {
      input: {
        progress: 50,
        score: 120,
        finished: true,
        position: { x: 2, y: 10, z: 3 },
      },
    })).ok, true)
    const updatedState = await waiting
    assert.equal(updatedState.phase, 'running')
    assert.deepEqual(updatedState.gameState.positions[0], { x: 2, y: 10, z: 3 })
    const opponentState = waitFor(second, 'arena:state', (state) => state.game === game
      && state.gameState?.positions?.[0]?.x === 2)
    assert.deepEqual((await opponentState).gameState.positions[0], { x: 2, y: 10, z: 3 })
    const finishedState = waitFor(first, 'arena:state', (state) => state.game === game && state.phase === 'finished')
    assert.equal((await emitAck(second, 'arena:input', {
      input: { progress: 75, score: 150, finished: true },
    })).ok, true)
    const finished = await finishedState
    assert.equal(finished.gameState.winner, 1)
    assert.deepEqual(finished.gameState.scores, [120, 150])
    assert.equal(server.arenaRooms.get(created.code).winnerSlot, 1)
    assert.equal(secondRoom.game, game)
  }
})

test('runs Cube 2×2 Chrono in a free online room and synchronizes both move histories', async (context) => {
  const { server, first, second, created } = await setup(context, 'cube-2x2-chrono', 15)
  const firstStarted = waitFor(first, 'arena:state', (state) => state.game === 'cube-2x2-chrono' && state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.game === 'cube-2x2-chrono' && state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstRoom, secondRoom] = await Promise.all([firstStarted, secondStarted])
  assert.equal(firstRoom.stake, 0)
  assert.equal(firstRoom.gameState.status, 'playing')
  assert.ok(Number.isSafeInteger(firstRoom.seed))

  const firstMove = ['R']
  const firstUpdate = waitFor(second, 'arena:state', (state) => state.gameState?.positions?.[0]?.moves?.length === 1)
  assert.equal((await emitAck(first, 'arena:input', {
    input: {
      progress: 1,
      score: 1,
      finished: false,
      position: {
        x: 1, y: 1, z: 0, moves: firstMove, solved: false,
        view: { theta: 1.5, phi: 1.1, zoom: 1.2 },
      },
    },
  })).ok, true)
  const synchronized = await firstUpdate
  assert.deepEqual(synchronized.gameState.positions[0].moves, firstMove)
  assert.deepEqual(synchronized.gameState.positions[0].view, { theta: 1.5, phi: 1.1, zoom: 1.2 })

  const firstFinished = waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(first, 'arena:input', {
    input: {
      progress: 100,
      score: 2,
      finished: true,
      position: { x: 2, y: 2, z: 0, moves: ['R', "U'"], solved: true },
    },
  })).ok, true)
  assert.equal((await emitAck(second, 'arena:input', {
    input: {
      progress: 1,
      score: 1,
      finished: false,
      position: { x: 1, y: 1, z: 0, moves: ['F'], solved: false },
    },
  })).ok, true)
  assert.equal((await emitAck(second, 'arena:input', {
    input: {
      progress: 100,
      score: 2,
      finished: true,
      position: { x: 2, y: 2, z: 0, moves: ['F', 'B'], solved: true },
    },
  })).ok, true)
  const finished = await firstFinished
  assert.equal(finished.gameState.winner, 0)
  assert.deepEqual(finished.gameState.scores, [2, 2])
  assert.equal(server.arenaRooms.get(created.code).winnerSlot, 0)
  assert.equal(secondRoom.game, 'cube-2x2-chrono')
})

test('lists free race and Snake rooms for public matchmaking', async (context) => {
  const server = createMosswingServer({ port: 0 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  for (const game of ['lave-montante', 'mirror-run', 'cube-2x2-chrono', 'snake-ia']) {
    const host = await connect()
    const guest = await connect()
    if (game === 'lave-montante') {
      const privateGame = await emitAck(host, 'arena:room:create', {
        game: 'piaf-plume', name: 'Pilote A', walletId: 'public-race-wallet', isPublic: true, stake: 0,
      })
      assert.equal(privateGame.ok, false)
    }
    const listedRooms = waitFor(host, 'arena:public-rooms', (rooms) => rooms.some((room) => room.game === game))
    const created = await emitAck(host, 'arena:room:create', {
      game, name: 'Pilote A', walletId: 'public-race-wallet', isPublic: true, stake: 0,
    })
    assert.equal(created.ok, true)
    const rooms = await listedRooms
    assert.ok(rooms.some((room) => room.game === game && room.code === created.code && room.stake === 0))
    const joinedState = waitFor(guest, 'arena:state', (state) => state.code === created.code && state.players.length === 2)
    const joined = await emitAck(guest, 'arena:room:join', {
      game, code: created.code, name: 'Pilote B', walletId: 'public-race-wallet', stake: 0,
    })
    assert.equal(joined.ok, true)
    assert.equal((await joinedState).game, game)
  }
})

test('runs Moto Taxi controls through the server and relays the opponent input', async (context) => {
  const { server, first, second, created } = await setup(context, 'moto-taxi-afrique', 15)
  const started = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started
  const remoteInput = waitFor(second, 'arena:remote-input', (message) => message.slot === 0)
  assert.equal((await emitAck(first, 'arena:input', {
    input: { action: 'gas', pressed: true },
  })).ok, true)
  assert.deepEqual((await remoteInput).input, { action: 'gas', pressed: true })
  await new Promise((resolve) => setTimeout(resolve, 120))
  const state = server.arenaRooms.get(created.code).gameState
  assert.equal(state.players[0].distance, 0)
  state.phase = 'racing'
  await new Promise((resolve) => setTimeout(resolve, 120))
  assert.ok(state.players[0].distance > 0)
  assert.equal(state.players[0].input.gas, true)
})

test('runs Chemin de couleurs with hidden input path and server-checked tiles', async (context) => {
  const { server, first, second, created } = await setup(context, 'chemin-de-couleurs', 15)
  const started = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started
  const room = server.arenaRooms.get(created.code)
  const sequence = [...room.gameState.path]
  room.gameState.phase = 'input'
  room.gameState.phaseEndsAt = null
  room.gameState.inputDeadline = Date.now() + 10_000
  const updated = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running' && state.gameState.progress[0] === 1),
    waitFor(second, 'arena:state', (state) => state.phase === 'running' && state.gameState.progress[0] === 1),
  ])
  assert.equal((await emitAck(first, 'arena:input', {
    input: { type: 'tile', tile: sequence[0] },
  })).ok, true)
  const [hostState, guestState] = await updated
  assert.equal(hostState.gameState.path, undefined)
  assert.equal(guestState.gameState.path, undefined)
  assert.equal(guestState.gameState.progress[0], 1)
  assert.equal((await emitAck(second, 'arena:input', {
    input: { type: 'tile', tile: (sequence[0] + 1) % 25 },
  })).ok, false)
  for (const tile of sequence.slice(1)) {
    room.gameState.lastActionAt[0] = 0
    assert.equal((await emitAck(first, 'arena:input', {
      input: { type: 'tile', tile },
    })).ok, true)
  }
  assert.equal(room.gameState.turnSlot, 1)
  assert.equal(room.gameState.path.length, 10)
  assert.notDeepEqual(room.gameState.path, sequence)
  room.gameState.phase = 'input'
  room.gameState.phaseEndsAt = null
  room.gameState.inputDeadline = Date.now() + 10_000
  assert.equal((await emitAck(second, 'arena:input', {
    input: { type: 'tile', tile: (room.gameState.path[0] + 1) % 25 },
  })).ok, true)
  assert.equal(room.gameState.failed[1], true)
  assert.equal(room.gameState.status, 'finished')
})

test('runs Duel de cartes with private hands, alternating turns and a timed reveal', async (context) => {
  const { server, first, second, created } = await setup(context, 'duel-de-cartes', 15)
  const started = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started
  const room = server.arenaRooms.get(created.code)
  assert.ok(room.gameState.hands[0].every(Number.isInteger))
  const privateFirst = waitFor(first, 'arena:state', (state) => state.phase === 'running' && state.gameState.turn === 1)
  const privateSecond = waitFor(second, 'arena:state', (state) => state.phase === 'running' && state.gameState.turn === 1)
  const firstCard = room.gameState.hands[0][0]
  assert.equal((await emitAck(first, 'arena:input', {
    input: { type: 'play-card', card: firstCard },
  })).ok, true)
  const [firstView, secondView] = await Promise.all([privateFirst, privateSecond])
  assert.equal(firstView.gameState.hands[1].every((card) => card === null), true)
  assert.equal(secondView.gameState.hands[0].every((card) => card === null), true)
  assert.equal(firstView.gameState.played[0], null)
  const secondCard = room.gameState.hands[1][0]
  const reveal = waitFor(first, 'arena:state', (state) => state.phase === 'running' && state.gameState.phase === 'reveal')
  assert.equal((await emitAck(second, 'arena:input', {
    input: { type: 'play-card', card: secondCard },
  })).ok, true)
  assert.deepEqual((await reveal).gameState.played, [firstCard, secondCard])
  const nextRound = waitFor(first, 'arena:state', (state) => state.phase === 'running' && state.gameState.round === 2)
  room.gameState.revealEndsAt = Date.now()
  await nextRound
  assert.equal(room.gameState.phase, 'play')
})

test('runs Chasse aux mots in a shared two-player room and scores validated selections', async (context) => {
  const { server, first, second, created } = await setup(context, 'word-search', 15, 0, { category: 'Animaux' })
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const game = server.arenaRooms.get(created.code).gameState.wordSearch
  assert.equal(game.category, 'Animaux')
  let selected = null
  let expectedPoints = 0
  for (let start = 0; start < game.grid.length && !selected; start += 1) {
    for (let end = 0; end < game.grid.length; end += 1) {
      const path = findWordSearchPath(game, start, end)
      if (path) {
        selected = { start, end }
        expectedPoints = path.points
        break
      }
    }
  }
  assert.ok(selected)
  const updatedStates = Promise.all([
    waitFor(first, 'arena:state', (state) =>
      state.phase === 'running' && state.gameState.wordSearch.found.length === 1,
    ),
    waitFor(second, 'arena:state', (state) =>
    state.phase === 'running' && state.gameState.wordSearch.found.length === 1,
    ),
  ])
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'word-search:select', ...selected,
  })).ok, true)
  const [hostState, guestState] = await updatedStates
  assert.equal(guestState.gameState.wordSearch.scores[0], expectedPoints)
  assert.equal(guestState.gameState.wordSearch.foundCounts[0], 1)
  assert.equal(guestState.gameState.wordSearch.found[0].slot, 0)
  assert.deepEqual(hostState.gameState.wordSearch, guestState.gameState.wordSearch)
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'word-search:select', ...selected,
  })).ok, false)
  assert.equal(game.scores[0], expectedPoints)

  for (const placement of game.placements) {
    if (game.found.some((entry) => entry.word === placement.word)) continue
    const result = await emitAck(second, 'arena:game:action', {
      type: 'word-search:select',
      start: placement.cells[0],
      end: placement.cells.at(-1),
    })
    assert.equal(result.ok, true)
  }
  assert.equal(server.arenaRooms.get(created.code).phase, 'finished')
  assert.equal(game.status, 'finished')
  assert.equal(game.found.length, game.words.length)
})

test('runs Dictée Éclair in a shared room and awards a round only for an exact copy', async (context) => {
  const { server, first, second, created } = await setup(context, 'dictation-duel', 15)
  const started = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started
  const game = server.arenaRooms.get(created.code).gameState.dictation
  const updates = Promise.all([
    waitFor(first, 'arena:state', (state) =>
      state.phase === 'running' && state.gameState.scores[0] === 1,
    ),
    waitFor(second, 'arena:state', (state) =>
      state.phase === 'running' && state.gameState.scores[0] === 1,
    ),
  ])
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'dictation:submit', answer: game.sentence,
  })).ok, true)
  const [hostState, guestState] = await updates
  assert.equal(hostState.gameState.dictation.phase, 'intermission')
  assert.equal(hostState.gameState.dictation.lastResult.correct, true)
  assert.deepEqual(hostState.gameState, guestState.gameState)
  assert.equal((await emitAck(second, 'arena:game:action', {
    type: 'dictation:submit', answer: game.sentence,
  })).ok, false)
})

test('runs Grotte aux Couteaux from validated movement input and broadcasts shared positions', async (context) => {
  const { server, first, second, created } = await setup(context, 'grotte-aux-couteaux', 15, 100)
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const initial = await waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const initialZ = initial.gameState.players[0].z
  assert.equal((await emitAck(first, 'arena:input', { input: { direction: -1 } })).ok, true)
  const [hostUpdate, guestUpdate] = await Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running' && state.gameState.players[0].z < initialZ),
    waitFor(second, 'arena:state', (state) => state.phase === 'running' && state.gameState.players[0].z < initialZ),
  ])
  assert.equal(hostUpdate.gameState.players[0].z, guestUpdate.gameState.players[0].z)
  assert.equal((await emitAck(first, 'arena:input', { input: { z: 100, lives: 0 } })).ok, false)
  assert.equal(hostUpdate.gameState.players[0].lives, 20)
  const room = server.arenaRooms.get(created.code)
  room.gameState.status = 'finished'
  room.gameState.winner = 0
  const finished = await waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  assert.equal(finished.winnerSlot, 0)
  assert.equal(finished.payout, 200)
})

test('runs Colonnes du Canyon with server-side movement and a shared course', async (context) => {
  const { server, first, second, created } = await setup(context, 'colonnes-du-canyon', 15, 100)
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const initial = await waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const initialX = initial.gameState.players[0].x
  assert.equal((await emitAck(first, 'arena:input', { input: { right: true } })).ok, true)
  const [hostUpdate, guestUpdate] = await Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running' && state.gameState.players[0].x > initialX),
    waitFor(second, 'arena:state', (state) => state.phase === 'running' && state.gameState.players[0].x > initialX),
  ])
  assert.equal(hostUpdate.gameState.players[0].x, guestUpdate.gameState.players[0].x)
  assert.equal(hostUpdate.gameState.pillars.length, 20)
  assert.equal((await emitAck(first, 'arena:input', { input: { x: 10000 } })).ok, false)
  const room = server.arenaRooms.get(created.code)
  room.gameState.status = 'finished'
  room.gameState.winner = 1
  const finished = await waitFor(second, 'arena:state', (state) => state.phase === 'finished')
  assert.equal(finished.winnerSlot, 1)
  assert.equal(finished.payout, 200)
})

test('runs Arène Hélice with validated movement and a shared server simulation', async (context) => {
  const { first, second } = await setup(context, 'arena-helice', 15)
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await waitFor(first, 'arena:state', (state) => state.phase === 'running')
  assert.equal((await emitAck(first, 'arena:input', {
    input: { x: 2, z: 0, jump: true },
  })).ok, false)
  const hostUpdate = waitFor(first, 'arena:state', (state) =>
    state.phase === 'running' && state.gameState.players[0].input.x === 0.75,
  )
  const guestUpdate = waitFor(second, 'arena:state', (state) =>
    state.phase === 'running' && state.gameState.players[0].input.x === 0.75,
  )
  const guestInput = waitFor(second, 'arena:remote-input', (message) => message.slot === 0)
  assert.equal((await emitAck(first, 'arena:input', {
    input: { x: 0.75, z: -0.25, jump: true },
  })).ok, true)
  const [hostState, guestState] = await Promise.all([hostUpdate, guestUpdate])
  assert.deepEqual((await guestInput).input, { x: 0.75, z: -0.25, jump: true })
  assert.deepEqual(hostState.gameState.players, guestState.gameState.players)
  assert.equal(hostState.gameState.players[0].input.jump, true)
  assert.equal(hostState.gameState.target, 5)
  const hostInput = waitFor(first, 'arena:remote-input', (message) => message.slot === 1)
  assert.equal((await emitAck(second, 'arena:input', {
    input: { x: -0.5, z: 0, jump: false },
  })).ok, true)
  assert.deepEqual((await hostInput).input, { x: -0.5, z: 0, jump: false })
  const guestJump = waitFor(first, 'arena:remote-input', (message) =>
    message.slot === 1 && message.input.jump === true,
  )
  assert.equal((await emitAck(second, 'arena:input', {
    input: { x: -0.5, z: 0, jump: true },
  })).ok, true)
  assert.equal((await guestJump).input.jump, true)
})

test('runs Duel de Troncs with validated lane and jump actions in shared rooms', async (context) => {
  const { first, second } = await setup(context, 'duel-de-troncs', 15)
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await waitFor(first, 'arena:state', (state) => state.phase === 'running')
  assert.equal((await emitAck(first, 'arena:input', {
    input: { action: 'admin' },
  })).ok, false)
  const hostUpdate = waitFor(first, 'arena:state', (state) =>
    state.phase === 'running' && state.gameState.players[0].lane === 1,
  )
  const guestUpdate = waitFor(second, 'arena:state', (state) =>
    state.phase === 'running' && state.gameState.players[0].lane === 1,
  )
  assert.equal((await emitAck(first, 'arena:input', {
    input: { action: 'right' },
  })).ok, true)
  const [hostState, guestState] = await Promise.all([hostUpdate, guestUpdate])
  assert.deepEqual(hostState.gameState.players, guestState.gameState.players)
  assert.equal(hostState.gameState.scores.length, 2)
  assert.ok(hostState.gameState.obstacles.length > 0)
  const firstPlayerJump = waitFor(first, 'arena:state', (state) =>
    state.phase === 'running' && state.gameState.players[0].jumpTime > 0,
  )
  assert.equal((await emitAck(first, 'arena:input', {
    input: { action: 'jump' },
  })).ok, true)
  await firstPlayerJump
  const secondPlayerJump = waitFor(second, 'arena:state', (state) =>
    state.phase === 'running' && state.gameState.players[1].jumpTime > 0,
  )
  assert.equal((await emitAck(second, 'arena:input', {
    input: { action: 'jump' },
  })).ok, true)
  await secondPlayerJump
  assert.equal((await emitAck(second, 'arena:state', { state: {} })).ok, false)
})

test('runs Princess Race with server dice, pays the winner in demo credits, and supports a rematch', async (context) => {
  const server = createMosswingServer({ port: 0, countdownMs: 15, forestFinishedMs: 60_000 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const first = await connect()
  const second = await connect()
  const wallets = ['princess-race-host-wallet', 'princess-race-guest-wallet']
  const created = await emitAck(first, 'arena:room:create', {
    game: 'princess-race', name: 'Chevalier OR', walletId: wallets[0], stake: 100, isPublic: true,
  })
  assert.equal(created.ok, true)
  const joined = await emitAck(second, 'arena:room:join', {
    game: 'princess-race', code: created.code, name: 'Chevalier BLEU', walletId: wallets[1], stake: 100,
  })
  assert.equal(joined.ok, true)

  const started = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running'),
    waitFor(second, 'arena:state', (state) => state.phase === 'running'),
  ])
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstRunning, secondRunning] = await started
  assert.deepEqual(firstRunning.gameState, secondRunning.gameState)
  assert.deepEqual(firstRunning.gameState.positions, [0, 0])
  assert.deepEqual(firstRunning.gameState.redDice, [3, 3])
  assert.equal((await emitAck(second, 'arena:input', { input: { die: 'white' } })).ok, false)

  const firstAction = waitFor(first, 'arena:state', (state) => state.gameState?.lastAction?.id === 1)
  assert.equal((await emitAck(first, 'arena:input', { input: { die: 'red', result: 6 } })).ok, true)
  const afterAttack = await firstAction
  assert.equal(afterAttack.gameState.lastAction.result >= 1 && afterAttack.gameState.lastAction.result <= 6, true)
  assert.equal(afterAttack.gameState.redDice[0], 2)
  assert.equal((await emitAck(first, 'arena:input', { input: { die: 'white' } })).ok, false)

  let state = afterAttack.gameState
  while (state.winner === null) {
    const player = state.turn === 0 ? first : second
    const nextActionId = state.actionSeq + 1
    const update = waitFor(player, 'arena:state', (next) => next.gameState?.actionSeq === nextActionId)
    assert.equal((await emitAck(player, 'arena:input', { input: { die: 'white' } })).ok, true)
    state = (await update).gameState
  }

  const finished = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for settled Princess Race room')), 3000)
    const check = () => {
      const room = server.arenaRooms.get(created.code)
      if (room?.phase !== 'finished' || !room.settled) return setTimeout(check, 5)
      clearTimeout(timer)
      resolve(room)
    }
    check()
  })
  assert.equal(finished.winnerSlot, state.winner)
  assert.equal(finished.payout, 200)

  async function balance(socket, walletId) {
    const response = waitFor(socket, 'arena:demo-wallet')
    socket.emit('arena:demo-wallet:request', { walletId })
    return (await response).balance
  }
  assert.equal(await balance(state.winner === 0 ? first : second, wallets[state.winner]), 10_100)
  assert.equal(await balance(state.winner === 0 ? second : first, wallets[1 - state.winner]), 9_900)

  const rematchStarted = waitFor(first, 'arena:state', (next) => next.phase === 'running' && next.round === 2)
  await Promise.all([
    emitAck(first, 'arena:room:rematch', { ready: true }),
    emitAck(second, 'arena:room:rematch', { ready: true }),
  ])
  const rematch = await rematchStarted
  assert.deepEqual(rematch.gameState.positions, [0, 0])
  assert.deepEqual(rematch.gameState.redDice, [3, 3])
})

test('restores a Princess Race room and its authoritative progress after reconnection', async (context) => {
  const server = createMosswingServer({ port: 0, countdownMs: 15, forestDisconnectMs: 100 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  let first = await connect()
  const second = await connect()
  const created = await emitAck(first, 'arena:room:create', { game: 'princess-race' })
  await emitAck(second, 'arena:room:join', { game: 'princess-race', code: created.code })
  const started = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started
  const moved = waitFor(first, 'arena:state', (state) => state.gameState?.actionSeq === 1)
  await emitAck(first, 'arena:input', { input: { die: 'white' } })
  const beforeDisconnect = await moved
  const paused = waitFor(second, 'arena:state', (state) => state.phase === 'paused')
  first.disconnect()
  await paused

  first = await connect()
  const restored = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  assert.equal((await emitAck(first, 'arena:room:reconnect', { code: created.code, token: created.token })).ok, true)
  const resumed = await restored
  assert.deepEqual(resumed.gameState.positions, beforeDisconnect.gameState.positions)
  assert.deepEqual(resumed.gameState.redDice, beforeDisconnect.gameState.redDice)
  assert.equal(resumed.gameState.actionSeq, beforeDisconnect.gameState.actionSeq)
})

test('shares the seeded maze and validates movement for both online players', async (context) => {
  const { first, second } = await setup(context, 'damned-maze')
  const running = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running'),
    waitFor(second, 'arena:state', (state) => state.phase === 'running'),
  ])
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstState, secondState] = await running
  assert.equal(firstState.gameState.game, 'damned-maze')
  assert.deepEqual(firstState.gameState.maze, secondState.gameState.maze)
  assert.ok(firstState.gameState.monsters.length > 0)
  assert.deepEqual(firstState.gameState.monsters, secondState.gameState.monsters)
  assert.equal(firstState.gameState.floorTiles, undefined)
  assert.equal(firstState.gameState.players[0].input, undefined)

  assert.equal((await emitAck(first, 'arena:input', { input: { x: 2, z: 0 } })).ok, false)
  const start = firstState.gameState.players[0]
  const { grid, startX, startY } = firstState.gameState.maze
  const direction = [
    { x: 1, z: 0, dx: 1, dy: 0, axis: 'x' },
    { x: -1, z: 0, dx: -1, dy: 0, axis: 'x' },
    { x: 0, z: 1, dx: 0, dy: 1, axis: 'z' },
    { x: 0, z: -1, dx: 0, dy: -1, axis: 'z' },
  ].find(({ dx, dy }) => grid[startY + dy]?.[startX + dx] === 0)
  assert.ok(direction)
  const firstMoved = waitFor(first, 'arena:state', (state) => Math.abs(state.gameState.players[0][direction.axis] - start[direction.axis]) > 0.1)
  const secondMoved = waitFor(second, 'arena:state', (state) => Math.abs(state.gameState.players[0][direction.axis] - start[direction.axis]) > 0.1)
  assert.equal((await emitAck(first, 'arena:input', { input: { x: direction.x, z: direction.z } })).ok, true)
  const [movedByFirst, movedBySecond] = await Promise.all([firstMoved, secondMoved])
  assert.equal(movedByFirst.gameState.players[0].z, movedBySecond.gameState.players[0].z)

  const secondStart = movedByFirst.gameState.players[1]
  const playerOneMoved = waitFor(first, 'arena:state', (state) =>
    Math.abs(state.gameState.players[1][direction.axis] - secondStart[direction.axis]) > 0.1)
  const playerTwoMoved = waitFor(second, 'arena:state', (state) =>
    Math.abs(state.gameState.players[1][direction.axis] - secondStart[direction.axis]) > 0.1)
  assert.equal((await emitAck(second, 'arena:input', {
    input: { x: direction.x, z: direction.z },
  })).ok, true)
  const [guestState, hostState] = await Promise.all([playerOneMoved, playerTwoMoved])
  assert.deepEqual(guestState.gameState.players, hostState.gameState.players)
  assert.ok(Math.abs(guestState.gameState.players[1][direction.axis] - secondStart[direction.axis]) > 0.1)
})

test('pays the authoritative maze winner from the demo-credit stake pot', async (context) => {
  const server = createMosswingServer({ port: 0, countdownMs: 15 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const first = await connect()
  const second = await connect()
  const wallets = ['maze-stake-host-wallet', 'maze-stake-guest-wallet']
  const created = await emitAck(first, 'arena:room:create', {
    game: 'damned-maze', name: 'Éclaireur OR', walletId: wallets[0], stake: 100,
  })
  assert.equal(created.ok, true)
  assert.equal((await emitAck(second, 'arena:room:join', {
    game: 'damned-maze', code: created.code, name: 'Éclaireur BLEU', walletId: wallets[1], stake: 100,
  })).ok, true)
  const started = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running'),
    waitFor(second, 'arena:state', (state) => state.phase === 'running'),
  ])
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started

  const room = server.arenaRooms.get(created.code)
  room.gameState.status = 'finished'
  room.gameState.winner = 1
  room.gameState.result = 'win'
  room.gameState.players[0].status = 'dead'
  room.gameState.players[1].status = 'won'
  const result = await waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  assert.equal(result.winnerSlot, 1)
  assert.equal(result.payout, 200)

  async function getBalance(socket, walletId) {
    const update = waitFor(socket, 'arena:demo-wallet')
    socket.emit('arena:demo-wallet:request', { walletId })
    return (await update).balance
  }
  assert.equal(await getBalance(first, wallets[0]), 9_900)
  assert.equal(await getBalance(second, wallets[1]), 10_100)
})

test('expires a waiting maze room and removes a fully empty maze room', async (context) => {
  const server = createMosswingServer({
    port: 0,
    mazeWaitingMs: 30,
    mazeEmptyMs: 30,
    mazeDisconnectMs: 40,
  })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const host = await connect()
  const expired = waitFor(host, 'arena:expired')
  const closed = waitFor(host, 'arena:closed')
  const waitingRoom = await emitAck(host, 'arena:room:create', { game: 'damned-maze' })
  assert.equal(waitingRoom.ok, true)
  assert.match((await expired).message, /10 minutes/)
  await closed
  assert.equal(server.arenaRooms.has(waitingRoom.code), false)

  const emptyRoom = await emitAck(host, 'arena:room:create', { game: 'damned-maze' })
  assert.equal(emptyRoom.ok, true)
  host.disconnect()
  await new Promise((resolve) => setTimeout(resolve, 90))
  assert.equal(server.arenaRooms.has(emptyRoom.code), false)
})

test('reconnects maze players without losing state and ends an unrecovered round', async (context) => {
  const server = createMosswingServer({
    port: 0,
    countdownMs: 15,
    mazeDisconnectMs: 45,
    mazeFinishedMs: 35,
  })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  let first = await connect()
  const second = await connect()
  const created = await emitAck(first, 'arena:room:create', { game: 'damned-maze' })
  assert.equal((await emitAck(second, 'arena:room:join', { game: 'damned-maze', code: created.code })).ok, true)
  const running = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const beforeDisconnect = await running

  const paused = waitFor(second, 'arena:state', (state) => state.phase === 'paused')
  first.disconnect()
  await paused
  first = await connect()
  const restored = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  assert.equal((await emitAck(first, 'arena:room:reconnect', { code: created.code, token: created.token })).ok, true)
  const reconnectedState = await restored
  assert.deepEqual(reconnectedState.gameState.maze, beforeDisconnect.gameState.maze)
  assert.deepEqual(reconnectedState.gameState.players, beforeDisconnect.gameState.players)

  const finished = waitFor(second, 'arena:state', (state) => state.phase === 'finished')
  const expired = waitFor(second, 'arena:closed')
  first.disconnect()
  const result = await finished
  assert.equal(result.gameState.winner, 1)
  assert.equal(result.gameState.result, 'opponent-disconnected')
  await expired
  assert.equal(server.arenaRooms.has(created.code), false)
})

test('expires forest, princess, and new game rooms through their configured waiting timeout', async (context) => {
  const server = createMosswingServer({ port: 0, forestWaitingMs: 25 })
  const address = await server.start()
  const host = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
  context.after(async () => {
    host.disconnect()
    await server.stop()
  })
  await once(host, 'connect')
  for (const game of ['forest-bridge', 'princess-race', 'grotte-aux-couteaux', 'colonnes-du-canyon']) {
    const expired = waitFor(host, 'arena:expired')
    const closed = waitFor(host, 'arena:closed')
    const created = await emitAck(host, 'arena:room:create', { game })
    assert.equal(created.ok, true)
    assert.match((await expired).message, /10 minutes/)
    await closed
    assert.equal(server.arenaRooms.has(created.code), false)
  }
})

test('validates Tic-Tac-Toe turns and synchronizes the winning board', async (context) => {
  const { first, second } = await setup(context, 'tic-tac-toe')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([firstStarted, secondStarted])

  assert.equal((await emitAck(second, 'arena:ttt:move', { cell: 0 })).ok, false)
  assert.equal((await emitAck(first, 'arena:ttt:move', { cell: 0 })).ok, true)
  assert.equal((await emitAck(first, 'arena:ttt:move', { cell: 1 })).ok, false)
  assert.equal((await emitAck(second, 'arena:ttt:move', { cell: 3 })).ok, true)
  await emitAck(first, 'arena:ttt:move', { cell: 1 })
  await emitAck(second, 'arena:ttt:move', { cell: 4 })
  const finalState = waitFor(second, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(first, 'arena:ttt:move', { cell: 2 })).ok, true)
  const result = await finalState
  assert.deepEqual(result.gameState.board, [1, 1, 1, 2, 2, 0, 0, 0, 0])
  assert.equal(result.gameState.winner, 0)
  assert.deepEqual(result.gameState.scores, [1, 0])
})

test('shares the server-generated Memory board and allows both players to play simultaneously', async (context) => {
  const { first, second } = await setup(context, 'memo-5x5')
  const started = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running'),
    waitFor(second, 'arena:state', (state) => state.phase === 'running'),
  ])
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstState, secondState] = await started
  assert.deepEqual(firstState.gameState.cards, secondState.gameState.cards)
  assert.equal(firstState.gameState.cards.length, 25)
  assert.equal(firstState.gameState.cards.filter((card) => card.isStar).length, 1)

  const matchingIds = new Map()
  for (const card of firstState.gameState.cards.filter((item) => !item.isStar)) {
    matchingIds.set(card.symbol, [...(matchingIds.get(card.symbol) ?? []), card.id])
  }
  const [firstPair, secondPair] = [...matchingIds.values()]
  const firstView = waitFor(first, 'arena:state', (state) => state.gameState.opened.length === 1)
  const secondView = waitFor(second, 'arena:state', (state) => state.gameState.opened.length === 1)
  assert.equal((await emitAck(first, 'arena:game:action', { type: 'memory-flip', cardId: firstPair[0] })).ok, true)
  assert.equal((await emitAck(second, 'arena:game:action', { type: 'memory-flip', cardId: secondPair[0] })).ok, true)
  const [firstOpened, secondOpened] = await Promise.all([firstView, secondView])
  assert.equal(firstOpened.gameState.cards[firstPair[0]].faceUp, true)
  assert.equal(firstOpened.gameState.cards[secondPair[0]].faceUp, false)
  assert.equal(secondOpened.gameState.cards[secondPair[0]].faceUp, true)
  assert.equal(secondOpened.gameState.cards[firstPair[0]].faceUp, false)

  const firstMatched = waitFor(first, 'arena:state', (state) => state.gameState.scores[0] === 1)
  const secondMatched = waitFor(second, 'arena:state', (state) => state.gameState.scores[1] === 1)
  assert.equal((await emitAck(first, 'arena:game:action', { type: 'memory-flip', cardId: firstPair[1] })).ok, true)
  assert.equal((await emitAck(second, 'arena:game:action', { type: 'memory-flip', cardId: secondPair[1] })).ok, true)
  const [firstResult, secondResult] = await Promise.all([firstMatched, secondMatched])
  assert.ok(firstResult.gameState.cards[firstPair[0]].matched && firstResult.gameState.cards[firstPair[1]].matched)
  assert.ok(secondResult.gameState.cards[secondPair[0]].matched && secondResult.gameState.cards[secondPair[1]].matched)
})

test('makes free Tic-Tac-Toe rooms public and lets matchmaking join them', async (context) => {
  const server = createMosswingServer({ port: 0 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })

  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const host = await connect()
  const guest = await connect()
  const listedRooms = waitFor(host, 'arena:public-rooms', (rooms) =>
    rooms.some((room) => room.game === 'tic-tac-toe' && room.stake === 0))
  const created = await emitAck(host, 'arena:room:create', {
    game: 'tic-tac-toe',
    name: 'Hôte',
    walletId: 'tic-tac-toe-public-host',
    isPublic: true,
    stake: 0,
  })
  assert.equal(created.ok, true)
  assert.equal((await listedRooms).some((room) => room.code === created.code), true)

  const joinedRoom = waitFor(host, 'arena:state', (state) =>
    state.game === 'tic-tac-toe' && state.players.length === 2)
  const joined = await emitAck(guest, 'arena:matchmaking:join', {
    game: 'tic-tac-toe',
    name: 'Invité',
    walletId: 'tic-tac-toe-public-guest',
    stake: 0,
  })
  assert.equal(joined.ok, true)
  assert.equal((await joinedRoom).code, created.code)
})

test('lists public rooms, requires equal demo stakes, and pays the winner from the server escrow', async (context) => {
  const server = createMosswingServer({ port: 0, countdownMs: 20 })
  const address = await server.start()
  const sockets = []
  context.after(async () => {
    sockets.forEach((socket) => socket.disconnect())
    await server.stop()
  })
  async function connect() {
    const socket = createSocket(`http://127.0.0.1:${address.port}`, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    await once(socket, 'connect')
    return socket
  }

  const first = await connect()
  const second = await connect()
  const firstWallet = 'wallet-player-one'
  const secondWallet = 'wallet-player-two'
  const secondInitialBalance = waitFor(second, 'arena:demo-wallet', (wallet) => wallet.balance === 10_000)
  second.emit('arena:demo-wallet:request', { walletId: secondWallet })
  assert.equal((await secondInitialBalance).balance, 10_000)
  const firstBalance = waitFor(first, 'arena:demo-wallet', (wallet) => wallet.balance === 9_900)
  const roomListed = waitFor(first, 'arena:public-rooms', (rooms) => rooms.some((room) => room.stake === 100))
  const created = await emitAck(first, 'arena:room:create', {
    game: 'tic-tac-toe',
    name: 'Joueur A',
    walletId: firstWallet,
    isPublic: true,
    stake: 100,
  })
  assert.equal(created.ok, true)
  assert.equal((await firstBalance).balance, 9_900)
  assert.equal((await roomListed)[0].stake, 100)

  assert.equal((await emitAck(second, 'arena:room:join', {
    game: 'tic-tac-toe',
    code: created.code,
    walletId: secondWallet,
    stake: 50,
  })).ok, false)
  const secondBalance = waitFor(second, 'arena:demo-wallet', (wallet) => wallet.balance === 9_900)
  const roomRemoved = waitFor(first, 'arena:public-rooms', (rooms) => !rooms.some((room) => room.code === created.code))
  assert.equal((await emitAck(second, 'arena:room:join', {
    game: 'tic-tac-toe',
    code: created.code,
    walletId: secondWallet,
    stake: 100,
  })).ok, true)
  assert.equal((await secondBalance).balance, 9_900)
  await roomRemoved

  const started = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started
  await emitAck(first, 'arena:ttt:move', { cell: 0 })
  await emitAck(second, 'arena:ttt:move', { cell: 3 })
  await emitAck(first, 'arena:ttt:move', { cell: 1 })
  await emitAck(second, 'arena:ttt:move', { cell: 4 })
  const winnerWallet = waitFor(first, 'arena:demo-wallet', (wallet) => wallet.balance === 10_100)
  const loserWallet = waitFor(second, 'arena:demo-wallet', (wallet) => wallet.balance === 9_900)
  const finished = waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(first, 'arena:ttt:move', { cell: 2 })).ok, true)
  const state = await finished
  assert.equal(state.winnerSlot, 0)
  assert.equal(state.payout, 200)
  assert.equal((await winnerWallet).balance, 10_100)
  assert.equal((await loserWallet).balance, 9_900)
})

test('scores two five-shot Football 19 rounds in shared room state', async (context) => {
  const { first, second, created } = await setup(context, 'football-19')
  assert.equal((await emitAck(first, 'arena:room:join', {
    game: 'tap-tape-arena',
    code: created.code,
  })).ok, false)
  const started = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running'),
    waitFor(second, 'arena:state', (state) => state.phase === 'running'),
  ])
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started

  assert.equal((await emitAck(first, 'arena:game:action', { type: 'shot', scored: true })).ok, true)
  assert.equal((await emitAck(first, 'arena:game:action', { type: 'shot', scored: 'yes' })).ok, false)
  for (let shot = 1; shot < 5; shot += 1) {
    assert.equal((await emitAck(first, 'arena:game:action', { type: 'shot', scored: false })).ok, true)
  }
  for (let shot = 0; shot < 4; shot += 1) {
    assert.equal((await emitAck(second, 'arena:game:action', { type: 'shot', scored: false })).ok, true)
  }

  const finished = waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(second, 'arena:game:action', { type: 'shot', scored: false })).ok, true)
  const result = await finished
  assert.deepEqual(result.gameState.scores, [1, 0])
  assert.deepEqual(result.gameState.attempts, [5, 5])
  assert.equal(result.gameState.winner, 0)
})

test('synchronizes and rate-limits Tape-Tape taps', async (context) => {
  const { first, second } = await setup(context, 'tap-tape-arena')
  const started = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running'),
    waitFor(second, 'arena:state', (state) => state.phase === 'running'),
  ])
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started

  assert.equal((await emitAck(first, 'arena:game:action', { type: 'tap' })).ok, true)
  assert.equal((await emitAck(first, 'arena:game:action', { type: 'tap' })).ok, false)
  await new Promise((resolve) => setTimeout(resolve, 75))
  const synced = waitFor(second, 'arena:state', (state) => state.gameState?.scores?.[0] === 2)
  assert.equal((await emitAck(first, 'arena:game:action', { type: 'tap' })).ok, true)
  assert.deepEqual((await synced).gameState.scores, [2, 0])

  const decayed = waitFor(second, 'arena:state', (state) => state.gameState?.scores?.[0] < 2)
  assert.ok((await decayed).gameState.scores[0] < 2)
})

test('runs Clique Couleur as a server-authoritative online match', async (context) => {
  const { server, first, second, created } = await setup(context, 'click-color')
  const started = Promise.all([
    waitFor(first, 'arena:state', (state) => state.phase === 'running'),
    waitFor(second, 'arena:state', (state) => state.phase === 'running'),
  ])
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await started

  const match = server.arenaRooms.get(created.code).gameState.clickColor
  match.cells[0] = 'g'
  match.expiresAt[0] = Date.now() + 5000
  const hostUpdate = waitFor(first, 'arena:state', (state) => state.gameState?.clickColor?.scores?.[0] === 1)
  const guestUpdate = waitFor(second, 'arena:state', (state) => state.gameState?.clickColor?.scores?.[0] === 1)
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'click-color:tap',
    cell: 0,
  })).ok, true)
  const [hostState, guestState] = await Promise.all([hostUpdate, guestUpdate])
  assert.deepEqual(hostState.gameState.clickColor.scores, [1, 0])
  assert.deepEqual(guestState.gameState.clickColor.scores, [1, 0])
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'click-color:tap',
    cell: 0,
  })).ok, false)
  assert.equal((await emitAck(second, 'arena:game:action', {
    type: 'click-color:tap',
    cell: 16,
  })).ok, false)
})

test('publishes a client-clock-independent countdown duration', async (context) => {
  const { first, second } = await setup(context, 'ping-pong', 3000)
  const firstCountdown = waitFor(first, 'arena:state', (state) => state.phase === 'countdown')
  const secondCountdown = waitFor(second, 'arena:state', (state) => state.phase === 'countdown')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstState, secondState] = await Promise.all([firstCountdown, secondCountdown])
  for (const state of [firstState, secondState]) {
    assert.ok(state.countdownRemainingMs > 0)
    assert.ok(state.countdownRemainingMs <= 3000)
  }
})

test('starts Forest Bridge quickly even when the multiplayer countdown is ten seconds', async (context) => {
  const { first, second } = await setup(context, 'forest-bridge', 10_000)
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  const readyAt = Date.now()
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([firstStarted, secondStarted])
  assert.ok(Date.now() - readyAt < 1500)
})

test('runs Ping-Pong from server state and rejects client-published physics', async (context) => {
  const { first, second } = await setup(context, 'ping-pong')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstState] = await Promise.all([firstStarted, secondStarted])
  assert.equal(firstState.gameState.state, 'serve')
  assert.equal((await emitAck(first, 'arena:state', { state: { ball: { x: 1 } } })).ok, false)
  assert.equal((await emitAck(second, 'arena:input', { input: { type: 'serve' } })).ok, false)

  const moved = waitFor(second, 'arena:state', (state) => state.gameState?.players?.[1]?.targetX === 120)
  assert.equal((await emitAck(second, 'arena:input', { input: { type: 'move', x: 120, y: 600 } })).ok, true)
  assert.equal((await moved).gameState.players[1].targetX, 120)
  assert.equal((await emitAck(first, 'arena:input', { input: { type: 'serve' } })).ok, false)
  const serving = waitFor(second, 'arena:state', (state) => state.gameState?.state === 'play')
  assert.equal((await serving).gameState.state, 'play')
  assert.equal((await emitAck(first, 'arena:input', { input: { type: 'serve' } })).ok, false)
  assert.equal((await emitAck(second, 'arena:room:finish')).ok, false)
  assert.equal((await emitAck(first, 'arena:room:finish')).ok, false)
})

test('runs Basketball from server physics and accepts only turn-legal shots', async (context) => {
  const { first, second } = await setup(context, 'basketball-stars')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([firstStarted, secondStarted])

  assert.equal((await emitAck(first, 'arena:state', { state: { score: [99, 0] } })).ok, false)
  assert.equal((await emitAck(second, 'arena:input', { input: { type: 'shot', back: 0, rise: 0 } })).ok, false)
  const shotState = waitFor(second, 'arena:state', (state) => state.gameState?.phase === 'fly')
  assert.equal((await emitAck(first, 'arena:input', { input: { type: 'shot', back: 70 / 900, rise: 0.1 } })).ok, true)
  const snapshot = await shotState
  assert.equal(snapshot.gameState.phase, 'fly')
  assert.deepEqual(snapshot.gameState.score, [0, 0])
  const scored = await waitFor(second, 'arena:state', (state) => state.gameState?.score?.[0] === 3)
  assert.deepEqual(scored.gameState.score, [3, 0])
  assert.equal((await emitAck(first, 'arena:room:finish')).ok, false)
})

test('ends Ball Rush when a runner reaches 20 obstacle hits and awards the opponent', async (context) => {
  const { first, second } = await setup(context, 'ball-rush')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([firstStarted, secondStarted])

  const firstSnapshot = { x: -2.4, y: 0, lane: 0, score: 42, coins: 3, hits: 0, alive: true }
  assert.equal((await emitAck(first, 'arena:state', { state: firstSnapshot })).ok, true)
  assert.equal((await emitAck(second, 'arena:state', { state: { ...firstSnapshot, score: -1 } })).ok, false)
  await new Promise((resolve) => setTimeout(resolve, 200))
  assert.equal((await emitAck(first, 'arena:state', {
    state: { ...firstSnapshot, score: 52 },
  })).ok, true)
  await new Promise((resolve) => setTimeout(resolve, 200))
  assert.equal((await emitAck(first, 'arena:state', {
    state: { ...firstSnapshot, score: 1000 },
  })).ok, false)

  for (let hits = 1; hits < 20; hits += 1) {
    await new Promise((resolve) => setTimeout(resolve, 40))
    const snapshot = { ...firstSnapshot, score: 52, hits, alive: true }
    assert.equal((await emitAck(first, 'arena:state', { state: snapshot })).ok, true)
  }
  const finished = waitFor(second, 'arena:state', (state) => state.phase === 'finished')
  await new Promise((resolve) => setTimeout(resolve, 40))
  const finalSnapshot = { ...firstSnapshot, score: 52, hits: 20, alive: false }
  assert.equal((await emitAck(first, 'arena:state', { state: finalSnapshot })).ok, true)
  const result = await finished
  assert.equal(result.winnerSlot, 1)
  assert.equal(result.gameState.status, 'finished')
  assert.equal(result.gameState.winner, 1)
  assert.equal(result.gameState.players[0].hits, 20)
  assert.equal(result.gameState.players[0].alive, false)
  assert.equal(result.gameState.players[1].alive, true)
  assert.equal((await emitAck(second, 'arena:state', {
    state: { x: 2.4, y: 1.5, lane: 2, score: 31, coins: 1, hits: 0, alive: true },
  })).ok, false)
})

test('locks independent Head Football selections and resumes disconnected matches', async (context) => {
  const { server, first, second, created } = await setup(context, 'head-football')

  assert.equal((await emitAck(first, 'arena:head-football:selection', {
    clubIndex: 30,
    playerIndex: 0,
  })).ok, false)
  assert.equal((await emitAck(first, 'arena:head-football:selection', {
    clubIndex: 2,
    playerIndex: 3,
  })).ok, true)
  assert.equal((await emitAck(second, 'arena:head-football:selection', {
    clubIndex: 7,
    playerIndex: 9,
  })).ok, true)
  assert.equal((await emitAck(first, 'arena:room:ready', { ready: true })).ok, true)
  assert.equal((await emitAck(first, 'arena:head-football:selection', {
    clubIndex: 4,
    playerIndex: 5,
  })).ok, false)

  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await emitAck(second, 'arena:room:ready', { ready: true })
  const [firstState, secondState] = await Promise.all([firstStarted, secondStarted])
  assert.deepEqual(firstState.gameState.selections, [{ clubIndex: 2, playerIndex: 3 }, { clubIndex: 7, playerIndex: 9 }])
  assert.equal(secondState.gameState.match.status, 'count')
  assert.equal((await emitAck(first, 'arena:state', { state: { score: [99, 99] } })).ok, false)
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'input',
    input: { right: true, left: true },
  })).ok, false)
  const movement = waitFor(second, 'arena:state', (state) => state.phase === 'running'
    && state.gameState.match?.status === 'play'
    && state.gameState.match.players[0].x > 330
    && state.gameState.match.players[1].x < 936, 6000)
  assert.equal((await emitAck(first, 'arena:game:action', {
    type: 'input',
    input: { left: false, right: true, jump: false, kick: false, power: false },
  })).ok, true)
  assert.equal((await emitAck(second, 'arena:game:action', {
    type: 'input',
    input: { left: true, right: false, jump: false, kick: false, power: false },
  })).ok, true)
  const activeState = await movement

  const paused = waitFor(second, 'arena:state', (state) => state.phase === 'paused')
  first.disconnect()
  await paused
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert.equal(server.arenaRooms.has(created.code), true)

  const reconnect = createSocket(`http://127.0.0.1:${server.httpServer.address().port}`, {
    transports: ['websocket'],
    reconnection: false,
  })
  await once(reconnect, 'connect')
  const resumed = waitFor(second, 'arena:state', (state) => state.phase === 'running' && state.players[0].connected)
  const result = await emitAck(reconnect, 'arena:room:reconnect', {
    code: created.code,
    token: created.token,
  })
  assert.equal(result.ok, true)
  const resumedState = await resumed
  assert.deepEqual(resumedState.gameState.selections, firstState.gameState.selections)
  assert.equal(resumedState.gameState.match.status, 'play')
  assert.deepEqual(resumedState.gameState.match.scores, activeState.gameState.match.scores)
  reconnect.disconnect()
})

test('runs Canon Duel inputs from both assigned player slots on shared server state', async (context) => {
  const { first, second } = await setup(context, 'cannon-duel')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstState, secondState] = await Promise.all([firstStarted, secondStarted])
  assert.equal(firstState.gameState.status, 'playing')
  assert.deepEqual(firstState.gameState.players.map((player) => player.hp), [20, 20])
  assert.deepEqual(secondState.gameState.players.map((player) => player.hp), [20, 20])
  assert.equal((await emitAck(first, 'arena:input', {
    input: { type: 'fire', slot: 1 },
  })).ok, false)

  const hostShot = waitFor(first, 'arena:state', (state) => state.gameState.bullets.length === 1)
  const hostShotForGuest = waitFor(second, 'arena:state', (state) => state.gameState.bullets.length === 1)
  assert.equal((await emitAck(first, 'arena:input', { input: { type: 'fire' } })).ok, true)
  const [hostState, hostStateForGuest] = await Promise.all([hostShot, hostShotForGuest])
  assert.deepEqual(hostState.gameState.bullets.map((bullet) => bullet.owner), [0])
  assert.deepEqual(hostStateForGuest.gameState.bullets.map((bullet) => bullet.owner), [0])
  assert.ok(hostState.gameState.bullets[0].y < 0.5)

  const guestShot = waitFor(first, 'arena:state', (state) => state.gameState.bullets.some((bullet) => bullet.owner === 1))
  const guestShotForGuest = waitFor(second, 'arena:state', (state) => state.gameState.bullets.some((bullet) => bullet.owner === 1))
  assert.equal((await emitAck(second, 'arena:input', { input: { type: 'fire' } })).ok, true)
  const [guestState, guestStateForGuest] = await Promise.all([guestShot, guestShotForGuest])
  assert.ok(guestState.gameState.bullets.some((bullet) => bullet.owner === 1 && bullet.y > 0.5))
  assert.ok(guestStateForGuest.gameState.bullets.some((bullet) => bullet.owner === 1 && bullet.y > 0.5))

  assert.equal((await emitAck(first, 'arena:state', {
    state: { status: 'finished', winner: 0 },
  })).ok, false)
})

test('runs the supplied 3D chess game with server-validated turns and synchronized captures', async (context) => {
  const { first, second } = await setup(context, 'chess-3d')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  const [firstState, secondState] = await Promise.all([firstStarted, secondStarted])
  assert.equal(firstState.gameState.status, 'playing')
  assert.equal(firstState.gameState.turn, 'w')
  assert.deepEqual(secondState.gameState.board, firstState.gameState.board)

  assert.equal((await emitAck(first, 'arena:input', { input: { from: 52, to: 36 } })).ok, true)
  assert.equal((await emitAck(first, 'arena:input', { input: { from: 11, to: 27 } })).ok, false)
  assert.equal((await emitAck(second, 'arena:input', { input: { from: 11, to: 27 } })).ok, true)
  const capture = waitFor(second, 'arena:state', (state) => state.gameState.scores[0] === 1)
  assert.equal((await emitAck(first, 'arena:input', { input: { from: 36, to: 27 } })).ok, true)
  const state = await capture
  assert.equal(state.gameState.board[27], 'wP')
  assert.deepEqual(state.gameState.scores, [1, 0])
  assert.equal(state.gameState.moves.length, 3)
})

test('resets the 3D chess board after a checkmate rematch', async (context) => {
  const { first, second } = await setup(context, 'chess-3d')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([firstStarted, secondStarted])

  assert.equal((await emitAck(first, 'arena:input', { input: { from: 53, to: 45 } })).ok, true)
  assert.equal((await emitAck(second, 'arena:input', { input: { from: 12, to: 28 } })).ok, true)
  assert.equal((await emitAck(first, 'arena:input', { input: { from: 54, to: 38 } })).ok, true)
  const finished = waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(second, 'arena:input', { input: { from: 3, to: 39 } })).ok, true)
  assert.equal((await finished).winnerSlot, 1)

  const secondRound = waitFor(first, 'arena:state', (next) => next.phase === 'running' && next.round === 2)
  await Promise.all([
    emitAck(first, 'arena:room:rematch'),
    emitAck(second, 'arena:room:rematch'),
  ])
  const restarted = await secondRound
  assert.equal(restarted.gameState.turn, 'w')
  assert.deepEqual(restarted.gameState.scores, [0, 0])
  assert.equal(restarted.gameState.moves.length, 0)
})

test('runs Embuscade as a shared timed score duel and rejects impossible reports', async (context) => {
  const { first, second } = await setup(context, 'embuscade')
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([firstStarted, secondStarted])

  assert.equal((await emitAck(first, 'arena:state', {
    state: { score: 400, kills: 1, finished: false },
  })).ok, false)
  assert.equal((await emitAck(first, 'arena:state', {
    state: { score: 300, kills: 1, finished: true },
  })).ok, true)
  const finished = waitFor(first, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(second, 'arena:state', {
    state: { score: 100, kills: 1, finished: true },
  })).ok, true)
  const finalState = await finished
  assert.deepEqual(finalState.gameState.scores, [300, 100])
  assert.equal(finalState.winnerSlot, 0)

  const secondRound = waitFor(second, 'arena:state', (state) => state.phase === 'running' && state.round === 2)
  await Promise.all([
    emitAck(first, 'arena:room:rematch'),
    emitAck(second, 'arena:room:rematch'),
  ])
  const restarted = await secondRound
  assert.deepEqual(restarted.gameState.scores, [0, 0])
  assert.equal(restarted.gameState.remainingMs, 75_000)
})

test('relays Counter Siege and DashBot packets between both room players', async (context) => {
  for (const game of ['counter-siege', 'dashbot']) {
    const { first, second } = await setup(context, game, 15)
    const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
    const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
    await Promise.all([
      emitAck(first, 'arena:room:ready', { ready: true }),
      emitAck(second, 'arena:room:ready', { ready: true }),
    ])
    await Promise.all([firstStarted, secondStarted])

    const hostPacket = waitFor(first, 'arena:remote-input', ({ slot }) => slot === 1)
    assert.equal((await emitAck(second, 'arena:input', {
      input: { type: 'action', packet: { action: 'move', x: 1 } },
    })).ok, true)
    assert.deepEqual((await hostPacket).input, { type: 'action', packet: { action: 'move', x: 1 } })

    const guestPacket = waitFor(second, 'arena:remote-input', ({ slot }) => slot === 0)
    assert.equal((await emitAck(first, 'arena:input', {
      input: { type: 'sync', packet: { player: { x: 3, y: 4 } } },
    })).ok, true)
    assert.deepEqual((await guestPacket).input, { type: 'sync', packet: { player: { x: 3, y: 4 } } })
  }
})

test('keeps Counter Siege and DashBot rooms private and stake-free', async (context) => {
  for (const game of ['counter-siege', 'dashbot']) {
    const server = createMosswingServer({ port: 0 })
    const address = await server.start()
    const socket = createSocket(`http://127.0.0.1:${address.port}`, {
      transports: ['websocket'],
      reconnection: false,
    })
    context.after(async () => {
      socket.disconnect()
      await server.stop()
    })
    await once(socket, 'connect')

    assert.equal((await emitAck(socket, 'arena:room:create', {
      game,
      name: 'Hôte',
      isPublic: true,
    })).ok, false)
    assert.equal((await emitAck(socket, 'arena:room:create', {
      game,
      name: 'Hôte',
      stake: 1,
    })).ok, false)
  }
})

test('shares DashBot host snapshots, finishes with the reported winner, and starts a clean rematch', async (context) => {
  const { first, second } = await setup(context, 'dashbot', 15)
  const firstStarted = waitFor(first, 'arena:state', (state) => state.phase === 'running')
  const secondStarted = waitFor(second, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(first, 'arena:room:ready', { ready: true }),
    emitAck(second, 'arena:room:ready', { ready: true }),
  ])
  await Promise.all([firstStarted, secondStarted])

  const snapshot = {
    type: 'state',
    sequence: 1,
    gameOver: false,
    winner: null,
    players: [{ id: 1, x: 1, y: 1 }, { id: 2, x: 2, y: 2 }],
  }
  const sharedSnapshot = waitFor(second, 'arena:state', (state) => state.gameState?.sequence === 1)
  assert.equal((await emitAck(first, 'arena:state', { state: snapshot })).ok, true)
  assert.deepEqual((await sharedSnapshot).gameState, snapshot)

  const finished = waitFor(second, 'arena:state', (state) => state.phase === 'finished')
  assert.equal((await emitAck(first, 'arena:state', {
    state: { ...snapshot, sequence: 2, gameOver: true, winner: 2 },
  })).ok, true)
  const finishedRoom = await finished
  assert.equal(finishedRoom.winnerSlot, 1, JSON.stringify(finishedRoom))
  assert.equal((await emitAck(first, 'arena:room:rematch')).ok, true)
  const nextRound = waitFor(first, 'arena:state', (state) => state.phase === 'running' && state.round === 2)
  assert.equal((await emitAck(second, 'arena:room:rematch')).ok, true)
  const restarted = await nextRound
  assert.equal(restarted.gameState, null)
})

test('plays Dino Duel and Kiko Quest over online rooms and records server-side race results', async (context) => {
  const kiko = await setup(context, 'kiko-quest', 20)
  const kikoRunning = waitFor(kiko.first, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(kiko.first, 'arena:room:ready', { ready: true }),
    emitAck(kiko.second, 'arena:room:ready', { ready: true }),
  ])
  await kikoRunning
  const kikoFinished = waitFor(kiko.first, 'arena:state', (state) => state.phase === 'finished')
  const kikoFinish = await emitAck(kiko.second, 'arena:input', {
    input: {
      progress: 100,
      score: 10_000,
      finished: true,
      position: { x: 420, y: 12, z: 1, done: true },
    },
  })
  const kikoResult = await kikoFinished
  assert.equal(kikoFinish.ok, true)
  assert.equal(kikoResult.winnerSlot, 1)

  const dino = await setup(context, 'dino-duel', 20)
  const dinoRunning = waitFor(dino.first, 'arena:state', (state) => state.phase === 'running')
  await Promise.all([
    emitAck(dino.first, 'arena:room:ready', { ready: true }),
    emitAck(dino.second, 'arena:room:ready', { ready: true }),
  ])
  await dinoRunning
  const firstFinish = await emitAck(dino.first, 'arena:input', {
    input: {
      progress: 10,
      score: 100,
      finished: true,
      position: { x: 1, y: 0, z: 0, alive: false, done: true },
    },
  })
  assert.equal(firstFinish.ok, true, JSON.stringify(firstFinish))
  const dinoFinished = waitFor(dino.first, 'arena:state', (state) => state.phase === 'finished')
  const secondFinish = await emitAck(dino.second, 'arena:input', {
    input: {
      progress: 15,
      score: 150,
      finished: true,
      position: { x: 2, y: 0, z: 0, alive: false, done: true },
    },
  })
  const dinoResult = await dinoFinished
  assert.equal(secondFinish.ok, true, JSON.stringify(secondFinish))
  assert.equal(dinoResult.winnerSlot, 1)
})

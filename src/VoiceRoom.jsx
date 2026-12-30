import { useEffect, useRef, useState } from 'react'
import { getSupabaseClient } from './lib/supabase.js'
import { Headphones, LogOut, Mic, MicOff, Users, Video, VideoOff } from 'lucide-react'

function initialsFor(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'U'
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function VoiceRoom({ roomId, room, user, onLeave }) {
  const [status, setStatus] = useState('Requesting microphone access…')
  const [error, setError] = useState('')
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [participants, setParticipants] = useState([])
  const [remoteStreams, setRemoteStreams] = useState([])
  const [elapsed, setElapsed] = useState(0)
  const localStreamRef = useRef(null)
  const localVideoRef = useRef(null)
  const startedAtRef = useRef(null)

  useEffect(() => {
    let disposed = false
    let channel
    let localStream
    const peerConnections = new Map()
    const queuedCandidates = new Map()
    const sentOffers = new Set()
    const supabase = getSupabaseClient()

    const reportError = message => {
      if (!disposed) setError(message)
    }

    const sendSignal = async payload => {
      if (!channel || disposed) return
      const result = await channel.send({
        type: 'broadcast',
        event: 'signal',
        payload: { ...payload, from: user.profileId },
      })
      if (result !== 'ok') throw new Error('Could not send voice-room signaling data.')
    }

    const closePeer = peerId => {
      const connection = peerConnections.get(peerId)
      if (connection) {
        connection.onicecandidate = null
        connection.ontrack = null
        connection.onconnectionstatechange = null
        connection.close()
        peerConnections.delete(peerId)
      }
      queuedCandidates.delete(peerId)
      sentOffers.delete(peerId)
      if (!disposed) {
        setRemoteStreams(current => current.filter(item => item.peerId !== peerId))
      }
    }

    const createPeerConnection = peerId => {
      const existing = peerConnections.get(peerId)
      if (existing) return existing

      const connection = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      })
      localStream.getTracks().forEach(track => connection.addTrack(track, localStream))
      connection.onicecandidate = event => {
        if (!event.candidate) return
        void sendSignal({
          type: 'candidate',
          to: peerId,
          candidate: event.candidate.toJSON(),
        }).catch(() => reportError('Voice connection signaling failed. Please leave and rejoin the room.'))
      }
      connection.ontrack = event => {
        const stream = event.streams[0] || new MediaStream([event.track])
        if (!disposed) {
          setRemoteStreams(current => [
            ...current.filter(item => item.peerId !== peerId),
            { peerId, stream },
          ])
        }
      }
      connection.onconnectionstatechange = () => {
        if (connection.connectionState === 'failed') {
          reportError('Could not connect to a participant. This network may require a TURN relay.')
        }
      }
      peerConnections.set(peerId, connection)
      return connection
    }

    const flushCandidates = async (peerId, connection) => {
      const candidates = queuedCandidates.get(peerId) || []
      queuedCandidates.delete(peerId)
      for (const candidate of candidates) {
        await connection.addIceCandidate(new RTCIceCandidate(candidate))
      }
    }

    const receiveSignal = async payload => {
      if (!payload || payload.from === user.profileId) return
      if (payload.type === 'leave') {
        closePeer(payload.from)
        return
      }
      if (payload.to !== user.profileId) return

      const connection = createPeerConnection(payload.from)
      if (payload.type === 'offer') {
        if (connection.signalingState !== 'stable') {
          throw new Error('Voice connection offer arrived in an unexpected state.')
        }
        await connection.setRemoteDescription(payload.description)
        await flushCandidates(payload.from, connection)
        const answer = await connection.createAnswer()
        await connection.setLocalDescription(answer)
        await sendSignal({ type: 'answer', to: payload.from, description: connection.localDescription })
      } else if (payload.type === 'answer') {
        if (connection.signalingState !== 'have-local-offer') return
        await connection.setRemoteDescription(payload.description)
        await flushCandidates(payload.from, connection)
      } else if (payload.type === 'candidate') {
        if (connection.remoteDescription) {
          await connection.addIceCandidate(new RTCIceCandidate(payload.candidate))
        } else {
          queuedCandidates.set(payload.from, [
            ...(queuedCandidates.get(payload.from) || []),
            payload.candidate,
          ])
        }
      }
    }

    const syncParticipants = presenceState => {
      const peers = Object.values(presenceState)
        .flat()
        .filter(presence => presence.user_id && presence.user_id !== user.profileId)
      const uniquePeers = [...new Map(peers.map(peer => [peer.user_id, peer])).values()]
      if (!disposed) setParticipants(uniquePeers)

      for (const peer of uniquePeers) {
        if (user.profileId.localeCompare(peer.user_id) < 0 && !sentOffers.has(peer.user_id)) {
          sentOffers.add(peer.user_id)
          void (async () => {
            try {
              const connection = createPeerConnection(peer.user_id)
              const offer = await connection.createOffer()
              await connection.setLocalDescription(offer)
              await sendSignal({
                type: 'offer',
                to: peer.user_id,
                description: connection.localDescription,
              })
            } catch {
              sentOffers.delete(peer.user_id)
              reportError('Could not start the voice connection. Please try rejoining.')
            }
          })()
        }
      }
    }

    const join = async () => {
      if (!user?.profileId) throw new Error('Sign in with a UniCore account to join voice rooms.')
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access requires HTTPS or localhost in a supported browser.')
      }

      localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      })
      if (disposed) {
        localStream.getTracks().forEach(track => track.stop())
        return
      }
      localStreamRef.current = localStream
      if (localVideoRef.current) localVideoRef.current.srcObject = localStream

      channel = supabase.channel(`voice:${roomId}`, {
        config: {
          private: true,
          presence: { key: user.profileId },
          broadcast: { ack: true },
        },
      })
      channel
        .on('presence', { event: 'sync' }, () => syncParticipants(channel.presenceState()))
        .on('presence', { event: 'leave' }, ({ leftPresences }) => {
          for (const presence of leftPresences || []) closePeer(presence.user_id)
          syncParticipants(channel.presenceState())
        })
        .on('broadcast', { event: 'signal' }, ({ payload }) => {
          void receiveSignal(payload).catch(() => reportError('Voice signaling failed. Please leave and rejoin the room.'))
        })
        .subscribe(async subscriptionStatus => {
          if (subscriptionStatus === 'SUBSCRIBED') {
            try {
              const trackStatus = await channel.track({
                user_id: user.profileId,
                name: user.name,
                initials: user.initials || initialsFor(user.name),
              })
              if (trackStatus !== 'ok') throw new Error('Could not join the voice room.')
              if (!disposed) {
                startedAtRef.current = Date.now()
                setStatus('Connected · microphone is live')
              }
            } catch {
              reportError('Could not join the voice room. Check the Supabase Realtime policies and try again.')
            }
          } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(subscriptionStatus)) {
            reportError(`Voice room connection ${subscriptionStatus.toLowerCase().replace('_', ' ')}.`)
          }
        })
    }

    void join().catch(error => {
      if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
        reportError('Microphone access was denied. Allow microphone access and try again.')
      } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
        reportError('No microphone was found. Connect a microphone and try again.')
      } else {
        reportError(error instanceof Error ? error.message : 'Could not join the voice room.')
      }
    })

    return () => {
      disposed = true
      if (channel) {
        void supabase.removeChannel(channel).then(result => {
          if (result !== 'ok') console.error('Could not cleanly disconnect from the voice room:', result)
        }, error => console.error('Could not disconnect from the voice room:', error))
      }
      peerConnections.forEach(connection => connection.close())
      localStreamRef.current?.getTracks().forEach(track => track.stop())
      localStreamRef.current = null
    }
  }, [roomId, user])

  useEffect(() => {
    if (!startedAtRef.current) return undefined
    const interval = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [status])

  const toggleMicrophone = () => {
    const nextMuted = !muted
    localStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = !nextMuted })
    setMuted(nextMuted)
  }

  const toggleCamera = () => {
    const nextCameraOff = !cameraOff
    localStreamRef.current?.getVideoTracks().forEach(track => { track.enabled = !nextCameraOff })
    setCameraOff(nextCameraOff)
  }

  return <div className="call-modal-content voice-room-content">
    <div className="call-topline">
      <span className="call-live-indicator"><i /> {status}</span>
      <span className="call-encrypted"><Headphones size={13} /> Peer-to-peer voice</span>
    </div>
    <h2>{room}</h2>
    <p>Allow camera and microphone access to join this live room.</p>
    {error && <p className="auth-error auth-form-error" role="alert">{error}</p>}
    <div className="voice-participants call-grid">
      <div className={`call-person ${cameraOff ? 'camera-off' : ''}`}>
        {cameraOff
          ? <span className="avatar avatar-lilac avatar-lg">{user.initials || initialsFor(user.name)}</span>
          : <video className="camera-preview" ref={localVideoRef} autoPlay playsInline muted />}
        <span>{user.name || 'You'} (you){muted && <small> · Muted</small>}</span>
      </div>
      {participants.map(participant => {
        const remote = remoteStreams.find(item => item.peerId === participant.user_id)
        return <div className="call-person" key={participant.user_id}>
          {remote?.stream
            ? <video
                className="camera-preview"
                autoPlay
                playsInline
                ref={element => {
                  if (element && element.srcObject !== remote.stream) element.srcObject = remote.stream
                }}
              />
            : <span className="avatar avatar-peach avatar-lg">{participant.initials || initialsFor(participant.name)}</span>}
          <span>{participant.name || 'UniCore member'}</span>
        </div>
      })}
      {participants.length === 0 && <p className="voice-empty-state"><Users size={15} /> You’re the first one here. Others can join from Community.</p>}
    </div>
    <div className="call-controls">
      <span className="call-duration"><i /> {formatDuration(elapsed)}</span>
      <button className={`call-control ${muted ? 'control-off' : ''}`} onClick={toggleMicrophone} disabled={!localStreamRef.current} title={muted ? 'Unmute microphone' : 'Mute microphone'}>
        {muted ? <MicOff size={18} /> : <Mic size={18} />}
        <small>{muted ? 'Unmute' : 'Mute'}</small>
      </button>
      <button className={`call-control ${cameraOff ? 'control-off' : ''}`} onClick={toggleCamera} disabled={!localStreamRef.current} title={cameraOff ? 'Turn on camera' : 'Turn off camera'}>
        {cameraOff ? <VideoOff size={18} /> : <Video size={18} />}
        <small>Camera</small>
      </button>
      <button className="leave-call" onClick={onLeave}><LogOut size={17} /><small>Leave</small></button>
      <span className="call-participants"><Users size={15} /> {participants.length + 1}</span>
    </div>
  </div>
}

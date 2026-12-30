import { useEffect, useMemo, useRef, useState } from 'react'
import Hls from 'hls.js'
import AuthPage from './AuthPage.jsx'
import VoiceRoom from './VoiceRoom.jsx'
import { getSupabaseClient, isSupabaseConfigured, loadProfile, profileToAccount } from './lib/supabase.js'
import {
  Activity, ArrowDownToLine, ArrowLeft, ArrowRight, Bell, Bookmark, CalendarDays,
  Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3,
  Copy, Download, FileText, Flame, GraduationCap, Headphones, Heart, Home, Info,
  LogOut, Menu, MessageCircle, Mic, MicOff, MoreHorizontal, Paperclip, Pin,
  Pause, Play, Plus, Radio, Search, Send, Settings, Share2, ShieldCheck, Smile, Sparkles,
  ThumbsUp, Users, Video, Volume2, Wallet, Waves, X,
} from 'lucide-react'

const initialQuestions = [
  { id: 1, name: 'Amina Bello', text: 'Can you explain the difference between a stack and a queue one more time?', votes: 18, answered: false },
  { id: 2, name: 'Tunde Okafor', text: 'Will Big O notation be part of the continuous assessment?', votes: 12, answered: false },
  { id: 3, name: 'Chisom Eze', text: 'Could you share the slides after class, please?', votes: 7, answered: true },
]

const initialPosts = [
  { id: 1, author: 'Dr. Kemi Adebayo', role: 'Lecturer · CSC 301', initials: 'KA', tone: 'violet', time: '12 min ago', priority: 'Urgent', title: 'CSC 301 venue change — please take note', body: 'Today’s afternoon tutorial has moved from LT 2 to the New ICT Centre, Room 14. Same time, 2:00 PM. Please help spread the word.', pinned: true, likes: 24, comments: 8 },
  { id: 2, author: 'Favour Oladipo', role: 'Course Rep · 300 Level', initials: 'FO', tone: 'amber', time: '1 hour ago', priority: 'Assignment', title: 'Database Systems assignment due Friday', body: 'A quick reminder that the ER diagram assignment is due this Friday by 11:59 PM. Submit a PDF through the course portal.', pinned: false, likes: 17, comments: 5 },
  { id: 3, author: 'Dr. Kemi Adebayo', role: 'Lecturer · CSC 301', initials: 'KA', tone: 'violet', time: 'Yesterday', priority: 'General', title: 'Welcome to the new semester!', body: 'Welcome back, everyone. I have uploaded the course outline and recommended reading list to the replay library. Looking forward to a great semester together.', pinned: false, likes: 31, comments: 12 },
]

const navItems = [
  { id: 'overview', label: 'Overview', icon: Home, section: 'LEARN' },
  { id: 'live', label: 'Live classroom', icon: Radio, badge: 'LIVE' },
  { id: 'replays', label: 'Replay library', icon: Play },
  { id: 'updates', label: 'Notice board', icon: Bell, count: '2', section: 'CAMPUS' },
  { id: 'community', label: 'Community', icon: MessageCircle, count: '3' },
  { id: 'wallet', label: 'Plans & rewards', icon: Wallet, section: 'YOUR ACCOUNT' },
  { id: 'profile', label: 'Profile & settings', icon: Settings },
  { id: 'admin', label: 'User management', icon: ShieldCheck, section: 'ADMIN', adminOnly: true },
]

const roles = ['Student', 'Course Rep', 'Lecturer']
const dashboardRoles = [...roles, 'Admin']
const roleDetails = {
  Student: { name: 'Tunde Okafor', title: 'Computer Science · 300 Level', id: '2021/125874', initials: 'TO', role: 'Student' },
  'Course Rep': { name: 'Favour Oladipo', title: 'Computer Science · 300 Level', id: '2021/125891', initials: 'FO', role: 'Course Rep' },
  Lecturer: { name: 'Dr. Kemi Adebayo', title: 'Senior Lecturer · Computer Science', id: 'STAFF/CSC/042', initials: 'KA', role: 'Lecturer' },
  Admin: { name: 'UniCore Admin', title: 'UniCore administrator', id: 'ADMIN', initials: 'CA', role: 'Admin' },
}

function getSavedActivePage(role = 'Student') {
  try {
    const savedPage = sessionStorage.getItem('unicore-active-page')
    const savedItem = navItems.find(item => item.id === savedPage)
    return savedItem && (!savedItem.adminOnly || role === 'Admin') ? savedPage : 'overview'
  } catch {
    return 'overview'
  }
}

function getSavedRole() {
  try {
    const savedRole = sessionStorage.getItem('unicore-demo-role')
    return roles.includes(savedRole) ? savedRole : 'Student'
  } catch {
    return 'Student'
  }
}

function hasSavedDemoSession() {
  return false
}

function Avatar({ initials, tone = 'lilac', size = 'md', online = false }) {
  return <span className={`avatar avatar-${tone} avatar-${size}`}>{initials}{online && <i className="online-dot" />}</span>
}

function Button({ children, variant = 'secondary', className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
      {title && <div className="modal-heading"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>}
      {children}
    </section>
  </div>
}

function Sidebar({ active, setActive, role, mobileOpen, setMobileOpen, onSignOut }) {
  return <>
    {mobileOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <button className="brand" onClick={() => { setActive('overview'); setMobileOpen(false) }}>
        <span className="brand-mark"><Activity size={20} strokeWidth={2.7} /></span>
        <span>UniCore<small>LAUTECH CAMPUS</small></span>
      </button>
      <div className="campus-select"><span className="campus-emblem"><GraduationCap size={17} /></span><span><b>LAUTECH</b><small>Ogbomoso campus</small></span><ChevronDown size={15} /></div>
      <nav className="side-nav" aria-label="Main navigation">
        {navItems.filter(item => !item.adminOnly || role === 'Admin').map(item => <div key={item.id}>
          {item.section && <p className="nav-section">{item.section}</p>}
          <button className={`nav-link ${active === item.id ? 'nav-active' : ''}`} onClick={() => { setActive(item.id); setMobileOpen(false) }}>
            <item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
            {item.badge && <span className="nav-live-dot" />}
            {item.count && <span className="nav-count">{item.count}</span>}
          </button>
        </div>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><span className="help-icon"><CircleHelp size={17} /></span><b>Need a hand?</b><p>We’re here to help you get the most out of campus.</p><button onClick={() => setActive('community')}>Visit help centre <ArrowRight size={13} /></button></div>
        <button className="sidebar-signout" onClick={onSignOut}><LogOut size={16} /> Sign out</button>
        <span className="sidebar-version">UniCore v1.0 · Made for campus life</span>
      </div>
    </aside>
  </>
}

function Topbar({ role, setRole, user, demoMode, setMobileOpen, setActive, onSignOut }) {
  const [roleMenu, setRoleMenu] = useState(false)
  const [profileMenu, setProfileMenu] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  return <header className="topbar">
    <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={21} /></button>
    <div className="breadcrumb"><span>LAUTECH</span><ChevronRight size={14} /><b>{role === 'Admin' ? 'Admin portal' : role === 'Lecturer' ? 'Staff portal' : 'Student portal'}</b></div>
    <div className="topbar-right">
      {demoMode && <div className="role-picker-wrap">
        <button className="role-picker" onClick={() => setRoleMenu(!roleMenu)}><span className="role-indicator" />Preview as <b>{role}</b><ChevronDown size={14} /></button>
        {roleMenu && <div className="dropdown-menu role-dropdown">{roles.map(option => <button key={option} onClick={() => { setRole(option); setRoleMenu(false) }}><span>{option}</span>{role === option && <Check size={15} />}</button>)}</div>}
      </div>}
      <div className="notice-wrap">
        <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNoticeOpen(!noticeOpen)}><Bell size={18} /><i /></button>
        {noticeOpen && <div className="dropdown-menu notification-pop"><b>You’re all caught up</b><p>We’ll let you know when something new happens.</p></div>}
      </div>
      <div className="profile-wrap">
        <button className="top-profile" onClick={() => setProfileMenu(!profileMenu)}><Avatar initials={user.initials} tone={role === 'Lecturer' ? 'violet' : role === 'Course Rep' ? 'amber' : 'lilac'} size="sm" /><span><b>{user.name}</b><small>{role}</small></span><ChevronDown size={14} /></button>
        {profileMenu && <div className="dropdown-menu profile-dropdown"><button onClick={() => { setActive('profile'); setProfileMenu(false) }}><Settings size={15} /> Profile & settings</button><button onClick={() => { onSignOut(); setProfileMenu(false) }}><LogOut size={15} /> Sign out</button></div>}
      </div>
    </div>
  </header>
}

function Welcome({ user, setActive }) {
  const currentHour = new Date().getHours()
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = user.name.startsWith('Dr. ') ? user.name.split(' ')[1] : user.name.split(' ')[0]
  return <div className="welcome-row">
    <div><p className="eyebrow">{new Intl.DateTimeFormat('en-NG', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p><h1>{greeting}, {firstName} <span className="wave-emoji">✦</span></h1><p className="welcome-sub">Ready to make today count? Here’s what’s happening on campus.</p></div>
    <Button variant="primary" onClick={() => setActive('live')}><Radio size={16} /> Join live class</Button>
  </div>
}

function AttendanceAnalytics() {
  const weeks = [
    { day: 'Wk 1', attendance: 72 },
    { day: 'Wk 2', attendance: 81 },
    { day: 'Wk 3', attendance: 68 },
    { day: 'Wk 4', attendance: 92 },
    { day: 'Wk 5', attendance: 84 },
    { day: 'Wk 6', attendance: 96 },
  ]
  return <section className="panel attendance-panel"><div className="panel-heading"><div><h2>Attendance analytics</h2><p>Class attendance across your courses · This semester</p></div><span className="attendance-rate">82% <small>AVG. ATTENDANCE</small></span></div><div className="attendance-chart">{weeks.map(week => <div className="attendance-bar-group" key={week.day}><span>{week.attendance}%</span><i style={{ height: `${week.attendance}%` }} /><small>{week.day}</small></div>)}</div><div className="attendance-chart-footer"><span><i /> Student attendance</span><b>↑ 6% <small>vs. last month</small></b></div></section>
}

function Overview({ user, setActive, role }) {
  return <div className="page-content">
    <Welcome user={user} setActive={setActive} />
    {user.accountStatus === 'pending' && <div className="lecturer-hint"><ShieldCheck size={17} /> Your {user.requestedRole} access request is pending admin approval. You have Student access until it is approved.</div>}
    <div className="stats-grid">
      <div className="stat-card"><span className="stat-icon stat-indigo"><CalendarDays size={18} /></span><span className="stat-label">Classes this week</span><b className="stat-number">8 <small>classes</small></b><span className="stat-note"><span className="note-green">+2</span> from last week</span><span className="stat-spark spark-indigo">⌁⌁⌁</span></div>
      <div className="stat-card"><span className="stat-icon stat-green"><Clock3 size={18} /></span><span className="stat-label">Learning hours</span><b className="stat-number">12.5 <small>hrs</small></b><span className="stat-note">You’re on a <b>4-day streak</b> 🔥</span><span className="stat-spark spark-green">⌁⌁⌁</span></div>
      <div className="stat-card"><span className="stat-icon stat-orange"><Bookmark size={18} /></span><span className="stat-label">Saved for later</span><b className="stat-number">6 <small>lectures</small></b><button className="stat-link" onClick={() => setActive('replays')}>Continue watching <ArrowRight size={13} /></button><span className="stat-spark spark-orange">⌁⌁⌁</span></div>
      <div className="stat-card"><span className="stat-icon stat-pink"><Users size={18} /></span><span className="stat-label">Your study circles</span><b className="stat-number">3 <small>active</small></b><button className="stat-link" onClick={() => setActive('community')}>Join the conversation <ArrowRight size={13} /></button><span className="stat-spark spark-pink">⌁⌁⌁</span></div>
    </div>
    {role === 'Lecturer' && <div className="lecturer-hint"><ShieldCheck size={17} /> You’re viewing the lecturer dashboard. Use the role previewer to experience other campus roles.</div>}
    {role === 'Lecturer' && <AttendanceAnalytics />}
    <div className="dashboard-grid">
      <section className="panel upcoming-panel">
        <div className="panel-heading"><div><h2>Coming up</h2><p>Your next classes at a glance</p></div><button className="text-button" onClick={() => setActive('live')}>Full timetable <ArrowRight size={14} /></button></div>
        <div className="class-list">
          <div className="class-row class-live"><span className="class-time"><b>11:00</b><small>AM</small></span><span className="class-rail"><i /></span><span className="course-block"><b>CSC 301</b><small>Data Structures & Algorithms</small><span><span className="live-tag"><i /> Live now</span><small> · LT 3, ODL Centre</small></span></span><Button variant="primary" className="class-action" onClick={() => setActive('live')}><Play size={14} fill="currentColor" /> Join</Button></div>
          <div className="class-row"><span className="class-time"><b>1:00</b><small>PM</small></span><span className="class-rail"><i /></span><span className="course-block"><b>GNS 202</b><small>Peace & Conflict Resolution</small><span><Clock3 size={12} /> Starts in 2 hours <small> · LH 5</small></span></span><button className="icon-button class-bell" title="Remind me"><Bell size={16} /></button></div>
          <div className="class-row"><span className="class-time"><b>3:00</b><small>PM</small></span><span className="class-rail"><i /></span><span className="course-block"><b>CSC 305</b><small>Operating Systems I</small><span><Clock3 size={12} /> Starts in 4 hours <small> · LT 1</small></span></span><button className="icon-button class-bell" title="Remind me"><Bell size={16} /></button></div>
        </div>
      </section>
      <section className="panel notice-preview">
        <div className="panel-heading"><div><h2>Campus notices</h2><p>Don’t miss a thing</p></div><button className="text-button" onClick={() => setActive('updates')}>View all <ArrowRight size={14} /></button></div>
        <div className="mini-notice"><span className="notice-priority priority-urgent">URGENT</span><p><b>CSC 301 venue change</b><small>New ICT Centre, Room 14 · Today, 2 PM</small></p><ChevronRight size={16} /></div>
        <div className="mini-notice"><span className="notice-priority priority-assignment">DUE SOON</span><p><b>Database assignment due</b><small>Submit before Friday, 11:59 PM</small></p><ChevronRight size={16} /></div>
        <div className="announcement-tip"><Sparkles size={15} /><span>Stay in the loop with updates from your course reps and lecturers.</span></div>
      </section>
    </div>
    <section className="panel featured-live">
      <div className="featured-copy"><span className="live-tag"><i /> LIVE CLASSROOM</span><h2>Join your classmates in the lecture hall</h2><p>CSC 301 · Dr. Kemi Adebayo is explaining tree traversal right now.</p><Button variant="white" onClick={() => setActive('live')}>Enter classroom <ArrowRight size={15} /></Button></div>
      <div className="featured-art"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><span className="art-play"><Play size={23} fill="currentColor" /></span><span className="art-person">KA</span><span className="art-wave">▂ ▄ ▆ ▃ ▇ ▄ ▂ ▅ ▃ ▆</span></div>
    </section>
  </div>
}

function AudioVisualizer() {
  return <div className="audio-visualizer"><div className="audio-orbit"><Headphones size={38} /></div><div className="waveform" aria-label="Audio waveform">{Array.from({ length: 43 }, (_, index) => <i key={index} style={{ '--bar': `${12 + ((index * 17 + 23) % 70)}%`, '--delay': `${(index % 9) * -0.13}s` }} />)}</div><span className="audio-label">Audio-only mode <i /> Connected</span></div>
}

function LiveClassroom({ role, setModal, setActive }) {
  const [audioOnly, setAudioOnly] = useState(false)
  const [questions, setQuestions] = useState(initialQuestions)
  const [question, setQuestion] = useState('')
  const [toast, setToast] = useState('')
  const [reactionCounts, setReactionCounts] = useState({})
  const [activeTab, setActiveTab] = useState('Questions')
  const [raised, setRaised] = useState(false)
  const [liveMessages, setLiveMessages] = useState([
    { id: 1, name: 'Amina Bello', time: '10:48', text: 'This example finally made recursion click! 🙌' },
    { id: 2, name: 'David Okafor', time: '10:49', text: 'Same here. Thank you, ma!' },
    { id: 3, name: 'Favour Okon', time: '10:50', text: 'Will the slides be available after class?' },
  ])
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)
  const [streamError, setStreamError] = useState('')
  const [viewerCount, setViewerCount] = useState(248)
  const videoRef = useRef(null)
  const playerRef = useRef(null)
  const realtimeRef = useRef(null)
  const streamUrl = import.meta.env.VITE_HLS_STREAM_URL
  const canModerate = role !== 'Student'
  const sortedQuestions = useMemo(() => [...questions].sort((a, b) => Number(a.answered) - Number(b.answered) || b.votes - a.votes), [questions])

  useEffect(() => {
    if (!streamUrl || !videoRef.current) return
    const video = videoRef.current
    let hls
    setStreamError('')
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true })
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return
        console.error('Fatal HLS playback error', data.type, data.details)
        setPlaying(false)
        setStreamError(`The live stream could not be played (${data.details}).`)
      })
      hls.loadSource(streamUrl)
      hls.attachMedia(video)
      playerRef.current = hls
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl
    } else {
      setStreamError('This browser does not support HLS playback.')
    }
    return () => {
      hls?.destroy()
      playerRef.current = null
    }
  }, [streamUrl, audioOnly])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    const supabase = getSupabaseClient()
    const channel = supabase.channel('unicore:live:csc-301', {
      config: { presence: { key: `viewer-${Date.now()}` } },
    })
    realtimeRef.current = channel

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState()
        setViewerCount(Math.max(1, Object.keys(state).length))
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        if (!payload?.emoji) return
        setReactionCounts(current => ({ ...current, [payload.emoji]: (current[payload.emoji] || 0) + 1 }))
      })
      .on('broadcast', { event: 'question' }, ({ payload }) => {
        if (!payload?.text) return
        setQuestions(current => [...current, {
          id: payload.id || Date.now(),
          name: payload.name || 'Classmate',
          text: payload.text,
          votes: 1,
          answered: false,
        }])
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (!payload?.text) return
        setLiveMessages(current => [...current, {
          id: payload.id || Date.now(),
          name: payload.name || 'Classmate',
          time: payload.time || 'Now',
          text: payload.text,
        }])
      })
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ joinedAt: new Date().toISOString() })
        }
      })

    return () => {
      realtimeRef.current = null
      supabase.removeChannel(channel)
    }
  }, [])

  const sendQuestion = event => {
    event.preventDefault()
    if (!question.trim()) return
    if (activeTab === 'Questions') {
      const next = { id: Date.now(), name: 'You', text: question.trim(), votes: 1, answered: false }
      setQuestions(current => [next, ...current])
      realtimeRef.current?.send({ type: 'broadcast', event: 'question', payload: { id: next.id, name: 'You', text: next.text } })
    } else {
      const next = { id: Date.now(), name: 'You', time: 'Now', text: question.trim() }
      setLiveMessages(current => [...current, next])
      realtimeRef.current?.send({ type: 'broadcast', event: 'chat', payload: { id: next.id, name: 'You', time: next.time, text: next.text } })
    }
    setQuestion('')
  }
  const showToast = message => { setToast(message); setTimeout(() => setToast(''), 2200) }
  const togglePlayback = async () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      try {
        await video.play()
        setPlaying(true)
      } catch {
        showToast('Tap play again or check your connection')
      }
    } else {
      video.pause()
      setPlaying(false)
    }
  }
  const toggleMute = () => {
    if (!videoRef.current) return
    videoRef.current.muted = !videoRef.current.muted
    setMuted(videoRef.current.muted)
  }
  const enterFullscreen = () => {
    const player = videoRef.current?.closest('.video-player')
    if (player?.requestFullscreen) player.requestFullscreen()
  }
  const react = emoji => {
    setReactionCounts(current => ({ ...current, [emoji]: (current[emoji] || 0) + 1 }))
    realtimeRef.current?.send({ type: 'broadcast', event: 'reaction', payload: { emoji } })
  }
  return <div className="page-content live-page">
    <div className="page-title-row"><div><button className="back-link" onClick={() => setActive('overview')}><ArrowLeft size={15} /> Back to overview</button><h1>Live classroom <span className="live-tag"><i /> LIVE</span></h1><p>Learn together, wherever you are.</p></div><button className="icon-button share-button" title="Share class" onClick={() => showToast('Class link copied to clipboard')}><Share2 size={17} /></button></div>
    <div className="theater-layout">
      <div className="theater-main">
        <section className={`video-player ${audioOnly ? 'audio-player' : ''}`}>
          {audioOnly ? <AudioVisualizer /> : streamUrl ? <div className="hls-stream">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted={muted}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => {
                setPlaying(false)
                setStreamError('The live stream could not be loaded. Check the playlist URL and stream availability.')
              }}
              aria-label="Live class HLS stream"
            />
            {streamError && <p className="hls-error" role="alert">{streamError}</p>}
            <div className="scene-top"><span className="player-live"><i /> LIVE</span><span className="viewer-count"><Users size={14} /> {viewerCount} watching</span></div>
            <div className="floating-reactions">{['👏', '🔥', '💡', '❓'].map(emoji => <button key={emoji} aria-label={`React ${emoji}`} onClick={() => react(emoji)}>{emoji}{reactionCounts[emoji] > 0 && <small>{reactionCounts[emoji]}</small>}</button>)}</div>
            <div className="hls-controls">
              <button title={playing ? 'Pause' : 'Play'} onClick={togglePlayback}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>
              <button title={muted ? 'Unmute' : 'Mute'} onClick={toggleMute}><Volume2 size={17} /></button>
              <span>LIVE</span>
              <button title="Fullscreen" onClick={enterFullscreen}><span className="fullscreen-icon" /></button>
            </div>
          </div> : <div className="video-scene">
            <div className="scene-top"><span className="player-live"><i /> LIVE</span><span className="viewer-count"><Users size={14} /> {viewerCount} watching</span></div>
            <div className="lecture-caption"><span className="lecture-avatar">KA</span><span><b>Dr. Kemi Adebayo</b><small>CSC 301 · Data Structures & Algorithms</small></span></div>
            <div className="whiteboard"><span className="whiteboard-kicker">TODAY’S TOPIC</span><b>Binary Trees<br />& Traversal</b><span className="whiteboard-equation">O(n) <i>·</i> In-order <i>·</i> Pre-order</span><div className="tree-diagram"><span className="tree-node root-node">8</span><span className="tree-node left-node">3</span><span className="tree-node right-node">10</span><span className="tree-node child-node">1</span></div></div>
            <div className="floating-reactions">{['👏', '🔥', '💡', '❓'].map(emoji => <button key={emoji} aria-label={`React ${emoji}`} onClick={() => react(emoji)}>{emoji}{reactionCounts[emoji] > 0 && <small>{reactionCounts[emoji]}</small>}</button>)}</div>
            <div className="scene-controls"><span className="scene-time">LIVE · 32:18</span><span className="scene-quality">HD</span><button title="Volume" onClick={() => showToast('Configure VITE_HLS_STREAM_URL to enable the live stream')}><Volume2 size={17} /></button><button title="Fullscreen" onClick={() => showToast('Configure VITE_HLS_STREAM_URL to enable the live stream')}><span className="fullscreen-icon" /></button></div>
          </div>}
        </section>
        <div className="player-details"><div><div className="course-label">CSC 301 <span>·</span> COMPUTER SCIENCE</div><h2>Data Structures & Algorithms</h2><div className="lecturer-detail"><Avatar initials="KA" tone="violet" size="xs" /><span>Dr. Kemi Adebayo <small>· Senior Lecturer</small></span><span className="detail-separator" /><span><Users size={14} /> {viewerCount} students</span></div></div><label className="audio-toggle"><span className="audio-toggle-icon"><Headphones size={17} /></span><span><b>Audio-only</b><small>Save your data</small></span><input type="checkbox" checked={audioOnly} onChange={event => setAudioOnly(event.target.checked)} /><i className="toggle-track" /></label></div>
        <section className="panel moments-panel"><div className="panel-heading"><div><h2><span className="moment-icon"><Sparkles size={15} /></span> Key moments</h2><p>Jump straight to the good bits</p></div><span className="moment-live"><i /> UPDATING LIVE</span></div><div className="moment-list"><button onClick={() => showToast('Jumped to 14:20 — Exam hint')}><span className="moment-time">14:20</span><span><b>Exam hint: Big O notation</b><small>Dr. Adebayo shared a tip for your upcoming test</small></span><Play size={15} /></button><button onClick={() => showToast('Jumped to 22:45 — Tree traversal')}><span className="moment-time">22:45</span><span><b>In-order tree traversal</b><small>Working through a practical example</small></span><Play size={15} /></button></div></section>
      </div>
      <aside className="panel qa-panel">
        <div className="qa-header"><div><h2>Classroom chat</h2><p><span className="qa-online" /> {viewerCount} classmates here</p></div><button className="icon-button" title="More options"><MoreHorizontal size={19} /></button></div>
        <div className="qa-tabs">{['Questions', 'Chat'].map(tab => <button key={tab} className={activeTab === tab ? 'qa-tab-active' : ''} onClick={() => setActiveTab(tab)}>{tab}{tab === 'Questions' && <span>8</span>}</button>)}</div>
        {activeTab === 'Questions' ? <>
          <p className="qa-hint">Upvote questions you’d like answered. The lecturer sees the top ones first.</p>
          <div className="question-list">{sortedQuestions.map(item => <article className={`question-card ${item.answered ? 'question-answered' : ''}`} key={item.id}><div className="question-top"><Avatar initials={item.name === 'You' ? 'TO' : item.name.split(' ').map(part => part[0]).join('')} tone={item.name === 'You' ? 'green' : 'lilac'} size="xs" /><b>{item.name}</b>{item.answered && <span className="answered-label"><Check size={11} /> Answered</span>}</div><p>{item.text}</p><div className="question-actions"><button disabled={item.answered} onClick={() => setQuestions(current => current.map(q => q.id === item.id ? { ...q, votes: q.votes + 1 } : q))}><ThumbsUp size={13} /> {item.votes} upvotes</button>{canModerate && !item.answered && <button className="answer-button" onClick={() => setQuestions(current => current.map(q => q.id === item.id ? { ...q, answered: true } : q))}><Check size={13} /> Answer</button>}</div></article>)}</div>
        </> : <div className="class-chat">{liveMessages.map(message => <div className="chat-message" key={message.id}><b>{message.name} <small>{message.time}</small></b><p>{message.text}</p></div>)}</div>}
        <form className="question-form" onSubmit={sendQuestion}><input aria-label="Ask a question" value={question} onChange={event => setQuestion(event.target.value)} placeholder={activeTab === 'Questions' ? 'Ask the lecturer a question…' : 'Send a message…'} /><button type="submit" aria-label="Send"><Send size={16} /></button></form>
        <div className="raise-hand-wrap"><button className={`raise-hand ${raised ? 'hand-raised' : ''}`} onClick={() => { setRaised(!raised); showToast(raised ? 'Hand lowered' : 'You raised your hand') }}><span>✋</span>{raised ? 'Lower hand' : 'Raise your hand'}</button><span>Make your voice heard</span></div>
        {toast && <div className="toast"><Check size={14} />{toast}</div>}
      </aside>
    </div>
  </div>
}

function ReplayHub({ setActive, role }) {
  const [filter, setFilter] = useState('All courses')
  const [query, setQuery] = useState('')
  const [saved, setSaved] = useState([])
  const [attachments, setAttachments] = useState({})
  const [sortBy, setSortBy] = useState('Recently added')
  const [toast, setToast] = useState('')
  const notify = message => { setToast(message); setTimeout(() => setToast(''), 2200) }
  const attachSlides = (title, event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') {
      notify('Please choose a PDF file.')
      event.target.value = ''
      return
    }
    setAttachments(current => ({ ...current, [title]: file }))
    notify(`${file.name} attached to replay`)
  }
  const downloadSlides = title => {
    const file = attachments[title]
    if (!file) return notify('No slides attached yet. A lecturer can add a PDF to this replay.')
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const replays = [
    { code: 'CSC 301', title: 'Binary Trees & Tree Traversal', lecturer: 'Dr. Kemi Adebayo', date: 'May 14, 2025', duration: '58 min', progress: 0, tag: 'Just uploaded', color: 'replay-violet', icon: '⌘' },
    { code: 'GNS 202', title: 'Understanding Peace & Conflict', lecturer: 'Prof. Sola Ogunleye', date: 'May 12, 2025', duration: '1 hr 12 min', progress: 68, tag: 'Continue', color: 'replay-green', icon: '✳' },
    { code: 'CSC 305', title: 'Processes, Threads & Scheduling', lecturer: 'Dr. Niyi Adesanya', date: 'May 10, 2025', duration: '49 min', progress: 0, tag: 'New', color: 'replay-blue', icon: '▦' },
    { code: 'CSC 301', title: 'Big O Notation Made Simple', lecturer: 'Dr. Kemi Adebayo', date: 'May 08, 2025', duration: '1 hr 04 min', progress: 100, tag: 'Completed', color: 'replay-orange', icon: '⌁' },
    { code: 'MTH 301', title: 'Numerical Methods: An Introduction', lecturer: 'Dr. Bisi Akinola', date: 'May 06, 2025', duration: '54 min', progress: 0, tag: 'New', color: 'replay-pink', icon: '∑' },
    { code: 'CSC 303', title: 'Relational Database Design', lecturer: 'Dr. Tola Lawal', date: 'May 04, 2025', duration: '1 hr 21 min', progress: 0, tag: 'New', color: 'replay-blue', icon: '⠿' },
  ]
  const visible = replays.filter(replay => (filter === 'All courses' || replay.code === filter) && `${replay.code} ${replay.title} ${replay.lecturer}`.toLowerCase().includes(query.toLowerCase()))
  if (sortBy === 'Course A–Z') visible.sort((a, b) => a.code.localeCompare(b.code))
  else if (sortBy === 'Duration') {
    const minutes = value => (Number(value.match(/(\d+)\s*hr/)?.[1] || 0) * 60) + Number(value.match(/(\d+)\s*min/)?.[1] || 0)
    visible.sort((a, b) => minutes(a.duration) - minutes(b.duration))
  }
  return <div className="page-content"><div className="page-title-row"><div><p className="eyebrow">YOUR LEARNING LIBRARY</p><h1>Replay library</h1><p>Every lecture, right where you left off.</p></div><span className="replay-total"><Play size={15} /> {replays.length} replays</span></div>
    <div className="replay-tools"><div className="search-field"><Search size={16} /><input placeholder="Search lectures or courses…" value={query} onChange={event => setQuery(event.target.value)} /></div><select aria-label="Filter by course" value={filter} onChange={event => setFilter(event.target.value)}><option>All courses</option><option>CSC 301</option><option>CSC 305</option><option>CSC 303</option><option>GNS 202</option><option>MTH 301</option></select><button className="filter-button" onClick={() => setSortBy(current => current === 'Recently added' ? 'Course A–Z' : current === 'Course A–Z' ? 'Duration' : 'Recently added')}><Activity size={15} /> {sortBy} <ChevronDown size={14} /></button></div>
    {visible.length ? <div className="replay-grid">{visible.map(replay => <article className="replay-card" key={replay.title}>
      <div className={`replay-art ${replay.color}`}><span className="replay-code">{replay.code}</span><span className="replay-art-symbol">{replay.icon}</span><button className="replay-play" aria-label={`Play ${replay.title}`} onClick={() => setActive('live')}><Play size={18} fill="currentColor" /></button><span className="replay-duration">{replay.duration}</span>{replay.progress > 0 && <span className="replay-progress"><i style={{ width: `${replay.progress}%` }} /></span>}</div>
      <div className="replay-card-body"><div className="replay-card-meta"><span className={`replay-status ${replay.progress === 100 ? 'status-done' : replay.progress > 0 ? 'status-progress' : ''}`}>{attachments[replay.title]?.name || replay.tag}</span><button className={`icon-button replay-save ${saved.includes(replay.title) ? 'is-saved' : ''}`} title="Save replay" onClick={() => setSaved(current => current.includes(replay.title) ? current.filter(item => item !== replay.title) : [...current, replay.title])}><Bookmark size={16} fill={saved.includes(replay.title) ? 'currentColor' : 'none'} /></button></div><h3>{replay.title}</h3><p>{replay.lecturer}</p><div className="replay-card-footer"><span><CalendarDays size={13} />{replay.date}</span>{role === 'Lecturer' ? <label className="icon-button replay-attach" title="Attach lecture slides (PDF)"><input type="file" accept="application/pdf,.pdf" aria-label={`Attach PDF slides for ${replay.title}`} onChange={event => attachSlides(replay.title, event)} /><Paperclip size={15} /></label> : <button title="Download lecture slides" onClick={() => downloadSlides(replay.title)}><Download size={15} /></button>}</div></div>
    </article>)}</div> : <div className="empty-state"><Search size={24} /><b>No lectures found</b><p>Try a different search or course filter.</p></div>}
    <div className="replay-footer"><span>Showing {visible.length} of {replays.length} recordings</span><div><button className="icon-button" aria-label="Previous page" disabled><ChevronLeft size={17} /></button><button className="page-current">1</button><button className="icon-button" aria-label="Next page" disabled><ChevronRight size={17} /></button></div></div>
  </div>
}

function UpdatesFeed({ role, setModal }) {
  const [posts, setPosts] = useState(initialPosts)
  const [filter, setFilter] = useState('All updates')
  const [liked, setLiked] = useState([])
  const [toast, setToast] = useState('')
  const canPost = role !== 'Student'
  const shown = posts.filter(post => filter === 'All updates' || post.priority === filter || (filter === 'Pinned' && post.pinned))
  const likePost = id => setLiked(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])
  const publish = post => { setPosts(current => [{ ...post, id: Date.now(), author: roleDetails[role].name, role: `${role} · ${role === 'Lecturer' ? 'Computer Science' : '300 Level'}`, initials: roleDetails[role].initials, tone: role === 'Lecturer' ? 'violet' : 'amber', time: 'Just now', likes: 0, comments: 0 }, ...current]); setToast('Your announcement is live'); setTimeout(() => setToast(''), 2500) }
  return <div className="page-content"><div className="page-title-row"><div><p className="eyebrow">WHAT’S HAPPENING ON CAMPUS</p><h1>Notice board</h1><p>Updates from the people who keep campus moving.</p></div>{canPost && <Button variant="primary" onClick={() => setModal({ type: 'post', onPublish: publish })}><Plus size={16} /> Post an update</Button>}</div>
    <div className="notice-layout"><section className="updates-main"><div className="feed-filters">{['All updates', 'Pinned', 'Urgent', 'Assignment', 'Venue Change', 'General'].map(tag => <button key={tag} className={filter === tag ? 'feed-filter-active' : ''} onClick={() => setFilter(tag)}>{tag === 'Pinned' && <Pin size={13} />}{tag}</button>)}</div>
      {shown.length ? shown.map(post => <article className={`panel post-card ${post.pinned ? 'post-pinned' : ''}`} key={post.id}>{post.pinned && <div className="pinned-ribbon"><Pin size={12} fill="currentColor" /> PINNED BY {post.role.split(' · ')[0].toUpperCase()}</div>}<div className="post-author"><Avatar initials={post.initials} tone={post.tone} /><div><b>{post.author}</b><span>{post.role} <i>·</i> {post.time}</span></div><button className="icon-button post-more" title="More options"><MoreHorizontal size={18} /></button></div><span className={`post-priority priority-${post.priority.toLowerCase().replace(' ', '-')}`}>{post.priority}</span><h2>{post.title}</h2><p className="post-body">{post.body}</p><div className="post-footer"><button className={liked.includes(post.id) ? 'post-liked' : ''} onClick={() => likePost(post.id)}><Heart size={16} fill={liked.includes(post.id) ? 'currentColor' : 'none'} /> {post.likes + (liked.includes(post.id) ? 1 : 0)}</button><button onClick={() => setToast('Comments are open for this update')}><MessageCircle size={16} /> {post.comments} comments</button><button className="post-share" onClick={() => { navigator.clipboard?.writeText(post.title); setToast('Update link copied') }}><Share2 size={15} /> Share</button></div></article>) : <div className="empty-state"><Bell size={24} /><b>No updates in this category yet</b><p>Choose another filter to see more notices.</p></div>}</section>
      <aside className="notice-sidebar"><section className="panel pinned-sidebar"><h3><Pin size={15} /> Pinned notices</h3><button onClick={() => setFilter('Urgent')}><span className="sidebar-notice-dot urgent-dot" /><span><b>CSC 301 venue change</b><small>Today, 2:00 PM</small></span><ChevronRight size={14} /></button><button onClick={() => setFilter('Assignment')}><span className="sidebar-notice-dot assignment-dot" /><span><b>Database assignment</b><small>Due Friday, 11:59 PM</small></span><ChevronRight size={14} /></button></section><section className="campus-info-card"><span><Info size={16} /></span><b>Good to know</b><p>Official course updates are posted by verified lecturers and class representatives.</p><div><ShieldCheck size={14} /> Verified campus announcements</div></section></aside>
    </div>{toast && <div className="toast"><Check size={14} />{toast}</div>}
  </div>
}

function formatChatMessage(row) {
  return {
    id: row.id,
    name: row.author_name,
    initials: row.author_initials,
    color: 'lilac',
    time: new Date(row.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    text: row.content,
    createdAt: row.created_at,
  }
}

function mergeChatMessages(existing, incoming) {
  const messagesById = new Map(existing.map(message => [message.id, message]))
  incoming.forEach(message => messagesById.set(message.id, message))
  return [...messagesById.values()].sort((left, right) => (
    new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  ))
}

const communityChannels = [
  ['csc-301-general', 'CSC 301 · General'],
  ['csc-301-questions', 'Questions & help'],
  ['300-level-announcements', '300 Level · Announcements'],
]

function CommunityHub({ user, setModal }) {
  const [channel, setChannel] = useState('csc-301-general')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [loadingMessages, setLoadingMessages] = useState(true)
  const [sending, setSending] = useState(false)
  const [messageError, setMessageError] = useState('')
  const messageListRef = useRef(null)
  const visibleMessages = messages.filter(message => (
    `${message.name} ${message.text}`.toLowerCase().includes(search.toLowerCase())
  ))

  useEffect(() => {
    if (messageListRef.current) messageListRef.current.scrollTop = messageListRef.current.scrollHeight
  }, [visibleMessages.length, channel])

  useEffect(() => {
    let active = true
    const supabase = getSupabaseClient()
    setMessages([])
    setLoadingMessages(true)
    setMessageError('')

    const channelSubscription = supabase
      .channel(`community:${channel}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'community_messages',
        filter: `room_id=eq.${channel}`,
      }, event => {
        if (active) setMessages(current => mergeChatMessages(current, [formatChatMessage(event.new)]))
      })
      .subscribe((status, error) => {
        if (!active) return
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          const detail = error instanceof Error
            ? error.message
            : typeof error === 'string'
              ? error
              : ''
          console.error('Supabase community realtime subscription failed:', status, error)
          setMessageError(detail
            ? `Live updates failed (${status}): ${detail}`
            : `Live updates failed (${status}). Check Supabase Realtime settings and refresh.`)
        }
      })

    const loadMessages = async () => {
      try {
        const { data, error } = await supabase
          .from('community_messages')
          .select('id, author_name, author_initials, content, created_at')
          .eq('room_id', channel)
          .order('created_at', { ascending: false })
          .limit(200)
        if (error) throw error
        if (active) setMessages(current => mergeChatMessages(current, (data || []).map(formatChatMessage)))
      } catch (error) {
        if (active) setMessageError(error instanceof Error ? error.message : 'Could not load community messages.')
      } finally {
        if (active) setLoadingMessages(false)
      }
    }

    void loadMessages()
    return () => {
      active = false
      void supabase.removeChannel(channelSubscription).then(result => {
        if (result !== 'ok') console.error('Could not disconnect from the community channel:', result)
      }, error => console.error('Could not disconnect from the community channel:', error))
    }
  }, [channel])

  const sendMessage = async event => {
    event.preventDefault()
    const content = draft.trim()
    if (!content || sending) return
    if (!user?.profileId) {
      setMessageError('Sign in with a UniCore account before sending messages.')
      return
    }
    setSending(true)
    setMessageError('')
    try {
      const { data, error } = await getSupabaseClient()
        .from('community_messages')
        .insert({ room_id: channel, author_id: user.profileId, content })
        .select('id, author_name, author_initials, content, created_at')
        .single()
      if (error) throw error
      setMessages(current => mergeChatMessages(current, [formatChatMessage(data)]))
      setDraft('')
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Could not send this message.')
    } finally {
      setSending(false)
    }
  }

  const joinVoiceRoom = (roomId, room) => setModal({ type: 'voice', roomId, room })
  const channelTitle = communityChannels.find(([id]) => id === channel)?.[1] || channel
  const todayLabel = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()).toUpperCase()

  return <div className="page-content community-page">
    <div className="page-title-row">
      <div><p className="eyebrow">YOUR CAMPUS, YOUR PEOPLE</p><h1>Community</h1><p>Chat in real time and join a voice study room.</p></div>
      <Button variant="primary" onClick={() => joinVoiceRoom('csc-301-study-room', 'CSC 301 Study Room')}><Headphones size={16} /> Join a study room</Button>
    </div>
    <div className="community-shell panel">
      <aside className="community-sidebar">
        <div className="community-search"><Search size={15} /><input aria-label="Search messages" placeholder="Search messages" value={search} onChange={event => setSearch(event.target.value)} /></div>
        <div className="community-side-label">COURSE CHANNELS</div>
        {communityChannels.map(([id, label]) => <button className={`channel-link ${channel === id ? 'channel-active' : ''}`} key={id} onClick={() => setChannel(id)}><span>#</span>{label}</button>)}
        <div className="community-side-label room-label">VOICE ROOMS</div>
        <button className="room-link" onClick={() => joinVoiceRoom('csc-301-study-room', 'CSC 301 Study Room')}><span className="room-icon"><Mic size={14} /></span><span><b>CSC 301 Study Room</b><small>Join voice chat</small></span></button>
        <button className="room-link" onClick={() => joinVoiceRoom('project-collaborators', 'Project Collaborators')}><span className="room-icon"><Headphones size={14} /></span><span><b>Project Collaborators</b><small>Join voice chat</small></span></button>
      </aside>
      <section className="chat-main">
        <header className="chat-header">
          <div><span className="chat-channel-hash">#</span><div><h2>{channelTitle}</h2><small>Messages are shared live</small></div></div>
          <div className="chat-header-actions"><button className="icon-button" title="Join channel voice chat" aria-label="Join channel voice chat" onClick={() => joinVoiceRoom(channel, `${channelTitle} Voice`)}><Headphones size={17} /></button></div>
        </header>
        <div className="chat-date"><span /> <small>{todayLabel}</small> <span /></div>
        <div className="message-list" aria-live="polite" ref={messageListRef}>
          {loadingMessages && <p className="chat-state-message">Loading messages…</p>}
          {!loadingMessages && visibleMessages.length === 0 && <p className="chat-state-message">{search ? 'No messages match your search.' : 'No messages yet. Start the conversation.'}</p>}
          {visibleMessages.map(message => <article className="message-row" key={message.id}>
            <Avatar initials={message.initials} tone={message.color} size="sm" />
            <div className="message-content"><div><b>{message.name}</b><small>{message.time}</small></div><p>{message.text}</p>
              <button className="reply-link" onClick={() => setDraft(`@${message.name.split(' ')[0]} `)}><MessageCircle size={13} /> Reply</button>
            </div>
          </article>)}
        </div>
        {messageError && <p className="auth-error auth-form-error community-error" role="alert">{messageError}</p>}
        <form className="message-composer" onSubmit={sendMessage}>
          <input value={draft} maxLength={2000} onChange={event => setDraft(event.target.value)} placeholder={`Message ${channelTitle}`} aria-label={`Message ${channelTitle}`} />
          <button type="button" className="icon-button" title="Add emoji" aria-label="Add emoji" onClick={() => setDraft(current => `${current}🙌`)}><Smile size={17} /></button>
          <button className="send-message-button" type="submit" aria-label="Send message" disabled={sending || !draft.trim()}>{sending ? '…' : <Send size={16} />}</button>
        </form>
        <div className="chat-footer-tip"><ShieldCheck size={13} /> Be kind. Keep it helpful. This is your campus community.</div>
      </section>
    </div>
  </div>
}

function WalletPage({ setModal }) {
  const [copied, setCopied] = useState(false)
  const [tab, setTab] = useState('Referrals')
  const copyLink = async () => { try { await navigator.clipboard.writeText('https://unicore.edu.ng/join?ref=TUNDE26') } catch { /* Clipboard may be unavailable in preview environments. */ } setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return <div className="page-content"><div className="page-title-row"><div><p className="eyebrow">YOUR UNICORE ACCOUNT</p><h1>Plans & rewards</h1><p>Keep learning, and bring your friends along.</p></div><span className="plan-status"><i /> PLAN ACTIVE</span></div>
    <div className="wallet-overview"><section className="subscription-card"><div className="sub-card-top"><span className="sub-plan-icon"><GraduationCap size={19} /></span><span className="active-pill"><i /> ACTIVE</span></div><span className="sub-eyebrow">YOUR CURRENT PLAN</span><h2>UniCore Plus</h2><p>Everything you need to stay ahead this semester.</p><div className="price-line"><b>₦1,500</b><span>/ month</span></div><div className="sub-renewal"><CalendarDays size={15} /><span>Renews on <b>June 15, 2025</b></span></div><div className="sub-features"><span><Check size={14} /> Unlimited live classes & replays</span><span><Check size={14} /> Downloadable lecture slides</span><span><Check size={14} /> Study rooms & campus community</span></div><Button variant="white" onClick={() => setModal({ type: 'checkout' })}>Manage subscription <ArrowRight size={15} /></Button><span className="secure-note"><ShieldCheck size={13} /> Secure checkout powered by Paystack</span></section>
      <section className="referral-card"><div className="referral-heading"><div><span className="referral-icon"><Sparkles size={17} /></span><span><b>Share the good stuff</b><small>Great things are better together</small></span></div><span className="referral-reward">₦500 <small>per friend</small></span></div><div className="referral-link-wrap"><label>Your personal invite link</label><div className="referral-link"><span>unicore.edu.ng/join?ref=<b>TUNDE26</b></span><button onClick={copyLink}>{copied ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy link</>}</button></div></div><div className="milestone-head"><span>Free month milestone</span><b>2 <small>/ 3 friends</small></b></div><div className="milestone-track"><i style={{ width: '66.66%' }} /></div><p className="milestone-copy"><span>Invite 3 paying students</span> and get <b>1 month free</b> <span>· 1 more to go!</span></p><div className="wallet-balance"><div><span className="wallet-icon"><Wallet size={16} /></span><span><small>REFERRAL WALLET</small><b>₦1,000.00</b></span></div><span className="balance-earned"><ArrowRight size={13} /> Earned from 2 friends</span></div></section>
    </div>
    <section className="panel referrals-table-panel"><div className="panel-heading"><div><h2>Your referrals</h2><p>Follow your invites all the way to rewards.</p></div><div className="table-tabs">{['Referrals', 'Transactions'].map(item => <button className={tab === item ? 'table-tab-active' : ''} key={item} onClick={() => setTab(item)}>{item}</button>)}</div></div>{tab === 'Referrals' ? <div className="table-scroll"><table><thead><tr><th>FRIEND</th><th>DATE INVITED</th><th>STATUS</th><th>REWARD</th></tr></thead><tbody><tr><td><span className="table-person"><Avatar initials="EO" tone="peach" size="xs" /><b>Emeka Okoye</b></span></td><td>May 08, 2025</td><td><span className="referral-subscribed"><CheckCircleIcon /> Subscribed</span></td><td className="reward-amount">+₦500</td></tr><tr><td><span className="table-person"><Avatar initials="BA" tone="lilac" size="xs" /><b>Bola Adeyemi</b></span></td><td>May 10, 2025</td><td><span className="referral-subscribed"><CheckCircleIcon /> Subscribed</span></td><td className="reward-amount">+₦500</td></tr><tr><td><span className="table-person"><Avatar initials="CN" tone="green" size="xs" /><b>Chika Nwosu</b></span></td><td>May 14, 2025</td><td><span className="referral-pending"><Clock3 size={12} /> Pending signup</span></td><td className="reward-pending">—</td></tr></tbody></table></div> : <div className="transaction-row"><span className="transaction-icon"><Users size={16} /></span><span><b>Friend subscribed — Emeka Okoye</b><small>May 08, 2025 · Referral reward</small></span><strong>+ ₦500</strong></div>}</section>
    <div className="wallet-footnote"><ShieldCheck size={15} /> Your subscription helps keep campus learning accessible to everyone. <button onClick={() => setModal({ type: 'checkout' })}>Billing help</button></div>
  </div>
}
function CheckCircleIcon() { return <Check size={12} /> }

function ProfilePage({ role, setRole, user, demoMode }) {
  const profile = user || roleDetails[role]
  const [saved, setSaved] = useState(false)
  return <div className="page-content"><div className="page-title-row"><div><p className="eyebrow">MAKE UNICORE YOURS</p><h1>Profile & settings</h1><p>Manage your campus identity and preferences.</p></div><Button variant="secondary" onClick={() => setSaved(true)}>{saved ? <><Check size={15} /> Saved</> : <><CheckCheck size={15} /> Save changes</>}</Button></div>
    <div className="profile-layout"><div className="profile-main"><section className="panel identity-card"><div className="identity-banner"><span className="identity-pattern">✳</span><Avatar initials={profile.initials} tone={role === 'Lecturer' ? 'violet' : role === 'Course Rep' ? 'amber' : 'lilac'} size="xl" /></div><div className="identity-info"><div><h2>{profile.name}</h2><p>{profile.title}</p></div><span className="verified-profile"><ShieldCheck size={14} /> {demoMode ? 'Demo profile' : 'Email confirmed'}</span></div><div className="identity-fields"><div><span>{role === 'Admin' ? 'EMAIL ADDRESS' : role === 'Lecturer' ? 'STAFF ID' : 'MATRIC NUMBER'}</span><b>{profile.id || '—'}</b></div><div><span>DEPARTMENT</span><b>{profile.department || '—'}</b></div><div><span>FACULTY</span><b>{profile.faculty || '—'}</b></div><div><span>LEVEL</span><b>{profile.level || (role === 'Lecturer' ? 'Academic staff' : '—')}</b></div><div><span>SUBSCRIPTION</span><b className="profile-subscription"><i /> UniCore Plus · Active</b></div><div><span>CAMPUS</span><b>LAUTECH, Ogbomoso</b></div></div></section>
      <section className="panel academic-badges"><div className="panel-heading"><div><h2>Academic badges</h2><p>A little recognition for showing up.</p></div><span className="badge-count">3 EARNED</span></div><div className="badge-grid"><div><span className="badge-medal medal-blue"><GraduationCap size={21} /></span><b>Early Bird</b><small>Joined 5 live lectures</small></div><div><span className="badge-medal medal-gold"><Flame size={21} /></span><b>On a Roll</b><small>4-day learning streak</small></div><div><span className="badge-medal medal-green"><Users size={21} /></span><b>Campus Connector</b><small>Referred 2 friends</small></div><div className="badge-locked"><span className="badge-medal medal-locked"><Sparkles size={21} /></span><b>Top Contributor</b><small>Ask 10 great questions</small></div></div></section>
    </div><aside className="profile-aside"><section className="panel settings-card"><h3>Account settings</h3><button><span><Bell size={16} /><b>Notifications</b></span><span className="setting-enabled">On <ChevronRight size={14} /></span></button><button><span><ShieldCheck size={16} /><b>Privacy & security</b></span><ChevronRight size={14} /></button><button><span><Wallet size={16} /><b>Billing & subscription</b></span><ChevronRight size={14} /></button><button><span><CircleHelp size={16} /><b>Help & support</b></span><ChevronRight size={14} /></button></section>{demoMode && <section className="panel role-preview-card"><span className="role-preview-icon"><Activity size={17} /></span><h3>Role preview</h3><p>Explore UniCore from a different campus perspective.</p><select aria-label="Preview role" value={role} onChange={event => setRole(event.target.value)}>{roles.map(item => <option key={item}>{item}</option>)}</select><small>Changes are only applied in this preview.</small></section>}</aside></div>
  </div>
}

function AdminPage() {
  const [profiles, setProfiles] = useState([])
  const [roleDrafts, setRoleDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [savedNotice, setSavedNotice] = useState('')

  const loadProfiles = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const { data, error } = await getSupabaseClient()
        .from('profiles')
        .select('id, first_name, surname, email, role, requested_role, status, created_at')
        .order('created_at', { ascending: false })

      if (error) throw error
      const rows = data || []
      setProfiles(rows)
      setRoleDrafts(Object.fromEntries(rows.map(profile => [
        profile.id,
        profile.status === 'pending' ? profile.requested_role : profile.role,
      ])))
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load accounts.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProfiles()
  }, [])

  const saveRole = async profile => {
    const nextRole = roleDrafts[profile.id] || profile.role
    if (nextRole === profile.role && profile.status !== 'pending') return

    setSavingId(profile.id)
    setActionError('')
    setSavedNotice('')
    try {
      const { error } = await getSupabaseClient().rpc('admin_set_profile_role', {
        p_profile_id: profile.id,
        p_role: nextRole,
      })
      if (error) throw error

      setSavedNotice(`Updated access for ${profile.first_name} ${profile.surname}.`)
      await loadProfiles()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not update this account.')
    } finally {
      setSavingId(null)
    }
  }

  return <div className="page-content admin-page">
    <div className="page-title-row">
      <div>
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>User management</h1>
        <p>Review access requests and manage account roles.</p>
      </div>
      <Button variant="secondary" onClick={() => void loadProfiles()} disabled={loading}>
        {loading ? 'Loading…' : 'Refresh accounts'}
      </Button>
    </div>
    {loadError && <p className="auth-error auth-form-error" role="alert">{loadError}</p>}
    {actionError && <p className="auth-error auth-form-error" role="alert">{actionError}</p>}
    {savedNotice && <p className="auth-inline-success" role="status">{savedNotice}</p>}
    <section className="panel">
      <div className="panel-heading">
        <div><h2>Accounts</h2><p>Role changes are checked by Supabase before they are saved.</p></div>
      </div>
      {loading ? <p className="panel-empty">Loading accounts…</p> : loadError ? null : profiles.length === 0
        ? <p className="panel-empty">No accounts have registered yet.</p>
        : <div className="table-scroll"><table>
          <thead><tr><th>NAME</th><th>EMAIL</th><th>REQUESTED ACCESS</th><th>STATUS</th><th>ROLE</th><th>ACTION</th></tr></thead>
          <tbody>{profiles.map(profile => {
            const selectedRole = roleDrafts[profile.id] || profile.role
            const changed = selectedRole !== profile.role || profile.status === 'pending'
            return <tr key={profile.id}>
              <td>{`${profile.first_name} ${profile.surname}`.trim()}</td>
              <td>{profile.email}</td>
              <td>{profile.requested_role === 'Student' ? '—' : profile.requested_role}</td>
              <td>{profile.status === 'pending' ? 'Pending approval' : 'Active'}</td>
              <td><select
                aria-label={`Role for ${profile.email}`}
                value={selectedRole}
                onChange={event => setRoleDrafts(current => ({ ...current, [profile.id]: event.target.value }))}
              >{dashboardRoles.map(roleOption => <option key={roleOption}>{roleOption}</option>)}</select></td>
              <td><Button
                variant="primary"
                disabled={!changed || savingId === profile.id}
                onClick={() => void saveRole(profile)}
              >{savingId === profile.id ? 'Saving…' : profile.status === 'pending' ? 'Approve request' : 'Save role'}</Button></td>
            </tr>
          })}</tbody>
        </table></div>}
    </section>
  </div>
}

function PostModal({ close, onPublish }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [priority, setPriority] = useState('General')
  const [pinned, setPinned] = useState(false)
  return <Modal title="Share a campus update" subtitle="Keep your course community in the loop." onClose={close}>
    <form className="post-form" onSubmit={event => { event.preventDefault(); if (!title.trim() || !body.trim()) return; onPublish({ title: title.trim(), body: body.trim(), priority, pinned }); close() }}>
      <label>POST TITLE<input required placeholder="e.g. CSC 301 venue change" value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>YOUR UPDATE<textarea required rows="4" placeholder="Share the important details with your class…" value={body} onChange={event => setBody(event.target.value)} /></label>
      <label>PRIORITY<select value={priority} onChange={event => setPriority(event.target.value)}>{['General', 'Urgent', 'Venue Change', 'Assignment'].map(item => <option key={item}>{item}</option>)}</select></label>
      <button className={`pin-toggle ${pinned ? 'pin-selected' : ''}`} type="button" onClick={() => setPinned(!pinned)}><Pin size={15} /> Pin this notice to the top <span>{pinned ? <Check size={13} /> : ''}</span></button>
      <div className="modal-actions"><Button type="button" onClick={close}>Cancel</Button><Button type="submit" variant="primary"><Send size={15} /> Publish update</Button></div>
    </form>
  </Modal>
}

function CheckoutModal({ close }) {
  const [paid, setPaid] = useState(false)
  return <Modal title={paid ? 'You’re all set!' : 'Renew UniCore Plus'} subtitle={paid ? 'Your learning never skips a beat.' : 'Review your subscription and confirm your renewal.'} onClose={close}>
    {paid ? <div className="payment-success"><span><Check size={23} /></span><b>Subscription renewed</b><p>Your next renewal date is June 15, 2025.</p><Button variant="primary" onClick={close}>Back to my plan</Button></div> : <div className="checkout-content"><div className="checkout-plan"><span className="checkout-icon"><GraduationCap size={19} /></span><span><b>UniCore Plus</b><small>Monthly subscription</small></span><strong>₦1,500</strong></div><div className="checkout-line"><span>Monthly plan</span><b>₦1,500</b></div><div className="checkout-line"><span>VAT</span><b>Included</b></div><div className="checkout-total"><span>Total today</span><b>₦1,500</b></div><div className="paystack-note"><ShieldCheck size={16} /><span><b>Secure payment with Paystack</b><small>Card, bank transfer, or USSD</small></span></div><Button variant="primary" className="checkout-submit" onClick={() => setPaid(true)}>Continue to payment <ArrowRight size={15} /></Button><p className="checkout-disclaimer">This is a demo checkout. No payment will be charged.</p></div>}
  </Modal>
}

function LandingPage({ onAuth }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return <div className="landing-page">
    <header className="landing-header">
      <a className="landing-brand" href="#home" aria-label="UniCore home"><span className="brand-mark"><Activity size={20} strokeWidth={2.7} /></span><span>UniCore</span></a>
      <button className="landing-mobile-menu" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}><Menu size={19} /></button>
      <nav className={`landing-nav ${menuOpen ? 'landing-nav-open' : ''}`} aria-label="Landing page navigation">
        <a href="#features" onClick={() => setMenuOpen(false)}>Explore UniCore</a>
        <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
        <a href="#community" onClick={() => setMenuOpen(false)}>Campus community</a>
        <button className="landing-mobile-login" onClick={() => { setMenuOpen(false); onAuth('Sign in') }}>Sign in</button>
      </nav>
      <div className="landing-header-actions"><button className="landing-login" onClick={() => onAuth('Sign in')}>Sign in</button><button className="landing-join" onClick={() => onAuth('Sign up')}>Join UniCore <ArrowRight size={15} /></button></div>
    </header>

    <main>
      <section className="landing-hero" id="home">
        <div className="landing-hero-copy">
          <div className="landing-campus-pill"><span><GraduationCap size={14} /></span> MADE FOR LAUTECH STUDENTS</div>
          <h1>Your campus.<br />Your people.<br /><span>Your next big thing.</span></h1>
          <p>One place to join live lectures, find your study people, and stay ahead of every campus update.</p>
          <div className="landing-hero-actions"><button className="landing-cta" onClick={() => onAuth('Sign up')}>Get started for free <ArrowRight size={16} /></button></div>
          <div className="landing-social-proof"><div className="landing-avatar-stack"><Avatar initials="AB" tone="lilac" size="xs" /><Avatar initials="FO" tone="amber" size="xs" /><Avatar initials="DO" tone="peach" size="xs" /><Avatar initials="TO" tone="green" size="xs" /></div><span><b>Built for your campus life</b><small>Learning is better when we do it together.</small></span></div>
        </div>
        <div className="landing-hero-art" aria-label="UniCore classroom preview">
          <div className="hero-glow" />
          <div className="hero-decoration hero-decoration-one" /><div className="hero-decoration hero-decoration-two" />
          <div className="landing-live-card"><div className="landing-video-preview"><div className="landing-video-top"><span><i /> LIVE LECTURE</span><span><Users size={12} /> 248</span></div><div className="landing-board"><small>CSC 301 · TODAY’S TOPIC</small><b>Data structures<br />made simple.</b><div><i /><i /><i /></div></div><div className="landing-video-bottom"><Avatar initials="KA" tone="violet" size="xs" /><span><b>Dr. Kemi Adebayo</b><small>Data Structures & Algorithms</small></span><span className="landing-play"><Play size={15} fill="currentColor" /></span></div></div>
            <div className="landing-chat-preview"><div className="landing-chat-head"><span className="landing-chat-dot" /><b>Classroom chat</b><small>38 active</small></div><div className="landing-chat-line"><Avatar initials="AB" tone="lilac" size="xs" /><span><b>Amina</b><small>This example finally clicked! 🙌</small></span></div><div className="landing-chat-line"><Avatar initials="TO" tone="green" size="xs" /><span><b>Tunde</b><small>Same here. Thanks, ma!</small></span></div><div className="landing-chat-input">Ask a question… <Send size={12} /></div></div>
          </div>
          <div className="landing-float-note"><span><Radio size={15} /></span><div><b>Class is in session</b><small>Join from anywhere</small></div><i /></div>
          <div className="landing-float-reward"><span>✦</span><div><b>Learning pays off</b><small>Invite friends · Earn rewards</small></div></div>
        </div>
      </section>

      <section className="landing-trust-strip" aria-label="UniCore highlights"><div><span><Users size={17} /></span><b>Your whole campus, connected</b></div><i /><div><span><Radio size={17} /></span><b>Classes that meet you anywhere</b></div><i /><div><span><ShieldCheck size={17} /></span><b>Made for verified campus life</b></div></section>

      <section className="landing-features" id="features">
        <div className="landing-section-heading"><span className="landing-kicker">MORE THAN A CLASSROOM</span><h2>Everything campus life needs.<br /><span>All in one place.</span></h2><p>From the lecture hall to your late-night study group, UniCore keeps your campus within reach.</p></div>
        <div className="landing-feature-grid">
          <article className="landing-feature-card feature-live"><span className="feature-icon"><Radio size={18} /></span><span className="feature-live-label"><i /> LIVE, TOGETHER</span><h3>Be there, even when you can’t.</h3><p>Join interactive live lectures, ask questions, and catch key moments without missing a beat.</p><div className="feature-wave"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></article>
          <article className="landing-feature-card feature-replays"><span className="feature-icon"><Play size={18} /></span><span className="feature-mini-tag">YOUR TIME, YOUR PACE</span><h3>Rewind the “aha!” moments.</h3><p>Revisit recorded classes, find the important bits, and keep your lecture slides close.</p><div className="feature-progress"><span><b>CSC 301 · Week 6</b><small>Tree traversal</small></span><i><em /></i><small>68%</small></div></article>
          <article className="landing-feature-card feature-community" id="community"><span className="feature-icon"><MessageCircle size={18} /></span><span className="feature-mini-tag">BETTER, TOGETHER</span><h3>Find your people. Find your flow.</h3><p>Study rooms, course chats, and campus conversations that make learning feel less solo.</p><div className="feature-people"><Avatar initials="AB" tone="lilac" size="sm" online /><Avatar initials="DO" tone="peach" size="sm" online /><Avatar initials="FO" tone="amber" size="sm" online /><span>+ 38 classmates</span></div></article>
        </div>
      </section>

      <section className="landing-how" id="how-it-works">
        <div className="landing-how-copy"><span className="landing-kicker">YOUR CAMPUS, IN SYNC</span><h2>The right update.<br /><span>Right on time.</span></h2><p>Venue change? Test next week? Your class rep and lecturers keep everyone in the loop, so campus never catches you off guard.</p><button className="landing-text-link" onClick={() => onAuth('Sign up')}>Get your campus account <ArrowRight size={15} /></button></div>
        <div className="landing-notice-card"><div className="landing-notice-top"><span><Bell size={15} /></span><div><b>Campus notices</b><small>Updates for your courses</small></div><span className="landing-notice-count">2 new</span></div><article><span className="notice-priority priority-urgent">URGENT</span><b>CSC 301 venue change</b><p>New ICT Centre, Room 14 · Today, 2:00 PM</p></article><article><span className="notice-priority priority-assignment">ASSIGNMENT</span><b>Database Systems assignment</b><p>Submit your ER diagram before Friday.</p></article><div className="landing-notice-footer"><ShieldCheck size={14} /> Official updates from your campus community</div></div>
      </section>

      <section className="landing-final-cta"><div className="landing-final-icon"><Sparkles size={20} /></div><span className="landing-kicker">YOUR NEXT SEMESTER STARTS HERE</span><h2>Make campus feel a little closer.</h2><p>Join your classmates on UniCore. It’s free to get started.</p><button className="landing-cta" onClick={() => onAuth('Sign up')}>Join your campus <ArrowRight size={16} /></button><small>No payment required to create your account.</small></section>
    </main>
    <footer className="landing-footer"><a className="landing-brand" href="#home"><span className="brand-mark"><Activity size={18} /></span><span>UniCore</span></a><span>Made for campus life at LAUTECH, Ogbomoso.</span><small>© 2026 UniCore</small></footer>
  </div>
}

function StudioModal({ close }) {
  const [started, setStarted] = useState(false)
  const [course, setCourse] = useState('CSC 301 — Data Structures & Algorithms')
  const [cameraStream, setCameraStream] = useState(null)
  const [micMuted, setMicMuted] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [requestingCamera, setRequestingCamera] = useState(false)
  const cameraStreamRef = useRef(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      cameraStreamRef.current?.getTracks().forEach(track => track.stop())
      cameraStreamRef.current = null
    }
  }, [])

  const attachCameraPreview = video => {
    if (video && cameraStream) video.srcObject = cameraStream
  }

  const toggleCamera = async () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop())
      cameraStreamRef.current = null
      setCameraStream(null)
      setCameraError('')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access requires HTTPS or localhost in a supported browser.')
      return
    }

    setCameraError('')
    setRequestingCamera(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      if (!mountedRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      cameraStreamRef.current = stream
      setCameraStream(stream)
    } catch (error) {
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setCameraError('Allow camera access in your browser, then try again.')
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        setCameraError('No camera was found. Connect a camera and try again.')
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        setCameraError('The camera is in use by another app.')
      } else {
        setCameraError('Could not start the camera. Check your camera connection and permissions.')
      }
    } finally {
      if (mountedRef.current) setRequestingCamera(false)
    }
  }

  const toggleMicrophone = () => {
    const nextMuted = !micMuted
    cameraStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = !nextMuted })
    setMicMuted(nextMuted)
  }

  return <Modal title={started ? 'You’re live!' : 'Broadcast studio'} subtitle={started ? 'Your students have been notified.' : 'Set up your class and get ready to go live.'} onClose={close}>
    {started ? <div className="studio-live-state"><div className={`studio-preview ${cameraStream ? 'studio-preview-camera' : ''}`}>{cameraStream ? <video ref={attachCameraPreview} autoPlay playsInline muted /> : <Radio size={28} />}<span><i /> LIVE</span>{cameraStream && <div className="studio-live-controls"><button type="button" onClick={toggleMicrophone}>{micMuted ? <MicOff size={13} /> : <Mic size={13} />}{micMuted ? 'Unmute' : 'Mute'}</button></div>}</div><p>{course.split(' — ')[0]} · 0 students watching</p><Button variant="primary" onClick={close}><Check size={15} /> Continue to classroom</Button></div> : <div className="studio-form">
      <label>COURSE<select value={course} onChange={event => setCourse(event.target.value)}><option>CSC 301 — Data Structures & Algorithms</option><option>CSC 305 — Operating Systems I</option><option>GNS 202 — Peace & Conflict Resolution</option></select></label>
      <label>CLASS TITLE<input defaultValue="Week 6: Binary Trees & Traversal" /></label>
      <div className={`studio-preview ${cameraStream ? 'studio-preview-camera' : ''}`}>
        {cameraStream ? <video ref={attachCameraPreview} autoPlay playsInline muted /> : <span className="studio-camera-icon"><Video size={25} /></span>}
        <span role={cameraError ? 'alert' : undefined}>{cameraError || (cameraStream ? 'Camera is ready' : 'Camera preview')}</span>
        <button type="button" disabled={requestingCamera} onClick={toggleCamera}>{requestingCamera ? 'Enabling…' : cameraStream ? 'Disable camera' : 'Enable camera'}</button>
        {cameraStream && <button className="studio-mic-button" type="button" onClick={toggleMicrophone}>{micMuted ? <MicOff size={12} /> : <Mic size={12} />}{micMuted ? 'Unmute mic' : 'Mute mic'}</button>}
      </div>
      <label className="notify-students"><input type="checkbox" defaultChecked /> Notify enrolled students when I go live</label>
      <Button variant="primary" className="auth-submit" onClick={() => setStarted(true)}><Radio size={15} /> Go live now</Button>
    </div>}
  </Modal>
}

export default function App() {
  const [role, setRole] = useState(getSavedRole)
  const [currentUser, setCurrentUser] = useState(null)
  const [demoMode, setDemoMode] = useState(hasSavedDemoSession)
  const [active, setActive] = useState(() => getSavedActivePage(getSavedRole()))
  const [mobileOpen, setMobileOpen] = useState(false)
  const [modal, setModal] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('Sign in')
  const [hasEntered, setHasEntered] = useState(hasSavedDemoSession)
  const [sessionRestoring, setSessionRestoring] = useState(isSupabaseConfigured)
  const user = currentUser || roleDetails[role]
  const openAuth = mode => { setAuthMode(mode); setAuthOpen(true) }
  const returnToLanding = async () => {
    if (!demoMode && currentUser && isSupabaseConfigured) {
      try {
        const { error } = await getSupabaseClient().auth.signOut()
        if (error) throw error
      } catch (error) {
        console.error('Could not sign out from Supabase:', error)
        return
      }
    }
    setCurrentUser(null)
    setDemoMode(false)
    setHasEntered(false)
    setActive('overview')
    try {
      sessionStorage.removeItem('unicore-demo')
      sessionStorage.removeItem('unicore-demo-role')
      sessionStorage.removeItem('unicore-active-page')
    } catch (error) {
      console.error('Could not clear the saved dashboard state:', error)
    }
    setAuthOpen(false)
    setModal(null)
  }
  const enterDashboard = account => {
    const accountData = account && !account.nativeEvent ? account : null
    const nextRole = dashboardRoles.includes(accountData?.role) ? accountData.role : 'Student'
    const isDemo = !accountData?.profileId || accountData.demo === true
    setRole(nextRole)
    setDemoMode(isDemo)
    setCurrentUser(isDemo ? null : accountData)
    setActive(getSavedActivePage(nextRole))
    try {
      if (isDemo) {
        sessionStorage.setItem('unicore-demo', 'true')
        sessionStorage.setItem('unicore-demo-role', nextRole)
      } else {
        sessionStorage.removeItem('unicore-demo')
        sessionStorage.removeItem('unicore-demo-role')
      }
    } catch (error) {
      console.error('Could not save the dashboard session:', error)
    }
    setAuthOpen(false)
    setHasEntered(true)
  }

  useEffect(() => {
    try {
      sessionStorage.setItem('unicore-active-page', active)
    } catch (error) {
      console.error('Could not save the current dashboard page:', error)
    }
  }, [active])

  useEffect(() => {
    if (!demoMode) return
    try {
      sessionStorage.setItem('unicore-demo-role', role)
    } catch (error) {
      console.error('Could not save the demo role:', error)
    }
  }, [demoMode, role])

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined

    let active = true
    const restoreSession = async () => {
      try {
        const supabase = getSupabaseClient()
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error
        if (!data.session) return

        const profile = await loadProfile(data.session.user.id)
        if (active) enterDashboard(profileToAccount(profile))
      } catch (error) {
        console.error('Could not restore the Supabase session:', error)
      } finally {
        if (active) setSessionRestoring(false)
      }
    }

    void restoreSession()
    return () => { active = false }
  }, [])
  return <div className="app-shell">
    {sessionRestoring && !hasEntered ? <div className="session-loading" role="status">Restoring your UniCore session…</div> : hasEntered ? <>
      <Sidebar active={active} setActive={setActive} role={role} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onSignOut={returnToLanding} />
      <div className="app-main"><Topbar role={role} setRole={setRole} user={user} demoMode={demoMode} setMobileOpen={setMobileOpen} setActive={setActive} onSignOut={returnToLanding} />
        {active === 'overview' && <Overview user={user} setActive={setActive} role={role} />}
        {active === 'live' && <LiveClassroom role={role} setModal={setModal} setActive={setActive} />}
        {active === 'replays' && <ReplayHub setActive={setActive} role={role} />}
        {active === 'updates' && <UpdatesFeed role={role} setModal={setModal} />}
        {active === 'community' && <CommunityHub user={currentUser} setModal={setModal} />}
        {active === 'wallet' && <WalletPage setModal={setModal} />}
        {active === 'profile' && <ProfilePage role={role} setRole={setRole} user={user} demoMode={demoMode} />}
        {active === 'admin' && role === 'Admin' && <AdminPage />}
      </div>
      {modal?.type === 'post' && <PostModal close={() => setModal(null)} onPublish={modal.onPublish} />}
      {modal?.type === 'checkout' && <CheckoutModal close={() => setModal(null)} />}
      {modal?.type === 'voice' && <Modal wide title="" onClose={() => setModal(null)}><VoiceRoom key={modal.roomId} roomId={modal.roomId} room={modal.room} user={currentUser} onLeave={() => setModal(null)} /></Modal>}
      {modal?.type === 'studio' && <StudioModal close={() => setModal(null)} />}
      {role === 'Lecturer' && active === 'overview' && <button className="floating-studio" onClick={() => setModal({ type: 'studio' })}><Radio size={16} /> Go live <span><Plus size={13} /></span></button>}
    </> : authOpen ? <AuthPage initialMode={authMode} onClose={() => setAuthOpen(false)} onAuthenticated={enterDashboard} /> : <LandingPage onAuth={openAuth} />}
  </div>
}

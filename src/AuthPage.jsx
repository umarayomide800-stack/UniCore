import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronDown, Eye, EyeOff,
  GraduationCap, Headphones, LockKeyhole, Mail, MessageCircle, Radio, ShieldCheck,
  Sparkles, UserRound, Users, X,
} from 'lucide-react'
import { getSupabaseClient, isSupabaseConfigured, loadProfile, profileToAccount } from './lib/supabase.js'

const verificationApiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

function emailRedirectUrl() {
  return new URL(import.meta.env.BASE_URL, window.location.origin).toString()
}

async function requestWhatsAppVerification(payload) {
  let response
  try {
    response = await fetch(`${verificationApiBase}/api/whatsapp-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Could not reach the verification service. Please try again.')
  }

  let result = {}
  try {
    result = await response.json()
  } catch {
    if (response.ok) throw new Error('The verification service returned an unexpected response.')
  }

  if (!response.ok) {
    throw new Error(result.error || 'WhatsApp verification failed. Please try again.')
  }
  return result
}

const roles = [
  { id: 'Student', title: 'Student', detail: 'Join classes & campus life', icon: GraduationCap },
  { id: 'Course Rep', title: 'Course Rep', detail: 'Help your class stay in sync', icon: Users, badge: 'Auth code required' },
  { id: 'Lecturer', title: 'Lecturer', detail: 'Teach, connect & broadcast', icon: Radio, badge: 'Admin & broadcast' },
]

const facultyDepartments = {
  'Physical Sciences': ['Computer Science', 'Mathematics', 'Physics', 'Chemistry'],
  'Engineering & Technology': ['Computer Engineering', 'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering'],
  'Social Sciences': ['Economics', 'Political Science', 'Sociology', 'Psychology'],
  'Arts & Humanities': ['English & Literary Studies', 'History', 'Linguistics', 'Performing Arts'],
  'Life Sciences': ['Biochemistry', 'Microbiology', 'Pure & Applied Biology', 'Nursing Sciences'],
}

const lecturerDepartments = Object.values(facultyDepartments).flat()
const referralNames = { TUNDE26: 'Tunde A.', AMINA26: 'Amina B.', FAVOUR26: 'Favour O.' }
const demoAccounts = {
  Student: { identifier: 'tunde.okafor@lautech.edu.ng', password: 'CampusLive26!' },
  'Course Rep': { identifier: 'favour.oladipo@lautech.edu.ng', password: 'CampusLive26!' },
  Lecturer: { identifier: 'kemi.adebayo@lautech.edu.ng', password: 'CampusLive26!' },
}

function getReferralFromUrl() {
  return new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase() || ''
}

function AuthBrandPanel() {
  return <aside className="auth-showcase">
    <a className="auth-brand" href="/" aria-label="CampusLive home"><span><Radio size={20} /></span><b>campus<span>live</span></b></a>
    <div className="auth-showcase-copy"><span className="auth-showcase-kicker"><Sparkles size={13} /> YOUR CAMPUS, CONNECTED</span><h1>Never miss a word from the back row again.</h1><p>Live lectures, real classmates, and every important campus update — all in one place.</p></div>
    <div className="auth-ticker"><div className="auth-ticker-head"><span className="auth-live-pulse" /> LIVE ON CAMPUS <span className="auth-live-now">NOW</span></div><div className="auth-ticker-body"><span className="auth-ticker-icon"><Radio size={17} /></span><span><b>CSC 301 · Data Structures</b><small>Dr. Kemi Adebayo · Lecture Theatre 3</small></span><strong>342 <small>watching</small></strong></div><div className="auth-ticker-wave"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
    <blockquote className="auth-testimonial"><div className="auth-stars">★★★★★</div><p>“I used to miss half the lecture from the back row. Now I can replay the tricky bits and ask questions without shouting across the hall.”</p><footer><span className="auth-testimonial-avatar">AO</span><span><b>Amina O.</b><small>Computer Science · 300 Level</small></span><BadgeCheck size={16} /></footer></blockquote>
    <div className="auth-showcase-foot"><span><ShieldCheck size={13} /> Built for verified campus communities</span><span>LAUTECH · OGBOMOSO</span></div>
    <div className="auth-showcase-orbit auth-orbit-one" /><div className="auth-showcase-orbit auth-orbit-two" />
  </aside>
}

function Field({ label, error, className = '', children, hint }) {
  return <label className={`auth-field ${className}`}>
    <span className="auth-field-label">{label}</span>
    {children}
    {error && <small className="auth-error">{error}</small>}
    {!error && hint && <small className="auth-hint">{hint}</small>}
  </label>
}

function AuthInput({ icon: Icon, className = '', ...props }) {
  return <span className={`auth-input-wrap ${className}`}>{Icon && <Icon size={16} />}<input {...props} /></span>
}

function PasswordInput({ label, value, onChange, error, showStrength = false }) {
  const [visible, setVisible] = useState(false)
  const strength = useMemo(() => {
    let score = 0
    if (value.length >= 8) score++
    if (/[A-Z]/.test(value)) score++
    if (/\d/.test(value)) score++
    if (/[^A-Za-z0-9]/.test(value)) score++
    return { score, label: score < 2 ? 'Weak' : score < 4 ? 'Fair' : 'Strong' }
  }, [value])
  return <Field label={label} error={error} className={showStrength ? 'auth-password-field' : ''}>
    <span className="auth-input-wrap auth-password-wrap"><LockKeyhole size={15} /><input type={visible ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={label === 'Password' ? 'new-password' : 'new-password'} placeholder="At least 8 characters" /><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button></span>
    {showStrength && <span className="auth-strength"><span className="auth-strength-bars">{[0, 1, 2, 3].map(index => <i key={index} className={strength.score > index ? `strength-${strength.label.toLowerCase()}` : ''} />)}</span><small>Password strength: <b className={`strength-text-${strength.label.toLowerCase()}`}>{value ? strength.label : 'Add a password'}</b></small></span>}
  </Field>
}

function StepIndicator({ step }) {
  return <div className="auth-stepper" aria-label={`Sign-up step ${step} of 2`}>
    <div className={`auth-step ${step >= 1 ? 'auth-step-active' : ''}`}><span>{step > 1 ? <Check size={13} /> : '1'}</span><div><b>Account & role</b><small>Personal details</small></div></div>
    <i className={step > 1 ? 'step-line-active' : ''} />
    <div className={`auth-step ${step >= 2 ? 'auth-step-active' : ''}`}><span>2</span><div><b>Academic profile</b><small>Campus details</small></div></div>
  </div>
}

export default function AuthPage({ initialMode = 'Sign in', onClose, onAuthenticated }) {
  const [view, setView] = useState(initialMode === 'Sign up' ? 'signup' : initialMode === 'Reset password' ? 'reset-password' : 'login')
  const [step, setStep] = useState(1)
  const [role, setRole] = useState('Student')
  const [attempted, setAttempted] = useState(false)
  const [errors, setErrors] = useState({})
  const [form, setForm] = useState({
    firstName: '', surname: '', email: '', phone: '', gender: '', password: '',
    confirmPassword: '', matric: '', faculty: '', department: '', level: '',
    repCode: '', title: '', staffId: '', referral: getReferralFromUrl(), terms: false,
  })
  const [photo, setPhoto] = useState('')
  const [photoName, setPhotoName] = useState('')
  const [loginIdentifier, setLoginIdentifier] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginVisible, setLoginVisible] = useState(false)
  const [remember, setRemember] = useState(true)
  const [demoRole, setDemoRole] = useState('Student')
  const [otp, setOtp] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [notice, setNotice] = useState('')
  const [courseDraft, setCourseDraft] = useState('')
  const [courses, setCourses] = useState([])

  const selectedDepartments = role === 'Lecturer' ? lecturerDepartments : facultyDepartments[form.faculty] || []
  const referralName = referralNames[form.referral.toUpperCase()]
  const passwordScore = useMemo(() => {
    const value = form.password
    return [value.length >= 8, /[A-Z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length
  }, [form.password])

  useEffect(() => {
    if (!photo) return undefined
    const url = URL.createObjectURL(photo)
    setPhotoName(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  const updateForm = (key, value) => {
    setForm(current => ({ ...current, [key]: value }))
    if (errors[key]) setErrors(current => ({ ...current, [key]: '' }))
  }
  const changeRole = nextRole => {
    setRole(nextRole)
    setForm(current => ({ ...current, faculty: '', department: '', level: '', repCode: '', title: '', staffId: '' }))
    setErrors({})
  }
  const setViewWithReset = nextView => { setView(nextView); setNotice(''); setErrors({}); setAttempted(false) }

  const validateAccount = () => {
    const next = {}
    if (!form.firstName.trim()) next.firstName = 'Enter your first name.'
    if (!form.surname.trim()) next.surname = 'Enter your surname.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.'
    if (!/^\d{10}$/.test(form.phone.replace(/\D/g, ''))) next.phone = 'Enter 10 digits without the leading 0.'
    if (!form.gender) next.gender = 'Select your gender preference.'
    if (form.password.length < 8) next.password = 'Use at least 8 characters.'
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Your passwords do not match.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const validateAcademic = () => {
    const next = {}
    if (role === 'Lecturer') {
      if (!form.title) next.title = 'Choose your academic title.'
      if (!form.staffId.trim()) next.staffId = 'Enter your staff ID.'
      if (!form.department) next.department = 'Choose your department.'
      if (courses.length === 0) next.courses = 'Add at least one course code.'
    } else {
      if (!/^\d{2}\/\d{2}[A-Z]{2}\d{3}$/.test(form.matric.toUpperCase())) next.matric = 'Use the format 21/52HA045.'
      if (!form.faculty) next.faculty = 'Choose your faculty.'
      if (!form.department) next.department = 'Choose your department.'
      if (!form.level) next.level = 'Select your current level.'
      if (role === 'Course Rep' && !/^[A-Z0-9]{6}$/.test(form.repCode.toUpperCase())) next.repCode = 'Enter the 6-character code from your department admin.'
    }
    if (!form.terms) next.terms = 'Please agree to continue.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submitLogin = async event => {
    event.preventDefault()
    if (!loginIdentifier.trim() || loginPassword.length < 8) {
      setErrors({ login: 'Enter your email address and a password of at least 8 characters.' })
      return
    }
    const demoAccount = demoAccounts[demoRole]
    if (loginIdentifier.trim().toLowerCase() === demoAccount.identifier && loginPassword === demoAccount.password) {
      onAuthenticated?.({ role: demoRole, identifier: loginIdentifier, remember, demo: true })
      return
    }

    setAuthBusy(true)
    setErrors({})
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginIdentifier.trim().toLowerCase(),
        password: loginPassword,
      })
      if (error) throw error
      if (!data.user) throw new Error('Supabase did not return a signed-in user.')

      const profile = await loadProfile(data.user.id)
      onAuthenticated?.(profileToAccount(profile))
    } catch (error) {
      setErrors({ login: error instanceof Error ? error.message : 'Could not sign in. Please try again.' })
    } finally {
      setAuthBusy(false)
    }
  }
  const submitStepOne = event => {
    event.preventDefault()
    setAttempted(true)
    if (validateAccount()) { setStep(2); setAttempted(false); setErrors({}); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  }
  const submitStepTwo = async event => {
    event.preventDefault()
    setAttempted(true)
    if (!validateAcademic()) return
    if (!isSupabaseConfigured) {
      setErrors({ sendOtp: 'Supabase is not configured for account creation yet.' })
      return
    }
    setAuthBusy(true)
    setErrors({})
    try {
      await requestWhatsAppVerification({ action: 'send', phone: `+234${form.phone}` })
      setOtp('')
      setNotice('A WhatsApp verification code has been sent.')
      setView('otp')
      setAttempted(false)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      setErrors({ sendOtp: error instanceof Error ? error.message : 'Could not send a WhatsApp code. Please try again.' })
    } finally {
      setAuthBusy(false)
    }
  }
  const resendOtp = async () => {
    setAuthBusy(true)
    setErrors({})
    setNotice('')
    try {
      await requestWhatsAppVerification({ action: 'send', phone: `+234${form.phone}` })
      setOtp('')
      setNotice('A new WhatsApp verification code has been sent.')
    } catch (error) {
      setErrors({ otp: error instanceof Error ? error.message : 'Could not resend the code. Please try again.' })
    } finally {
      setAuthBusy(false)
    }
  }
  const verifyOtp = async event => {
    event.preventDefault()
    if (!/^\d{6}$/.test(otp)) { setErrors({ otp: 'Enter the 6-digit verification code.' }); return }
    if (!isSupabaseConfigured) {
      setErrors({ otp: 'Supabase is not configured for account creation yet.' })
      return
    }
    setAuthBusy(true)
    setErrors({})
    try {
      const verification = await requestWhatsAppVerification({
        action: 'verify',
        phone: `+234${form.phone}`,
        email: form.email.trim().toLowerCase(),
        code: otp,
      })
      if (!verification.registrationToken) throw new Error('Phone verification succeeded, but Supabase could not prepare account creation.')
      const supabase = getSupabaseClient()

      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: {
          emailRedirectTo: emailRedirectUrl(),
          data: {
            registration_token: verification.registrationToken,
            first_name: form.firstName.trim(),
            surname: form.surname.trim(),
            phone: `+234${form.phone}`,
            gender: form.gender,
            requested_role: role,
            matric: form.matric.trim().toUpperCase(),
            faculty: form.faculty,
            department: form.department,
            level: form.level,
            title: form.title,
            staff_id: form.staffId.trim(),
            referral: form.referral.trim(),
            course_codes: courses,
            terms_accepted: form.terms,
          },
        },
      })
      if (error) throw error
      if (!data.user) throw new Error('Supabase did not return a new user account.')
      if (data.user.identities?.length === 0) {
        throw new Error('This email may already be registered. Try signing in instead.')
      }
      if (data.session) {
        const { error: signOutError } = await supabase.auth.signOut()
        if (signOutError) throw signOutError
        throw new Error('Email confirmations are disabled. Enable them in Supabase Auth before creating accounts.')
      }

      setNotice(`WhatsApp verified. Check ${form.email} for the confirmation link.`)
      setView('email-pending')
    } catch (error) {
      setErrors({ otp: error instanceof Error ? error.message : 'Could not verify the code. Please try again.' })
    } finally {
      setAuthBusy(false)
    }
  }
  const resendConfirmation = async () => {
    setAuthBusy(true)
    setErrors({})
    setNotice('')
    try {
      const { error } = await getSupabaseClient().auth.resend({
        type: 'signup',
        email: form.email.trim().toLowerCase(),
        options: { emailRedirectTo: emailRedirectUrl() },
      })
      if (error) throw error
      setNotice(`A new confirmation email was sent to ${form.email}.`)
    } catch (error) {
      setErrors({ emailPending: error instanceof Error ? error.message : 'Could not resend the confirmation email.' })
    } finally {
      setAuthBusy(false)
    }
  }
  const addCourse = () => {
    const code = courseDraft.trim().toUpperCase().replace(/\s+/g, ' ')
    if (!code || courses.includes(code)) return
    setCourses(current => [...current, code])
    setCourseDraft('')
    setErrors(current => ({ ...current, courses: '' }))
  }
  const fillDemo = nextRole => {
    const account = demoAccounts[nextRole]
    setDemoRole(nextRole)
    setLoginIdentifier(account.identifier)
    setLoginPassword(account.password)
    setErrors({})
  }

  return <main className="auth-page">
    <AuthBrandPanel />
    <section className="auth-form-panel">
      <header className="auth-mobile-header"><a className="auth-brand" href="/" aria-label="CampusLive home"><span><Radio size={19} /></span><b>campus<span>live</span></b></a>{onClose && <button className="auth-back-landing" onClick={onClose}><X size={17} /><span>Back</span></button>}</header>
      <div className="auth-form-content">
        <div className="auth-topline">
          <div className="auth-context"><span className="auth-context-icon"><GraduationCap size={16} /></span><span><b>LAUTECH Ogbomoso</b><small>Secure campus access</small></span></div>
          {(view === 'login' || view === 'signup') && <p>{view === 'login' ? 'New to CampusLive?' : 'Already have an account?'} <button onClick={() => setViewWithReset(view === 'login' ? 'signup' : 'login')}>{view === 'login' ? 'Create account' : 'Log in'}</button></p>}
        </div>

        {view === 'login' && <section className="auth-screen auth-screen-enter">
          <span className="auth-kicker">WELCOME BACK</span><h2>Good to see you again.</h2><p className="auth-intro">Sign in to pick up where your campus community left off.</p>
          <form className="auth-main-form" onSubmit={submitLogin} noValidate>
            <Field label="EMAIL ADDRESS"><AuthInput icon={UserRound} type="email" autoComplete="username" value={loginIdentifier} onChange={event => { setLoginIdentifier(event.target.value); setErrors({}) }} placeholder="you@student.edu.ng" /></Field>
            <Field label="PASSWORD"><span className="auth-input-wrap auth-password-wrap"><LockKeyhole size={15} /><input type={loginVisible ? 'text' : 'password'} autoComplete="current-password" value={loginPassword} onChange={event => { setLoginPassword(event.target.value); setErrors({}) }} placeholder="Enter your password" /><button type="button" aria-label={loginVisible ? 'Hide password' : 'Show password'} onClick={() => setLoginVisible(!loginVisible)}>{loginVisible ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></Field>
            <div className="auth-login-utilities"><label><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} /> Remember me for 30 days</label><button type="button" onClick={() => setViewWithReset('forgot')}>Forgot password?</button></div>
            <p className="auth-device-policy">On a shared device? Turn off “Remember me” and sign out when you’re done.</p>
            {errors.login && <p className="auth-error auth-form-error">{errors.login}</p>}
            <button type="submit" className="auth-primary-button" disabled={authBusy}>{authBusy ? 'Signing in…' : 'Log in to CampusLive'} {!authBusy && <ArrowRight size={16} />}</button>
            <div className="auth-form-divider"><span /> <small>SECURE CAMPUS ACCESS</small> <span /></div>
            <div className="auth-secure-note"><ShieldCheck size={14} /> Your campus identity is protected with secure sign-in.</div>
          </form>
          <div className="auth-demo"><div className="auth-demo-heading"><span>DEMO ACCESS</span><small>Fill a role to preview the app</small></div><div className="auth-demo-buttons">{roles.map(item => <button key={item.id} className={demoRole === item.id ? 'demo-role-active' : ''} onClick={() => fillDemo(item.id)}>Fill {item.title}</button>)}</div></div>
        </section>}

        {view === 'signup' && <section className="auth-screen auth-screen-enter">
          <span className="auth-kicker">YOUR CAMPUS STARTS HERE</span><h2>{step === 1 ? 'Create your account.' : 'Tell us about your campus.'}</h2><p className="auth-intro">{step === 1 ? 'A few details and you’re part of the community.' : 'We’ll tailor your classes, notices, and campus feed.'}</p>
          <StepIndicator step={step} />
          {step === 1 ? <form className="auth-main-form signup-form" onSubmit={submitStepOne} noValidate>
            <div className="auth-role-block"><span className="auth-field-label">I’M JOINING AS</span><div className="auth-role-grid">{roles.map(item => <button type="button" key={item.id} aria-pressed={role === item.id} className={`auth-role-card ${role === item.id ? 'auth-role-selected' : ''}`} onClick={() => changeRole(item.id)}><span className="auth-role-icon"><item.icon size={17} /></span><span className="auth-role-title">{item.title}</span><small>{item.badge || item.detail}</small>{role === item.id && <i className="auth-role-check"><Check size={10} /></i>}</button>)}</div></div>
            <div className="auth-two-col"><Field label="FIRST NAME" error={attempted && errors.firstName}><AuthInput autoComplete="given-name" value={form.firstName} onChange={event => updateForm('firstName', event.target.value)} placeholder="e.g. Oluwaseun" /></Field><Field label="SURNAME" error={attempted && errors.surname}><AuthInput autoComplete="family-name" value={form.surname} onChange={event => updateForm('surname', event.target.value)} placeholder="e.g. Adebayo" /></Field></div>
            <Field label="EMAIL ADDRESS" error={attempted && errors.email}><AuthInput icon={Mail} type="email" autoComplete="email" value={form.email} onChange={event => updateForm('email', event.target.value)} placeholder="you@student.edu.ng" /></Field>
            <Field label="WHATSAPP PHONE NUMBER" error={attempted && errors.phone} hint="Enter 10 digits without the leading 0 so we can send your verification code."><span className="auth-phone-wrap"><span className="auth-country-code"><span>🇳🇬</span> +234</span><input type="tel" inputMode="numeric" autoComplete="tel-national" maxLength="10" value={form.phone} onChange={event => updateForm('phone', event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="801 234 5678" /></span></Field>
            <div className="auth-personal-row"><Field label="GENDER" error={attempted && errors.gender}><span className="auth-select-wrap"><select value={form.gender} onChange={event => updateForm('gender', event.target.value)}><option value="">Select preference</option><option>Male</option><option>Female</option><option>Prefer not to say</option></select><ChevronDown size={15} /></span></Field>
              <Field label="PROFILE PHOTO"><span className="auth-photo-picker"><span className="auth-photo-avatar">{photoName ? <img src={photoName} alt="Profile preview" /> : <b>{`${form.firstName[0] || ''}${form.surname[0] || ''}` || <UserRound size={17} />}</b>}</span><span><b>{photo ? photo.name : 'Add a photo'}</b><small>Optional · JPG or PNG</small></span><input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload profile photo" onChange={event => setPhoto(event.target.files?.[0] || '')} /></span></Field>
            </div>
            <div className="auth-two-col"><PasswordInput label="Password" value={form.password} onChange={event => updateForm('password', event.target.value)} error={attempted && errors.password} showStrength /><PasswordInput label="Confirm password" value={form.confirmPassword} onChange={event => updateForm('confirmPassword', event.target.value)} error={attempted && errors.confirmPassword} /></div>
            <button className="auth-primary-button" type="submit">Continue to academic profile <ArrowRight size={16} /></button>
            <p className="auth-privacy-note"><LockKeyhole size={13} /> Your personal details are only shared with your verified campus.</p>
          </form> : <form className="auth-main-form signup-form" onSubmit={submitStepTwo} noValidate>
            <div className="auth-academic-role"><span className="auth-academic-role-icon">{role === 'Lecturer' ? <Radio size={17} /> : <GraduationCap size={18} />}</span><span><b>{role} profile</b><small>{role === 'Lecturer' ? 'Staff credentials and assigned courses' : 'Student details and programme'}</small></span><button type="button" onClick={() => setStep(1)}>Change</button></div>
            {role === 'Lecturer' ? <>
              <div className="auth-two-col"><Field label="ACADEMIC TITLE" error={attempted && errors.title}><span className="auth-select-wrap"><select value={form.title} onChange={event => updateForm('title', event.target.value)}><option value="">Select title</option>{['Prof.', 'Dr.', 'Engr.', 'Mr.', 'Mrs.', 'Miss'].map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></span></Field><Field label="STAFF ID NUMBER" error={attempted && errors.staffId}><AuthInput value={form.staffId} onChange={event => updateForm('staffId', event.target.value.toUpperCase())} placeholder="STF/CSC/109" /></Field></div>
              <Field label="DEPARTMENT" error={attempted && errors.department}><span className="auth-select-wrap"><select value={form.department} onChange={event => updateForm('department', event.target.value)}><option value="">Select department</option>{lecturerDepartments.map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></span></Field>
              <Field label="ASSIGNED COURSE CODES" error={attempted && errors.courses} hint="Add every course you teach. Press Enter to add a code."><div className="auth-course-entry"><input value={courseDraft} onChange={event => setCourseDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addCourse() } }} placeholder="e.g. CSC 301" /><button type="button" onClick={addCourse}>Add</button></div>{courses.length > 0 && <div className="auth-course-tags">{courses.map(course => <span key={course}>{course}<button type="button" aria-label={`Remove ${course}`} onClick={() => setCourses(current => current.filter(item => item !== course))}><X size={12} /></button></span>)}</div>}</Field>
            </> : <>
              <Field label="MATRICULATION NUMBER" error={attempted && errors.matric} hint="Used to verify your unique student status."><AuthInput value={form.matric} onChange={event => updateForm('matric', event.target.value.toUpperCase().replace(/[^0-9A-Z/]/g, '').slice(0, 10))} placeholder="21/52HA045" /></Field>
              <Field label="FACULTY" error={attempted && errors.faculty}><span className="auth-select-wrap"><select value={form.faculty} onChange={event => { updateForm('faculty', event.target.value); updateForm('department', '') }}><option value="">Choose your faculty</option>{Object.keys(facultyDepartments).map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></span></Field>
              <Field label="DEPARTMENT" error={attempted && errors.department}><span className={`auth-select-wrap ${!form.faculty ? 'auth-select-disabled' : ''}`}><select disabled={!form.faculty} value={form.department} onChange={event => updateForm('department', event.target.value)}><option value="">Choose your department</option>{selectedDepartments.map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></span></Field>
              <Field label="ACADEMIC LEVEL" error={attempted && errors.level}><div className="auth-level-picker">{['100L', '200L', '300L', '400L', '500L'].map(level => <button type="button" key={level} aria-pressed={form.level === level} className={form.level === level ? 'auth-level-selected' : ''} onClick={() => updateForm('level', level)}>{level}</button>)}</div></Field>
              {role === 'Course Rep' && <Field label="COURSE REP AUTHORIZATION CODE" error={attempted && errors.repCode} hint="Get this 6-character code from your department admin."><AuthInput value={form.repCode} onChange={event => updateForm('repCode', event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="e.g. REP301" maxLength={6} /><span className="auth-code-note"><ShieldCheck size={13} /> This confirms you’re an authorized class representative.</span></Field>}
            </>}
            <Field label="REFERRAL CODE (OPTIONAL)" hint="Have a friend’s code? Add it to unlock a welcome reward."><AuthInput value={form.referral} onChange={event => updateForm('referral', event.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="e.g. TUNDE26" />{referralName && <span className="auth-referral-valid"><Check size={13} /> Referred by {referralName} — 20% first-month discount unlocked.</span>}</Field>
            <label className={`auth-terms ${attempted && errors.terms ? 'auth-terms-error' : ''}`}><input type="checkbox" checked={form.terms} onChange={event => updateForm('terms', event.target.checked)} /><span>I agree to the <a href="#terms" onClick={event => event.preventDefault()}>Terms of Service</a> and the <a href="#policy" onClick={event => event.preventDefault()}>Lecture Anti-Screen-Recording Policy</a>.</span></label>{attempted && errors.terms && <small className="auth-error auth-terms-message">{errors.terms}</small>}
            {errors.sendOtp && <p className="auth-error auth-form-error">{errors.sendOtp}</p>}
            <div className="auth-step-actions"><button className="auth-back-button" type="button" onClick={() => { setStep(1); setErrors({}); setAttempted(false) }}><ArrowLeft size={15} /> Back</button><button className="auth-primary-button" type="submit" disabled={authBusy}>{authBusy ? 'Sending code…' : 'Send WhatsApp verification code'} {!authBusy && <ArrowRight size={16} />}</button></div>
          </form>}
        </section>}

        {view === 'otp' && <section className="auth-screen auth-screen-enter auth-otp-screen"><span className="auth-large-icon"><MessageCircle size={23} /></span><span className="auth-kicker">ONE LAST STEP</span><h2>Verify it’s really you.</h2><p className="auth-intro">We sent a 6-digit code to your WhatsApp number ending in <b>{form.phone.slice(-4) || '••••'}</b>.</p><form className="auth-main-form" onSubmit={verifyOtp} noValidate><Field label="6-DIGIT VERIFICATION CODE" error={errors.otp}><input className="auth-otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={event => { setOtp(event.target.value.replace(/\D/g, '').slice(0, 6)); setErrors({}) }} placeholder="• • • • • •" /></Field><button className="auth-primary-button" type="submit" disabled={authBusy}>{authBusy ? 'Creating account…' : 'Verify & create account'} {!authBusy && <ArrowRight size={16} />}</button><p className="auth-resend">Didn’t get a code? <button type="button" disabled={authBusy} onClick={resendOtp}>{authBusy ? 'Sending…' : 'Resend code'}</button></p>{notice && <p className="auth-inline-success"><Check size={13} /> {notice}</p>}<button className="auth-inline-back" type="button" onClick={() => setView('signup')}><ArrowLeft size={14} /> Back to academic profile</button></form></section>}

        {view === 'email-pending' && <section className="auth-screen auth-screen-enter auth-otp-screen"><span className="auth-large-icon"><Mail size={23} /></span><span className="auth-kicker">EMAIL CONFIRMATION</span><h2>Check your inbox.</h2><p className="auth-intro">Your WhatsApp number is verified. Click the confirmation link we sent to <b>{form.email}</b> to activate your account.</p>{role !== 'Student' && <p className="auth-intro">Your {role} access request will remain pending admin approval; you’ll have Student access until it is approved.</p>}<div className="auth-main-form">{errors.emailPending && <p className="auth-error auth-form-error">{errors.emailPending}</p>}<button type="button" className="auth-primary-button" disabled={authBusy} onClick={resendConfirmation}>{authBusy ? 'Sending…' : 'Resend confirmation email'} {!authBusy && <ArrowRight size={16} />}</button>{notice && <p className="auth-inline-success"><Check size={13} /> {notice}</p>}<button className="auth-inline-back" type="button" onClick={() => { setLoginIdentifier(form.email); setViewWithReset('login') }}><ArrowLeft size={14} /> Back to sign in</button></div></section>}

        {view === 'forgot' && <section className="auth-screen auth-screen-enter auth-forgot-screen"><span className="auth-large-icon"><LockKeyhole size={22} /></span><span className="auth-kicker">ACCOUNT RECOVERY</span><h2>{resetSent ? 'Check your inbox.' : 'Forgot your password?'}</h2><p className="auth-intro">{resetSent ? 'If an account exists for this address, a reset link is on its way.' : 'Enter the email address linked to your campus account and we’ll send a reset link.'}</p>{!resetSent && <form className="auth-main-form" onSubmit={event => { event.preventDefault(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail)) { setErrors({ forgot: 'Enter a valid university email address.' }); return } setErrors({}); setResetSent(true) }} noValidate><Field label="UNIVERSITY EMAIL" error={errors.forgot}><AuthInput icon={Mail} type="email" autoComplete="email" value={forgotEmail} onChange={event => { setForgotEmail(event.target.value); setErrors({}) }} placeholder="you@student.edu.ng" /></Field><button className="auth-primary-button" type="submit">Send reset link <ArrowRight size={16} /></button></form>}<button className="auth-inline-back" type="button" onClick={() => { setResetSent(false); setView('login') }}><ArrowLeft size={14} /> Back to log in</button></section>}

        <footer className="auth-footer"><span><LockKeyhole size={12} /> Secure access for the LAUTECH community</span><a href="#help" onClick={event => event.preventDefault()}>Need help?</a></footer>
      </div>
    </section>
  </main>
}

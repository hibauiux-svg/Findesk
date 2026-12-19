import type { UI } from '../design/Interactive'

/* Voice for the FinDesk Agent: speak a question (the browser's speech recognition fills the box as you
   talk and sends it when you stop), and hear the answer read out when you asked by voice. */

interface Result { isFinal: boolean; 0: { transcript: string } }
interface RecEvent { resultIndex: number; results: ArrayLike<Result> }
interface SpeechRec {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number
  start(): void; stop(): void; abort(): void
  onresult: ((e: RecEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}
type RecCtor = new () => SpeechRec

const W = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }
export const canListen = () => !!(W.SpeechRecognition ?? W.webkitSpeechRecognition)

/** Which field is listening right now ('' when none); screens draw the mic as live from this. */
export const LISTENING = '__voice-listening'

let current: SpeechRec | null = null
let askedByVoice = false

const MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone is blocked — allow it in the browser’s address bar, then tap the mic again',
  'service-not-allowed': 'Microphone is blocked — allow it in the browser’s address bar, then tap the mic again',
  'audio-capture': 'No microphone found — plug one in or type your question',
  'no-speech': 'I didn’t hear anything — tap the mic and speak',
  network: 'Voice needs an internet connection — type your question instead',
  'language-not-supported': 'Voice isn’t available in this browser — type your question instead',
}

/** Tap once to talk, tap again to stop. What you say appears in the box and is sent when you finish. */
export function toggleListening(ui: UI, inputId: string, onDone: (text: string) => void) {
  if (current) { current.stop(); return }
  const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition
  if (!Rec) { ui.toast('Voice input works in Chrome, Edge and Safari — type your question instead'); ui.focus(inputId); return }
  stopSpeaking()
  const rec = new Rec()
  rec.lang = 'en-IN'
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1
  let heard = ''
  let failed = false
  rec.onstart = () => { ui.setValue(LISTENING, inputId); ui.setValue(inputId, '') }
  rec.onresult = (e) => {
    heard = Array.from(e.results).map((r) => r[0].transcript).join('').trim()
    ui.setValue(inputId, heard)
  }
  rec.onerror = (e) => {
    if (e.error === 'aborted') return
    failed = true
    ui.toast(MESSAGES[e.error] ?? 'Couldn’t hear that — try again or type it')
  }
  rec.onend = () => {
    current = null
    ui.setValue(LISTENING, '')
    if (heard && !failed) { askedByVoice = true; onDone(heard) }
    else if (!heard && !failed) ui.toast('I didn’t hear anything — tap the mic and speak')
  }
  current = rec
  try { rec.start() } catch { current = null; ui.setValue(LISTENING, ''); ui.toast('Couldn’t start the microphone — try again') }
}

/** True once per question that came by voice, so only that reply is read out. */
export function takeVoiceFlag() { const v = askedByVoice; askedByVoice = false; return v }

/** Reads a reply aloud (only its words; charts stay on screen). */
export function speak(text: string) {
  const synth = window.speechSynthesis
  if (!synth) return
  synth.cancel()
  const clean = text.replace(/[•✓]/g, '').replace(/[^.]*\b(Click|Point at)\b[^.]*\.?/g, '')
    .replace(/₹\s?(\d[\d,]*(?:\.\d+)?)\s?L\b/g, '$1 lakh rupees').replace(/₹\s?(\d[\d,]*(?:\.\d+)?)/g, '$1 rupees')
    .replace(/\s*\n+\s*/g, '. ').replace(/\.\s*\./g, '.').trim()
  const u = new SpeechSynthesisUtterance(clean.slice(0, 600))
  u.lang = 'en-IN'
  u.rate = 1.02
  const voice = synth.getVoices().find((v) => v.lang === 'en-IN') ?? synth.getVoices().find((v) => v.lang.startsWith('en'))
  if (voice) u.voice = voice
  synth.speak(u)
}
export function stopSpeaking() { window.speechSynthesis?.cancel() }

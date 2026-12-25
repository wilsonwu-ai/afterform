import { initializeApp } from 'firebase/app'
import { getFirestore, doc, writeBatch, getDoc, setDoc, Bytes } from 'firebase/firestore/lite'
import config from './firebase-web.json'
import { validate } from './look.js'

const db = getFirestore(initializeApp(config))
const random = (n) => crypto.getRandomValues(new Uint8Array(n))
const hex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('')
const slot = 'afterform.v1.'
const record = (id) => doc(db, 'looks', id)
const aes = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
export function saved() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(slot))
    .flatMap((k) => {
      try {
        return [JSON.parse(localStorage.getItem(k))]
      } catch {
        return []
      }
    })
    .sort((a, b) => b.date - a.date)
}
export async function storeLook(input, name, kind, present = false) {
  const data = new TextEncoder().encode(JSON.stringify(input))
  if (data.byteLength > 849980) throw Error('Please use a smaller print or portrait.')
  const key = random(32),
    iv = random(12),
    id = hex(random(24)),
    revoke = hex(random(24))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key), data)
  const entry = { name, kind, present, id, key: hex(key), revoke, date: Date.now() }
  const batch = writeBatch(db)
  batch.set(record(id), {
    box: Bytes.fromUint8Array(new Uint8Array(ciphertext)),
    iv: Bytes.fromUint8Array(iv),
  })
  batch.set(doc(db, 'controls', id), { revoke })
  localStorage.setItem(slot + id, JSON.stringify(entry))
  try {
    await batch.commit()
  } catch (e) {
    localStorage.removeItem(slot + id)
    throw e
  }
  return entry
}
export async function openLook({ id, key }) {
  if (!/^[a-f0-9]{48}$/.test(id) || !/^[a-f0-9]{64}$/.test(key)) throw Error('Incomplete link.')
  const { box, iv } = (await getDoc(record(id))).data()
  const raw = Uint8Array.from(key.match(/../g), (x) => parseInt(x, 16))
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.toUint8Array() },
    await aes(raw),
    box.toUint8Array(),
  )
  return validate(JSON.parse(new TextDecoder().decode(plain)))
}
export async function erase({ id, revoke }) {
  await setDoc(record(id), { revoked: revoke })
  localStorage.removeItem(slot + id)
}
export function shareLink({ id, key, present }) {
  const options = new URLSearchParams()
  if (present) options.set('present', '1')
  if (present && typeof present === 'object') {
    options.set('layout', present.layout)
    options.set('shot', present.shot)
    if (present.turn) options.set('turn', '1')
  }
  return (
    location.origin +
    location.pathname +
    '#stylist?look=' +
    id +
    '.' +
    key +
    (present ? '&' + options.toString() : '')
  )
}

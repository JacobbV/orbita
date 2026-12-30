// Conversa com o Firebase: conta do Google, jogo salvo, perfil que os amigos veem e amizades.
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, deleteUser, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, reauthenticateWithPopup, signOut, type User } from 'firebase/auth'
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore/lite'

/** Dados públicos do projeto. Quem protege são as regras em `firebase/firestore.rules`. */
const app = initializeApp({
  apiKey: 'AIzaSyABnHcTcK02m0toshfmhU2OfmrNNDrCDRA',
  authDomain: 'orbita-gp.firebaseapp.com',
  projectId: 'orbita-gp',
  storageBucket: 'orbita-gp.firebasestorage.app',
  messagingSenderId: '458166197114',
  appId: '1:458166197114:web:892d16acaa4f3f032894c3',
})
const auth = getAuth(app)
auth.languageCode = 'pt-BR'
const banco = getFirestore(app)

/** O que os amigos veem. Nada de e-mail nem nome da conta do Google. */
export interface Piloto {
  codigo: string
  nome: string
  numero: number
  cor: number
  pontos: number
  corridas: number
  vitorias: number
  podios: number
  titulos: number
  /** Melhor volta de cada pista, em segundos. */
  voltas: Record<string, number>
}
export interface Salvo { versao: number; pontos: number; dados: string }
export interface Amizade { id: string; uid: string; aceita: boolean; pediuEu: boolean; piloto: Piloto }

const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const novoCodigo = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => LETRAS[n % LETRAS.length]).join('')
export const idDaAmizade = (a: string, b: string) => [a, b].sort().join('_')

export const aoMudarConta = (f: (uid: string | null) => void) => onAuthStateChanged(auth, (u: User | null) => f(u?.uid ?? null))
const eu = () => {
  if (!auth.currentUser) throw new Error('sem conta')
  return auth.currentUser.uid
}
export async function entrar() {
  await signInWithPopup(auth, new GoogleAuthProvider().setCustomParameters({ prompt: 'select_account' }) as GoogleAuthProvider)
}
export const sair = () => signOut(auth)

export async function lerSalvo(): Promise<Salvo | null> {
  const d = await getDoc(doc(banco, 'salvos', eu()))
  return d.exists() ? (d.data() as Salvo) : null
}
/** Só grava se ninguém gravou antes por outro aparelho. Devolve falso quando a versão já mudou. */
export const gravarSalvo = (s: Salvo) =>
  runTransaction(banco, async (t) => {
    const onde = doc(banco, 'salvos', eu())
    const atual = await t.get(onde)
    if ((atual.exists() ? (atual.data() as Salvo).versao : 0) !== s.versao - 1) return false
    t.set(onde, { ...s, quando: serverTimestamp() })
    return true
  })

/** Atualiza o perfil público. Na primeira vez, cria também o código de amigo. */
export async function publicar(p: Omit<Piloto, 'codigo'>): Promise<string> {
  const onde = doc(banco, 'pilotos', eu())
  const atual = await getDoc(onde)
  if (atual.exists()) {
    const { codigo } = atual.data() as Piloto
    await setDoc(onde, { ...p, codigo })
    return codigo
  }
  for (let tentativa = 0; ; tentativa++) {
    const codigo = novoCodigo()
    const lote = writeBatch(banco)
    lote.set(doc(banco, 'codigos', codigo), { uid: eu() })
    lote.set(onde, { ...p, codigo })
    try {
      await lote.commit()
      return codigo
    } catch (e) {
      // Código repetido é raríssimo: sorteia outro
      if (tentativa >= 2) throw e
    }
  }
}

export async function pedirAmizade(codigo: string): Promise<'pedido' | 'aceita' | 'não achei' | 'você' | 'já existe'> {
  const c = await getDoc(doc(banco, 'codigos', codigo))
  if (!c.exists()) return 'não achei'
  const { uid } = c.data() as { uid: string }
  if (uid === eu()) return 'você'
  const onde = doc(banco, 'amizades', idDaAmizade(uid, eu()))
  const minhas = await getDocs(query(collection(banco, 'amizades'), where('membros', 'array-contains', eu())))
  const antes = minhas.docs.find((d) => d.id === onde.id)
  if (antes) {
    const a = antes.data() as { de: string; aceita: boolean }
    if (a.aceita || a.de === eu()) return 'já existe'
    await updateDoc(onde, { aceita: true })
    return 'aceita'
  }
  await setDoc(onde, { membros: [uid, eu()].sort(), de: eu(), aceita: false })
  return 'pedido'
}
export const aceitar = (id: string) => updateDoc(doc(banco, 'amizades', id), { aceita: true })
export const desfazer = (id: string) => deleteDoc(doc(banco, 'amizades', id))

export async function lerAmigos(): Promise<Amizade[]> {
  const minhas = await getDocs(query(collection(banco, 'amizades'), where('membros', 'array-contains', eu())))
  const lista = await Promise.all(minhas.docs.map(async (d) => {
    const a = d.data() as { membros: string[]; de: string; aceita: boolean }
    const uid = a.membros.find((m) => m !== eu())!
    const p = await getDoc(doc(banco, 'pilotos', uid))
    return p.exists() ? { id: d.id, uid, aceita: a.aceita, pediuEu: a.de === eu(), piloto: p.data() as Piloto } : null
  }))
  return lista.filter((a) => a !== null)
}

/** Apaga tudo o que é da pessoa e a própria conta. */
export async function apagarConta() {
  // O Google pede para confirmar quem é antes; vem primeiro, para não apagar pela metade
  if (auth.currentUser && !emulado) await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider())
  const piloto = await getDoc(doc(banco, 'pilotos', eu()))
  const minhas = await getDocs(query(collection(banco, 'amizades'), where('membros', 'array-contains', eu())))
  const lote = writeBatch(banco)
  minhas.docs.forEach((d) => lote.delete(d.ref))
  if (piloto.exists()) lote.delete(doc(banco, 'codigos', (piloto.data() as Piloto).codigo))
  lote.delete(doc(banco, 'pilotos', eu()))
  lote.delete(doc(banco, 'salvos', eu()))
  await lote.commit()
  if (auth.currentUser) await deleteUser(auth.currentUser)
}

/** Nos testes, tudo fala com o emulador do Firebase desta máquina. */
let emulado = false
export function usarEmulador() {
  emulado = true
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(banco, '127.0.0.1', 8080)
  return { entrarComo: (quem: string) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: quem, email: `${quem}@exemplo.test`, email_verified: true }))) }
}

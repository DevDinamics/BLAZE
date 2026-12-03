import { Injectable, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import {
  Auth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, user, GoogleAuthProvider, signInWithPopup,
  sendEmailVerification
} from '@angular/fire/auth';
import {
  Firestore, doc, setDoc, getDoc, updateDoc,
  collection, query, where, getDocs, serverTimestamp
} from '@angular/fire/firestore';
import { of, switchMap, catchError, from } from 'rxjs';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

  // Observable: quién está conectado
  user$ = user(this.auth);

  // Observable: datos completos del usuario (incluyendo rol)
  perfilCompleto$ = this.user$.pipe(
    switchMap(usuario => {
      if (!usuario) return of(null);
      const docRef = doc(this.firestore, `usuarios/${usuario.uid}`);
      return from(
        runInInjectionContext(this.injector, () => getDoc(docRef))
      ).pipe(
        switchMap(snapshot => of(snapshot.exists() ? snapshot.data() : null)),
        catchError(err => {
          console.error('Error leyendo perfilCompleto$:', err);
          return of(null);
        })
      );
    })
  );

  // ==========================================
  // 1. VALIDAR CÓDIGO DE INVITACIÓN (COACH)
  // ==========================================
  async validarCodigoInvitacion(codigo: string): Promise<boolean> {
    const codigoLimpio = (codigo || '').trim().toUpperCase();
    if (!codigoLimpio) return false;

    try {
      const invitacionesRef = collection(this.firestore, 'invitaciones');
      const q = query(
        invitacionesRef,
        where('codigo', '==', codigoLimpio),
        where('activo', '==', true)
      );
      const querySnapshot = await runInInjectionContext(this.injector, () => getDocs(q));
      return !querySnapshot.empty;
    } catch (error) {
      console.error('Error validando código:', error);
      return false;
    }
  }

  // ==========================================
  // 2. REGISTRO (EMAIL / CONTRASEÑA)
  // ==========================================
  async registrar(email: string, pass: string, nombre: string) {
    const credencial = await createUserWithEmailAndPassword(this.auth, email.trim(), pass);
    const uid = credencial.user.uid;

    // Creamos primero el documento en Firestore antes de que los guards reaccionen
    const userRef = doc(this.firestore, 'usuarios', uid);
    await runInInjectionContext(this.injector, () =>
      setDoc(userRef, {
        uid,
        email: email.trim(),
        nombre: (nombre || 'Usuario').trim(),
        rol: 'pendiente',
        onboardingComplete: false,
        fechaRegistro: serverTimestamp(),
        foto: this.avatarFallback,
        licenciaUsada: 'N/A',
        enLinea: true,
        ultimaConexion: serverTimestamp()
      })
    );

    // Enviamos correo de verificación
    await sendEmailVerification(credencial.user);

    return uid;
  }

  // ==========================================
  // 3. LOGIN TRADICIONAL (EMAIL / CONTRASEÑA)
  // ==========================================
  async login(email: string, pass: string) {
    const credencial = await signInWithEmailAndPassword(this.auth, email.trim(), pass);
    return credencial.user;
  }

  // ==========================================
  // 4. LOGIN CON GOOGLE (popup)
  // ==========================================
  async loginConGoogle() {
    const provider = new GoogleAuthProvider();
    provider.addScope('profile');
    provider.addScope('email');

    const credencial = await signInWithPopup(this.auth, provider);
    const firebaseUser = credencial.user;

    const userRef = doc(this.firestore, `usuarios/${firebaseUser.uid}`);
    const userSnap = await runInInjectionContext(this.injector, () => getDoc(userRef));

    if (!userSnap.exists()) {
      await runInInjectionContext(this.injector, () =>
        setDoc(userRef, {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          nombre: firebaseUser.displayName || 'Nuevo Atleta',
          foto: normalizarAvatarUrl(firebaseUser.photoURL, this.avatarFallback),
          rol: 'pendiente',
          onboardingComplete: false,
          xpTotal: 0,
          fechaRegistro: serverTimestamp(),
          licenciaUsada: 'Google OAuth',
          enLinea: true,
          ultimaConexion: serverTimestamp()
        })
      );
    }

    return firebaseUser;
  }

  // Compatibilidad con login.page.ts
  async manejarResultadoGoogle(): Promise<boolean> {
    return false;
  }

  // ==========================================
  // 5. LOGOUT (Apaga presencia antes de cerrar sesión)
  // ==========================================
  async logout() {
    const uid = this.auth.currentUser?.uid;
    if (uid) {
      try {
        const userRef = doc(this.firestore, 'usuarios', uid);
        await runInInjectionContext(this.injector, () =>
          updateDoc(userRef, {
            enLinea: false,
            ultimaConexion: serverTimestamp()
          })
        );
      } catch {
        // Si el documento no existe aún, continuamos con el signOut
      }
    }
    return signOut(this.auth);
  }
}
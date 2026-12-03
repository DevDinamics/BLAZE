import { Injectable, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { Firestore, doc, updateDoc, serverTimestamp } from '@angular/fire/firestore';
import { AuthService } from './auth';

@Injectable({ providedIn: 'root' })
export class PresenceService {
  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);
  private authService = inject(AuthService);

  private uidActual: string | null = null;
  private heartbeatTimer?: ReturnType<typeof setInterval>;
  private listenersActivos = false;

  iniciarRastreo() {
    if (this.listenersActivos) return;
    this.listenersActivos = true;

    this.authService.user$.subscribe(user => {
      if (user?.uid) {
        this.uidActual = user.uid;
        this.marcarEstado(true);
        this.iniciarHeartbeat();
      } else {
        this.detenerHeartbeat();
        this.uidActual = null;
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!this.uidActual) return;
      this.marcarEstado(document.visibilityState === 'visible');
    });

    window.addEventListener('focus', () => {
      if (this.uidActual) this.marcarEstado(true);
    });

    window.addEventListener('pagehide', () => {
      if (this.uidActual) this.marcarEstado(false);
    });
  }

  private iniciarHeartbeat() {
    this.detenerHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.uidActual && document.visibilityState === 'visible') {
        this.marcarEstado(true);
      }
    }, 25000);
  }

  private detenerHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = undefined;
    }
  }

  async marcarEstado(activo: boolean) {
    if (!this.uidActual) return;
    try {
      const ref = doc(this.firestore, 'usuarios', this.uidActual);
      await runInInjectionContext(this.injector, () =>
        updateDoc(ref, {
          enLinea: activo,
          ultimaConexion: serverTimestamp()
        })
      );
    } catch (err) {
      console.error('PresenceService error:', err);
    }
  }
}
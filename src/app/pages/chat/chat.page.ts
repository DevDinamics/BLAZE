import { Component, OnDestroy, EnvironmentInjector, inject, NgZone, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonToolbar, IonIcon, NavController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronForwardOutline, chatbubblesOutline, chatbubbleOutline,
  arrowForwardOutline, timeOutline, shieldCheckmarkOutline, fitnessOutline
} from 'ionicons/icons';

import { AuthService } from 'src/app/services/auth';
import { normalizarAvatarUrl, estaEnLinea, textoEstadoConexion } from 'src/app/utils/avatar.util';
import { Firestore, doc, onSnapshot, Unsubscribe } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-chat',
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonToolbar, IonIcon, CommonModule, FormsModule]
})
export class ChatPage implements OnDestroy {

  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);
  private ngZone = inject(NgZone);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

  cargando = true;
  miUid: string | null = null;
  miCoach: any = null;
  mensajesSinLeer = 0;
  ultimoMensaje = '';

  private suscripcionAuth?: Subscription;
  private unsubAlumno?: Unsubscribe;
  private unsubCoach?: Unsubscribe;
  private unsubChat?: Unsubscribe;
  private intervaloPresencia?: ReturnType<typeof setInterval>;
  private coachCargadoId: string | null = null;

  consultasRapidas = [
    {
      titulo: 'Duda sobre mi rutina',
      subtitulo: 'Ajuste de series, pesos o ejercicios',
      mensaje: 'Hola Coach, tengo una duda con un ejercicio de mi rutina actual.'
    },
    {
      titulo: 'Plan de alimentación',
      subtitulo: 'Sustitución de alimentos o porciones',
      mensaje: 'Hola Coach, ¿podemos revisar una opción de cambio en mi dieta?'
    },
    {
      titulo: 'Molestia o fatiga',
      subtitulo: 'Reportar sobrecarga o recuperación',
      mensaje: 'Hola Coach, te comento cómo me sentí en el último entrenamiento.'
    },
    {
      titulo: 'Revisión de progreso',
      subtitulo: 'Medidas, peso o siguiente objetivo',
      mensaje: 'Hola Coach, me gustaría revisar mis avances de esta semana.'
    }
  ];

  constructor(
    private authService: AuthService,
    private navCtrl: NavController
  ) {
    addIcons({
      chevronForwardOutline, chatbubblesOutline, chatbubbleOutline,
      arrowForwardOutline, timeOutline, shieldCheckmarkOutline, fitnessOutline
    });
  }

  ionViewWillEnter() {
    this.limpiarListeners();
    this.suscripcionAuth = this.authService.user$.subscribe(user => {
      if (user) {
        this.miUid = user.uid;
        this.escucharMiCoachEnTiempoReal(user.uid);
        this.intervaloPresencia = setInterval(() => {
          this.ngZone.run(() => {
            if (this.miCoach) {
              this.miCoach = {
                ...this.miCoach,
                online: estaEnLinea(this.miCoach),
                estadoTexto: textoEstadoConexion(this.miCoach)
              };
            }
          });
        }, 30000);
      } else {
        this.cargando = false;
      }
    });
  }

  ionViewWillLeave() {
    this.limpiarListeners();
  }

  ngOnDestroy() {
    this.limpiarListeners();
  }

  private limpiarListeners() {
    this.suscripcionAuth?.unsubscribe();
    this.suscripcionAuth = undefined;
    this.unsubAlumno?.();
    this.unsubAlumno = undefined;
    this.unsubCoach?.();
    this.unsubCoach = undefined;
    this.unsubChat?.();
    this.unsubChat = undefined;
    this.coachCargadoId = null;
    if (this.intervaloPresencia) {
      clearInterval(this.intervaloPresencia);
      this.intervaloPresencia = undefined;
    }
  }

  onImgError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
  }

  private escucharMiCoachEnTiempoReal(alumnoUid: string) {
    this.cargando = true;
    const alumnoRef = doc(this.firestore, `usuarios/${alumnoUid}`);

    this.unsubAlumno = runInInjectionContext(this.injector, () =>
      onSnapshot(
        alumnoRef,
        (alumnoSnap) => {
          this.ngZone.run(() => {
            if (!alumnoSnap.exists()) {
              this.miCoach = null;
              this.cargando = false;
              return;
            }

            const data = alumnoSnap.data();
            const coachId = data['equipoId'] ? data['coachId'] : null;

            if (!coachId) {
              this.unsubCoach?.();
              this.unsubChat?.();
              this.coachCargadoId = null;
              this.miCoach = null;
              this.mensajesSinLeer = 0;
              this.ultimoMensaje = '';
              this.cargando = false;
              return;
            }

            if (this.coachCargadoId !== coachId) {
              this.coachCargadoId = coachId;
              this.suscribirDatosCoach(coachId);
              this.suscribirEstadoSala(alumnoUid, coachId);
            }
          });
        },
        (error) => {
          console.error('Error escuchando datos del alumno:', error);
          this.cargando = false;
        }
      )
    );
  }

  private suscribirDatosCoach(coachId: string) {
    this.unsubCoach?.();
    const coachRef = doc(this.firestore, `usuarios/${coachId}`);

    this.unsubCoach = runInInjectionContext(this.injector, () =>
      onSnapshot(
        coachRef,
        (coachSnap) => {
          this.ngZone.run(() => {
            if (coachSnap.exists()) {
              const raw = coachSnap.data();
              this.miCoach = {
                id: coachId,
                uid: coachId,
                ...raw,
                foto: normalizarAvatarUrl(raw['foto'], this.avatarFallback),
                online: estaEnLinea(raw),
                estadoTexto: textoEstadoConexion(raw)
              };
            } else {
              this.miCoach = null;
            }
            this.cargando = false;
          });
        },
        (err) => {
          console.error('Error escuchando coach:', err);
          this.cargando = false;
        }
      )
    );
  }

  private suscribirEstadoSala(alumnoUid: string, coachId: string) {
    this.unsubChat?.();
    const chatId = [alumnoUid, coachId].sort().join('_');
    const chatRef = doc(this.firestore, `chats/${chatId}`);

    this.unsubChat = runInInjectionContext(this.injector, () =>
      onSnapshot(chatRef, (snap) => {
        this.ngZone.run(() => {
          if (snap.exists()) {
            const data = snap.data();
            this.mensajesSinLeer = Number(data[`noLeidos_${alumnoUid}`] || 0);
            this.ultimoMensaje = data['ultimoMensaje'] || '';
          } else {
            this.mensajesSinLeer = 0;
            this.ultimoMensaje = '';
          }
        });
      })
    );
  }

  abrirChat() {
    if (this.miCoach) {
      this.navCtrl.navigateForward(['/sala-chat'], {
        state: { contacto: this.miCoach }
      });
    }
  }

  abrirChatConTema(mensajeInicial: string) {
    if (this.miCoach) {
      this.navCtrl.navigateForward(['/sala-chat'], {
        state: {
          contacto: this.miCoach,
          mensajeInicial
        }
      });
    }
  }
}
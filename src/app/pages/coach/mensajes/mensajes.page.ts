import { Component, OnDestroy, EnvironmentInjector, inject, NgZone, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import {
  IonHeader, IonToolbar, IonContent, IonIcon, NavController
} from '@ionic/angular/standalone';

import {
  Firestore, collection, query, where, onSnapshot, Unsubscribe
} from '@angular/fire/firestore';

import { AuthService } from 'src/app/services/auth';
import { normalizarAvatarUrl, estaEnLinea, textoEstadoConexion } from 'src/app/utils/avatar.util';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, searchOutline, closeOutline,
  checkmarkDoneOutline, chatbubbleEllipsesOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-mensajes',
  templateUrl: './mensajes.page.html',
  styleUrls: ['./mensajes.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonContent, IonIcon
  ]
})
export class MensajesPage implements OnDestroy {

  private firestore = inject(Firestore);
  private ngZone = inject(NgZone);
  private injector = inject(EnvironmentInjector);
  private authService = inject(AuthService);
  private navCtrl = inject(NavController);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

  uidCoach: string | null = null;
  cargando = true;
  busqueda = '';
  filtro: 'todos' | 'no_leidos' = 'todos';

  alumnos: any[] = [];
  mensajesSinLeer = 0;

  private chatsPorAlumno: Record<string, {
    sinLeer: number;
    ultimoMensaje: string;
    fechaMs: number;
    horaTexto: string;
    escribiendo: boolean;
  }> = {};

  private authSub?: Subscription;
  private unsubAlumnos?: Unsubscribe;
  private unsubChats?: Unsubscribe;
  private intervaloPresencia?: ReturnType<typeof setInterval>;

  constructor() {
    addIcons({
      arrowBackOutline, searchOutline, closeOutline,
      checkmarkDoneOutline, chatbubbleEllipsesOutline
    });
  }

  ionViewWillEnter() {
    this.limpiarListeners();
    this.authSub = this.authService.user$.subscribe(user => {
      if (user) {
        this.uidCoach = user.uid;
        this.escucharAlumnosActivos();
        this.escucharChats();

        // Refresca el estado "En línea / Hace X min" cada 30s
        this.intervaloPresencia = setInterval(() => {
          this.ngZone.run(() => this.refrescarPresenciaLocal());
        }, 30000);
      } else {
        this.navCtrl.navigateRoot('/login');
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
    this.authSub?.unsubscribe();
    this.authSub = undefined;
    this.unsubAlumnos?.();
    this.unsubAlumnos = undefined;
    this.unsubChats?.();
    this.unsubChats = undefined;
    if (this.intervaloPresencia) {
      clearInterval(this.intervaloPresencia);
      this.intervaloPresencia = undefined;
    }
  }

  get conversacionesFiltradas(): any[] {
    let lista = this.alumnos;

    if (this.filtro === 'no_leidos') {
      lista = lista.filter(a => a.sinLeer > 0);
    }

    const q = this.busqueda.trim().toLowerCase();
    if (!q) return lista;

    return lista.filter(a =>
      (a.nombreCompleto || '').toLowerCase().includes(q) ||
      (a.ultimoMensaje || '').toLowerCase().includes(q)
    );
  }

  onImgError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
  }

  private refrescarPresenciaLocal() {
    if (!this.alumnos.length) return;
    this.alumnos = this.alumnos.map(a => ({
      ...a,
      online: estaEnLinea(a),
      estadoTexto: textoEstadoConexion(a)
    }));
  }

  private formatearHoraChat(fecha: Date): string {
    const hoy = new Date();
    const esHoy =
      fecha.getDate() === hoy.getDate() &&
      fecha.getMonth() === hoy.getMonth() &&
      fecha.getFullYear() === hoy.getFullYear();

    if (esHoy) {
      return fecha.toLocaleTimeString('es-MX', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }).toLowerCase();
    }
    return fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  }

  private escucharAlumnosActivos() {
    if (!this.uidCoach) return;
    this.cargando = true;

    const q = query(
      collection(this.firestore, 'usuarios'),
      where('coachId', '==', this.uidCoach)
    );

    this.unsubAlumnos = runInInjectionContext(this.injector, () =>
      onSnapshot(
        q,
        (snapshot) => {
          this.ngZone.run(() => {
            const activos = snapshot.docs
              .map(d => {
                const data = d.data();
                return {
                  id: d.id,
                  uid: data['uid'] || d.id,
                  ...data,
                  nombreCompleto: `${data['nombre'] || 'Atleta'} ${data['apellido'] || ''}`.trim(),
                  foto: normalizarAvatarUrl(data['foto'], this.avatarFallback),
                  online: estaEnLinea(data),
                  estadoTexto: textoEstadoConexion(data)
                };
              })
              .filter((u: any) =>
                (u.rol === 'alumno' || u.rol === 'atleta') &&
                Boolean(u.equipoId) &&
                u.eliminado !== true
              );

            this.alumnos = activos;
            this.fusionarChats();
            this.cargando = false;
          });
        },
        (err) => {
          console.error('Error cargando alumnos en mensajes:', err);
          this.cargando = false;
        }
      )
    );
  }

  private escucharChats() {
    if (!this.uidCoach) return;

    const q = query(
      collection(this.firestore, 'chats'),
      where('participantes', 'array-contains', this.uidCoach)
    );

    this.unsubChats = runInInjectionContext(this.injector, () =>
      onSnapshot(
        q,
        (snapshot) => {
          this.ngZone.run(() => {
            let totalSinLeer = 0;
            const mapa: Record<string, {
              sinLeer: number;
              ultimoMensaje: string;
              fechaMs: number;
              horaTexto: string;
              escribiendo: boolean;
            }> = {};

            snapshot.docs.forEach(d => {
              const data = d.data();
              const participantes: string[] = data['participantes'] || [];
              const otroId = participantes.find(id => id !== this.uidCoach);
              const noLeidos = Number(data[`noLeidos_${this.uidCoach}`] || 0);
              const fechaRaw = data['ultimaActualizacion'] || data['fechaUltimoMensaje'] || data['fecha'];
              const fechaDate = fechaRaw?.toDate ? fechaRaw.toDate() : (fechaRaw ? new Date(fechaRaw) : null);

              totalSinLeer += noLeidos;
              if (otroId) {
                mapa[otroId] = {
                  sinLeer: noLeidos,
                  ultimoMensaje: data['ultimoMensaje'] || '',
                  fechaMs: fechaDate ? fechaDate.getTime() : 0,
                  horaTexto: fechaDate ? this.formatearHoraChat(fechaDate) : '',
                  escribiendo: Boolean(data[`escribiendo_${otroId}`])
                };
              }
            });

            this.mensajesSinLeer = totalSinLeer;
            this.chatsPorAlumno = mapa;
            this.fusionarChats();
          });
        },
        (err) => console.error('Error escuchando chats:', err)
      )
    );
  }

  private fusionarChats() {
    if (!this.alumnos.length) return;

    this.alumnos = this.alumnos
      .map(a => {
        const info = this.chatsPorAlumno[a.id];
        return {
          ...a,
          sinLeer: info?.sinLeer || 0,
          ultimoMensaje: info?.ultimoMensaje || '',
          fechaMs: info?.fechaMs || 0,
          horaTexto: info?.horaTexto || '',
          escribiendo: info?.escribiendo || false,
          online: estaEnLinea(a),
          estadoTexto: textoEstadoConexion(a)
        };
      })
      .sort((a, b) => {
        if (b.sinLeer !== a.sinLeer) return b.sinLeer - a.sinLeer;
        if (b.fechaMs !== a.fechaMs) return b.fechaMs - a.fechaMs;
        return a.nombreCompleto.localeCompare(b.nombreCompleto);
      });
  }

  abrirChat(alumno: any) {
    this.navCtrl.navigateForward(['/sala-chat'], {
      state: { contacto: alumno }
    });
  }

  regresar() {
    this.navCtrl.back();
  }
}
import { Component, OnInit, OnDestroy, inject, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import {
  IonContent, IonIcon, ToastController, NavController
} from '@ionic/angular/standalone';

import { AuthService } from 'src/app/services/auth';
import { addIcons } from 'ionicons';

import {
  checkmarkDoneOutline, timeOutline, barbellOutline, peopleOutline,
  clipboardOutline, keyOutline, restaurantOutline, optionsOutline,
  chatbubbleEllipsesOutline, chatbubbleOutline, arrowForwardOutline,
  arrowUpOutline, pulseOutline, trendingUpOutline, chevronForwardOutline
} from 'ionicons/icons';

import {
  Firestore, collection, query, where, onSnapshot,
  doc, updateDoc, increment, orderBy, writeBatch, Unsubscribe
} from '@angular/fire/firestore';

@Component({
  selector: 'app-coach-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    IonContent, IonIcon
  ]
})
export class CoachDashboardPage implements OnInit, OnDestroy {

  private firestore = inject(Firestore);
  private ngZone = inject(NgZone);
  private authService = inject(AuthService);
  private toastCtrl = inject(ToastController);
  private navCtrl = inject(NavController);

  iconBarbell = barbellOutline;
  iconClipboard = clipboardOutline;
  iconRestaurant = restaurantOutline;
  iconKey = keyOutline;
  iconTime = timeOutline;

  filtroVista: 'todo' = 'todo';
  segmentoActual: 'pendientes' | 'ranking' = 'pendientes';

  pendientes: any[] = [];
  todosLosAlumnos: any[] = [];
  alumnosTop: any[] = [];
  alumnosEnRiesgo: any[] = [];

  private authSub?: Subscription;
  private suscripcionSolicitudes?: Unsubscribe;
  private suscripcionRanking?: Unsubscribe;
  private suscripcionPerfil?: Unsubscribe;
  private suscripcionChats?: Unsubscribe;
  private intervaloTiempo?: ReturnType<typeof setInterval>;

  uidCoach: string | null = null;
  coachNombre = '';
  coachFoto = '';

  porcentajeActividad = 0;
  totalAlumnos = 0;
  tieneNuevosAlumnos = false;
  mensajesSinLeer = 0;
  private chatsPorAlumno: Record<string, { sinLeer: number; ultimoMensaje: string }> = {};

  cargando = true;

  constructor() {
    addIcons({
      checkmarkDoneOutline, timeOutline, barbellOutline, peopleOutline,
      clipboardOutline, keyOutline, restaurantOutline, optionsOutline,
      chatbubbleEllipsesOutline, chatbubbleOutline, arrowForwardOutline,
      arrowUpOutline, pulseOutline, trendingUpOutline, chevronForwardOutline
    });
  }

  ngOnInit() {
    this.authSub = this.authService.user$.subscribe(user => {
      if (user) {
        if (this.uidCoach === user.uid) return;
        this.limpiarListeners();

        this.uidCoach = user.uid;
        this.cargarPerfilCoach();
        this.cargarSolicitudesReales();
        this.cargarRankingReal();
        this.escucharChatsCoach();

        this.intervaloTiempo = setInterval(() => {
          this.ngZone.run(() => this.actualizarTiemposEnVivo());
        }, 60000);
      } else {
        this.limpiarListeners();
        this.uidCoach = null;
      }
    });
  }

  ngOnDestroy() {
    this.authSub?.unsubscribe();
    this.limpiarListeners();
  }

  private limpiarListeners() {
    this.suscripcionSolicitudes?.();
    this.suscripcionRanking?.();
    this.suscripcionPerfil?.();
    this.suscripcionChats?.();
    if (this.intervaloTiempo) clearInterval(this.intervaloTiempo);
  }

  cargarPerfilCoach() {
    if (!this.uidCoach) return;
    const coachRef = doc(this.firestore, 'usuarios', this.uidCoach);
    this.suscripcionPerfil = onSnapshot(
      coachRef,
      (docSnap) => {
        this.ngZone.run(() => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            this.coachFoto = data['foto'] || '';
            this.coachNombre = data['nombre'] || 'Coach';
          }
        });
      },
      (err) => console.error('Error cargando perfil del coach:', err)
    );
  }

  cargarSolicitudesReales() {
    if (!this.uidCoach) return;
    const q = query(
      collection(this.firestore, 'solicitudes_aprobacion'),
      where('coachId', '==', this.uidCoach),
      where('estado', '==', 'pendiente'),
      orderBy('fecha', 'desc')
    );

    this.suscripcionSolicitudes = onSnapshot(
      q,
      (snapshot) => {
        this.ngZone.run(() => {
          this.pendientes = snapshot.docs.map(d => {
            const data = d.data();
            return {
              ...data,
              id: d.id,
              usuario: data['nombreAlumno'] || 'Alumno',
              actividad: data['nombreRutina'] || 'Entrenamiento Completado',
              foto: data['fotoAlumno'] || `https://ui-avatars.com/api/?name=${data['nombreAlumno'] || 'A'}&background=e2e8f0&color=0f172a`,
              fechaRaw: data['fecha'],
              fecha: this.calcularTiempoTranscurrido(data['fecha']),
              xpReclamada: data['xpReclamada'] || 500,
              alumnoId: data['alumnoId']
            };
          });
        });
      },
      (err) => console.error('Error en solicitudes_aprobacion:', err)
    );
  }

  // Escucha conversaciones donde participa el coach para mostrar badge y último mensaje
  escucharChatsCoach() {
    if (!this.uidCoach) return;
    const q = query(
      collection(this.firestore, 'chats'),
      where('participantes', 'array-contains', this.uidCoach)
    );

    this.suscripcionChats = onSnapshot(
      q,
      (snapshot) => {
        this.ngZone.run(() => {
          let totalNoLeidos = 0;
          const mapa: Record<string, { sinLeer: number; ultimoMensaje: string }> = {};

          snapshot.docs.forEach(d => {
            const data = d.data();
            const participantes: string[] = data['participantes'] || [];
            const otroId = participantes.find(id => id !== this.uidCoach);
            const noLeidos = Number(data[`noLeidos_${this.uidCoach}`] || 0);

            totalNoLeidos += noLeidos;
            if (otroId) {
              mapa[otroId] = {
                sinLeer: noLeidos,
                ultimoMensaje: data['ultimoMensaje'] || ''
              };
            }
          });

          this.mensajesSinLeer = totalNoLeidos;
          this.chatsPorAlumno = mapa;
          this.sincronizarChatsEnAlumnos();
        });
      },
      (err) => console.error('Error escuchando chats del coach:', err)
    );
  }

  private sincronizarChatsEnAlumnos() {
    if (!this.todosLosAlumnos.length) return;
    this.todosLosAlumnos = this.todosLosAlumnos
      .map(a => {
        const infoChat = this.chatsPorAlumno[a.id];
        return {
          ...a,
          tieneMensajesNuevos: (infoChat?.sinLeer || 0) > 0,
          ultimoMensaje: infoChat?.ultimoMensaje || ''
        };
      })
      .sort((a, b) => Number(b.tieneMensajesNuevos) - Number(a.tieneMensajesNuevos));
  }

  calcularTiempoTranscurrido(fechaFirestore: any): string {
    if (!fechaFirestore) return 'un momento';
    const fecha: Date = fechaFirestore.toDate ? fechaFirestore.toDate() : new Date(fechaFirestore);
    const diferenciaMs = Date.now() - fecha.getTime();
    const minutos = Math.floor(diferenciaMs / 60000);

    if (minutos < 1) return 'ahora mismo';
    if (minutos < 60) return `${minutos}m`;
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `${horas}h`;
    const dias = Math.floor(horas / 24);
    return `${dias}d`;
  }

  actualizarTiemposEnVivo() {
    this.pendientes = this.pendientes.map(item => ({
      ...item,
      fecha: this.calcularTiempoTranscurrido(item.fechaRaw)
    }));
  }

  async autorizar(item: any) {
    if (!item?.alumnoId || !item?.id) {
      this.mostrarToast('Solicitud incompleta', 'warning');
      return;
    }

    try {
      const batch = writeBatch(this.firestore);
      const alumnoRef = doc(this.firestore, 'usuarios', item.alumnoId);
      const solicitudRef = doc(this.firestore, 'solicitudes_aprobacion', item.id);
      const xp = item.xpReclamada || 500;

      batch.update(alumnoRef, {
        xpTotal: increment(xp),
        xpSemanal: increment(xp)
      });
      batch.update(solicitudRef, { estado: 'aprobado' });

      await batch.commit();
      this.mostrarToast(`+${xp} XP otorgados a ${item.usuario}`, 'success');
    } catch (e) {
      console.error('Error al autorizar:', e);
      this.mostrarToast('Error al aprobar', 'danger');
    }
  }

  async rechazar(item: any) {
    try {
      const solicitudRef = doc(this.firestore, 'solicitudes_aprobacion', item.id);
      await updateDoc(solicitudRef, { estado: 'rechazado' });
      this.mostrarToast('Entrenamiento rechazado', 'medium');
    } catch (e) {
      console.error('Error al rechazar:', e);
      this.mostrarToast('Error al rechazar', 'danger');
    }
  }

  cargarRankingReal() {
    if (!this.uidCoach) return;

    const q = query(
      collection(this.firestore, 'usuarios'),
      where('coachId', '==', this.uidCoach)
    );

    this.suscripcionRanking = onSnapshot(
      q,
      (snapshot) => {
        this.ngZone.run(() => {
          const todos = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          const soloAlumnos = todos.filter((u: any) => u.rol === 'alumno' || u.rol === 'atleta');

          this.todosLosAlumnos = soloAlumnos;
          this.totalAlumnos = soloAlumnos.length;
          this.tieneNuevosAlumnos = soloAlumnos.some((u: any) => u.vistoPorCoach === false);
          this.sincronizarChatsEnAlumnos();

          const activos: any[] = [];
          const riesgo: any[] = [];
          const hoyMs = Date.now();

          soloAlumnos.forEach((user: any) => {
            const fechaRef = user.ultimaActividad || user.fechaRegistro || user.createdAt;
            let diasInactivo = 0;

            if (fechaRef) {
              const fechaUltima = fechaRef.toDate ? fechaRef.toDate() : new Date(fechaRef);
              diasInactivo = Math.max(0, Math.floor((hoyMs - fechaUltima.getTime()) / 86400000));
            } else {
              diasInactivo = 99;
            }

            const alumnoProcesado = {
              ...user,
              rachaActual: user.rachaActual || 0,
              diasInactivo
            };

            if (diasInactivo >= 3) {
              riesgo.push(alumnoProcesado);
            } else {
              activos.push(alumnoProcesado);
            }
          });

          this.alumnosTop = activos.sort((a, b) => b.rachaActual - a.rachaActual);
          this.alumnosEnRiesgo = riesgo.sort((a, b) => b.diasInactivo - a.diasInactivo);

          if (this.totalAlumnos > 0) {
            const activosReales = this.totalAlumnos - this.alumnosEnRiesgo.length;
            this.porcentajeActividad = Math.round((activosReales / this.totalAlumnos) * 100);
          } else {
            this.porcentajeActividad = 0;
          }

          this.cargando = false;
        });
      },
      (err) => {
        console.error('Error cargando ranking:', err);
        this.cargando = false;
      }
    );
  }

  abrirChatConAlumno(alumno: any) {
    this.navCtrl.navigateForward(['/sala-chat'], {
      state: { contacto: alumno }
    });
  }

  abrirCentroMensajes() {
    // Si hay un alumno con mensaje sin leer, abre directo su sala; si no, abre el primero o la lista de alumnos
    const conMensaje = this.todosLosAlumnos.find(a => a.tieneMensajesNuevos);
    if (conMensaje) {
      this.abrirChatConAlumno(conMensaje);
    } else if (this.todosLosAlumnos.length === 1) {
      this.abrirChatConAlumno(this.todosLosAlumnos[0]);
    } else {
      this.navCtrl.navigateForward('/coach/mis-alumnos');
    }
  }

  scrollASeccionActividad() {
    document.getElementById('seccion-actividad')?.scrollIntoView({ behavior: 'smooth' });
  }

  async mostrarToast(mensaje: string, color: string) {
    const t = await this.toastCtrl.create({
      message: mensaje,
      duration: 2400,
      color,
      mode: 'ios'
    });
    await t.present();
  }
}
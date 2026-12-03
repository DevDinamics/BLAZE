import { Component, OnInit, OnDestroy, EnvironmentInjector, inject, NgZone, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import {
  IonContent, IonIcon, ToastController, NavController
} from '@ionic/angular/standalone';

import { AuthService } from 'src/app/services/auth';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';
import { addIcons } from 'ionicons';

import {
  checkmarkDoneOutline, timeOutline, barbellOutline, peopleOutline,
  clipboardOutline, keyOutline, restaurantOutline, optionsOutline,
  chatbubbleEllipsesOutline, chatbubbleOutline, arrowForwardOutline,
  arrowUpOutline, pulseOutline, trendingUpOutline, chevronForwardOutline
} from 'ionicons/icons';

import {
  Firestore, collection, query, where, onSnapshot,
  doc, updateDoc, increment, orderBy, writeBatch, getDocs, Unsubscribe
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
  private injector = inject(EnvironmentInjector);
  private authService = inject(AuthService);
  private toastCtrl = inject(ToastController);
  private navCtrl = inject(NavController);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

  iconBarbell = barbellOutline;
  iconClipboard = clipboardOutline;
  iconRestaurant = restaurantOutline;
  iconKey = keyOutline;
  iconTime = timeOutline;

  filtroVista: 'todo' = 'todo';
  segmentoActual: 'pendientes' | 'ranking' = 'pendientes';

  pendientes: any[] = [];
  todosLosAlumnos: any[] = [];
  alumnosConMensajesNuevos: any[] = [];
  alumnosTop: any[] = [];
  alumnosEnRiesgo: any[] = [];

  procesandoIds = new Set<string>();

  private authSub?: Subscription;
  private suscripcionSolicitudes?: Unsubscribe;
  private suscripcionRanking?: Unsubscribe;
  private suscripcionPerfil?: Unsubscribe;
  private suscripcionChats?: Unsubscribe;
  private intervaloTiempo?: ReturnType<typeof setInterval>;

  uidCoach: string | null = null;
  coachNombre = '';
  coachFoto = this.avatarFallback;

  porcentajeActividad = 0;
  totalAlumnos = 0;
  tieneNuevosAlumnos = false;
  mensajesSinLeer = 0;
  private prevMensajesSinLeer = -1;
  private chatsPorAlumno: Record<string, { sinLeer: number; ultimoMensaje: string; fechaMs: number; horaTexto: string }> = {};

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
        this.prevMensajesSinLeer = -1;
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

  onImgError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
  }

  private obtenerClaveDia(fechaFirestore: any): string {
    const fecha: Date = fechaFirestore?.toDate
      ? fechaFirestore.toDate()
      : (fechaFirestore ? new Date(fechaFirestore) : new Date());
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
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

  cargarPerfilCoach() {
    if (!this.uidCoach) return;
    const coachRef = doc(this.firestore, 'usuarios', this.uidCoach);
    this.suscripcionPerfil = runInInjectionContext(this.injector, () =>
      onSnapshot(
        coachRef,
        (docSnap) => {
          this.ngZone.run(() => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              this.coachFoto = normalizarAvatarUrl(data['foto'], this.avatarFallback);
              this.coachNombre = data['nombre'] || 'Coach';
            }
          });
        },
        (err) => console.error('Error cargando perfil del coach:', err)
      )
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

    this.suscripcionSolicitudes = runInInjectionContext(this.injector, () =>
      onSnapshot(
        q,
        (snapshot) => {
          this.ngZone.run(() => {
            const vistosPorAlumnoYDia = new Set<string>();
            const unicas: any[] = [];
            const duplicadosIds: string[] = [];

            snapshot.docs.forEach(d => {
              const data = d.data();
              const alumnoId = data['alumnoId'] || '';
              const diaClave = this.obtenerClaveDia(data['fecha']);
              const llaveUnica = `${alumnoId}_${diaClave}`;

              if (alumnoId && vistosPorAlumnoYDia.has(llaveUnica)) {
                duplicadosIds.push(d.id);
                return;
              }

              if (alumnoId) vistosPorAlumnoYDia.add(llaveUnica);

              unicas.push({
                ...data,
                id: d.id,
                usuario: data['nombreAlumno'] || 'Alumno',
                actividad: data['nombreRutina'] || 'Entrenamiento Completado',
                foto: normalizarAvatarUrl(data['fotoAlumno'], this.avatarFallback),
                fechaRaw: data['fecha'],
                fecha: this.calcularTiempoTranscurrido(data['fecha']),
                xpReclamada: data['xpReclamada'] || 500,
                alumnoId,
                duplicadosDelDia: [] as string[]
              });
            });

            if (duplicadosIds.length > 0) {
              this.limpiarDuplicadosSilenciosamente(duplicadosIds);
            }

            this.pendientes = unicas;
          });
        },
        (err) => console.error('Error en solicitudes_aprobacion:', err)
      )
    );
  }

  private async limpiarDuplicadosSilenciosamente(ids: string[]) {
    try {
      const batch = writeBatch(this.firestore);
      ids.forEach(id => {
        batch.update(doc(this.firestore, 'solicitudes_aprobacion', id), {
          estado: 'duplicado_ignorado'
        });
      });
      await batch.commit();
    } catch (e) {
      console.error('Error limpiando duplicados:', e);
    }
  }

  escucharChatsCoach() {
    if (!this.uidCoach) return;
    const q = query(
      collection(this.firestore, 'chats'),
      where('participantes', 'array-contains', this.uidCoach)
    );

    this.suscripcionChats = runInInjectionContext(this.injector, () =>
      onSnapshot(
        q,
        (snapshot) => {
          this.ngZone.run(() => {
            let totalNoLeidos = 0;
            const mapa: Record<string, { sinLeer: number; ultimoMensaje: string; fechaMs: number; horaTexto: string }> = {};

            snapshot.docs.forEach(d => {
              const data = d.data();
              const participantes: string[] = data['participantes'] || [];
              const otroId = participantes.find(id => id !== this.uidCoach);
              const noLeidos = Number(data[`noLeidos_${this.uidCoach}`] || 0);
              const fechaRaw = data['ultimaActualizacion'] || data['fechaUltimoMensaje'] || data['fecha'];
              const fechaDate = fechaRaw?.toDate ? fechaRaw.toDate() : (fechaRaw ? new Date(fechaRaw) : null);

              totalNoLeidos += noLeidos;
              if (otroId) {
                mapa[otroId] = {
                  sinLeer: noLeidos,
                  ultimoMensaje: data['ultimoMensaje'] || '',
                  fechaMs: fechaDate ? fechaDate.getTime() : 0,
                  horaTexto: fechaDate ? this.formatearHoraChat(fechaDate) : ''
                };
              }
            });

            this.mensajesSinLeer = totalNoLeidos;
            this.chatsPorAlumno = mapa;
            this.sincronizarChatsEnAlumnos();

            // Notificación en tiempo real cuando entra un mensaje nuevo
            if (this.prevMensajesSinLeer !== -1 && totalNoLeidos > this.prevMensajesSinLeer) {
              const remitente = this.alumnosConMensajesNuevos[0];
              const texto = remitente
                ? `${remitente.nombre}: ${remitente.ultimoMensaje || 'Nuevo mensaje'}`
                : 'Tienes un nuevo mensaje';
              this.mostrarToast(texto, 'primary');
            }
            this.prevMensajesSinLeer = totalNoLeidos;
          });
        },
        (err) => console.error('Error escuchando chats del coach:', err)
      )
    );
  }

  private sincronizarChatsEnAlumnos() {
    if (!this.todosLosAlumnos.length) {
      this.alumnosConMensajesNuevos = [];
      return;
    }

    this.todosLosAlumnos = this.todosLosAlumnos
      .map(a => {
        const infoChat = this.chatsPorAlumno[a.id];
        return {
          ...a,
          sinLeer: infoChat?.sinLeer || 0,
          tieneMensajesNuevos: (infoChat?.sinLeer || 0) > 0,
          ultimoMensaje: infoChat?.ultimoMensaje || '',
          fechaMensajeMs: infoChat?.fechaMs || 0,
          horaUltimoMensaje: infoChat?.horaTexto || ''
        };
      })
      .sort((a, b) => {
        if (b.sinLeer !== a.sinLeer) return b.sinLeer - a.sinLeer;
        return b.fechaMensajeMs - a.fechaMensajeMs;
      });

    this.alumnosConMensajesNuevos = this.todosLosAlumnos.filter(a => a.tieneMensajesNuevos);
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
    if (!item?.alumnoId || !item?.id || this.procesandoIds.has(item.id)) return;
    this.procesandoIds.add(item.id);

    try {
      const qAprobadasHoy = query(
        collection(this.firestore, 'solicitudes_aprobacion'),
        where('coachId', '==', this.uidCoach),
        where('alumnoId', '==', item.alumnoId),
        where('estado', '==', 'aprobado')
      );
      const snapAprobadas = await runInInjectionContext(this.injector, () => getDocs(qAprobadasHoy));
      const diaSolicitud = this.obtenerClaveDia(item.fechaRaw);
      const yaAprobadoHoy = snapAprobadas.docs.some(d => this.obtenerClaveDia(d.data()['fecha']) === diaSolicitud);

      const solicitudRef = doc(this.firestore, 'solicitudes_aprobacion', item.id);

      if (yaAprobadoHoy) {
        await updateDoc(solicitudRef, { estado: 'duplicado_ignorado' });
        this.mostrarToast(`${item.usuario} ya recibió sus XP correspondientes a hoy`, 'warning');
        return;
      }

      const batch = writeBatch(this.firestore);
      const alumnoRef = doc(this.firestore, 'usuarios', item.alumnoId);
      const xp = Math.min(1000, Math.max(0, Number(item.xpReclamada) || 500));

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
    } finally {
      this.procesandoIds.delete(item.id);
    }
  }

  async rechazar(item: any) {
    if (!item?.id || this.procesandoIds.has(item.id)) return;
    this.procesandoIds.add(item.id);

    try {
      const solicitudRef = doc(this.firestore, 'solicitudes_aprobacion', item.id);
      await updateDoc(solicitudRef, { estado: 'rechazado' });
      this.mostrarToast('Entrenamiento rechazado', 'medium');
    } catch (e) {
      console.error('Error al rechazar:', e);
      this.mostrarToast('Error al rechazar', 'danger');
    } finally {
      this.procesandoIds.delete(item.id);
    }
  }

  cargarRankingReal() {
    if (!this.uidCoach) return;

    const q = query(
      collection(this.firestore, 'usuarios'),
      where('coachId', '==', this.uidCoach)
    );

    this.suscripcionRanking = runInInjectionContext(this.injector, () =>
      onSnapshot(
        q,
        (snapshot) => {
          this.ngZone.run(() => {
            const todos = snapshot.docs.map(d => {
              const data = d.data();
              return {
                id: d.id,
                uid: data['uid'] || d.id,
                ...data,
                foto: normalizarAvatarUrl(data['foto'], this.avatarFallback)
              };
            });

            const soloAlumnos = todos.filter((u: any) =>
              (u.rol === 'alumno' || u.rol === 'atleta') &&
              Boolean(u.equipoId) &&
              u.eliminado !== true
            );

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
      )
    );
  }

  abrirCentroMensajes() {
    this.navCtrl.navigateForward(['/coach/mensajes']);
  }

  abrirChatConAlumno(alumno: any) {
    this.navCtrl.navigateForward(['/sala-chat'], {
      state: { contacto: alumno }
    });
  }

  scrollASeccionActividad() {
    document.getElementById('seccion-actividad')?.scrollIntoView({ behavior: 'smooth' });
  }

  async mostrarToast(mensaje: string, color: string) {
    const t = await this.toastCtrl.create({
      message: mensaje,
      duration: 2600,
      color,
      position: 'top',
      mode: 'ios'
    });
    await t.present();
  }
}
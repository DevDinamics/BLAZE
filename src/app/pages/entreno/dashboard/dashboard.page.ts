import { Component, OnDestroy, EnvironmentInjector, inject, NgZone, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import {
  IonHeader, IonToolbar, IonContent, IonIcon, IonModal,
  ModalController, LoadingController, ToastController, NavController
} from '@ionic/angular/standalone';

import { AuthService } from 'src/app/services/auth';
import { StudentService } from 'src/app/services/student';
import { Subscription } from 'rxjs';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';

import { Firestore, collection, query, where, onSnapshot, orderBy, Unsubscribe } from '@angular/fire/firestore';
import { UploadPreviewPage } from 'src/app/modals/upload-preview/upload-preview.page';
import { StoryViewerPage } from 'src/app/modals/story-viewer/story-viewer.page';
import { VerPerfilCoachComponent } from 'src/app/modals/ver-perfil-coach/ver-perfil-coach.component';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

import { addIcons } from 'ionicons';
import {
  barbellOutline, keyOutline, ticketOutline, constructOutline,
  trophyOutline, alertCircleOutline, hourglassOutline,
  chevronForwardOutline, play, clipboardOutline, moonOutline,
  sparklesOutline, close, personAdd, checkmarkDoneOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-entreno-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [
    CommonModule, RouterModule, FormsModule,
    IonHeader, IonToolbar, IonContent, IonIcon, IonModal
  ]
})
export class EntrenoDashboardPage implements OnDestroy {

  private firestore = inject(Firestore);
  private ngZone = inject(NgZone);
  private injector = inject(EnvironmentInjector);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

  iconKey = keyOutline;
  iconTicket = ticketOutline;
  iconChevron = chevronForwardOutline;
  iconAlert = alertCircleOutline;
  iconHourglass = hourglassOutline;
  iconPlay = play;
  iconClipboard = clipboardOutline;
  iconTrophy = trophyOutline;
  iconCheckmark = checkmarkDoneOutline;
  iconBarbell = barbellOutline;
  iconConstruct = constructOutline;
  iconMoon = moonOutline;
  iconSparkles = sparklesOutline;
  iconClose = close;
  iconPersonAdd = personAdd;

  uidActual = '';
  private equipoCargadoId: string | null = null;
  private coachCargadoId: string | null = null;

  perfil: any = null;
  rutinaActual: any = null;
  coachActual: any = null;
  codigoInput = '';
  cargando = true;
  mostrarBienvenida = false;
  mostrarModalExpulsion = false;

  private suscripcionPerfil?: Unsubscribe;
  private suscripcionStories?: Unsubscribe;
  private suscripcionRankingTeam?: Unsubscribe;
  private suscripcionAuth?: Subscription;

  diasRestantes: number | null = null;
  historias: any[] = [];
  rankingTeam: any[] = [];

  fechaActualFormateada = '';
  sesionHoyTexto = '';
  esDiaDeDescanso = false;
  fraseMotivacional = '';
  diaSeleccionadoIndex = 0;
  diaActualCalendario = 0;

  frasesDescanso = [
    'Los músculos crecen cuando descansas, no cuando entrenas.',
    'Recarga energías hoy para superar tus marcas mañana.',
    'El descanso es parte fundamental de tu progreso.',
    'Escucha a tu cuerpo. Hoy toca recuperar.',
    'La recuperación inteligente sostiene los resultados a largo plazo.'
  ];

  notificacion: any = {
    tipo: 'rutina',
    titulo: 'Rutina asignada',
    nombrePlan: '',
    mensaje: '',
    icono: this.iconBarbell,
    fotoCoach: this.avatarFallback
  };

  modalCompaneroAbierto = false;
  companeroSeleccionado: any = null;

  constructor(
    private authService: AuthService,
    private studentService: StudentService,
    private modalCtrl: ModalController,
    private loadingCtrl: LoadingController,
    private toastCtrl: ToastController,
    private navCtrl: NavController
  ) {
    addIcons({ close, 'person-add': personAdd });
  }

  ionViewWillEnter() {
    this.limpiarSuscripciones();
    this.suscripcionAuth = this.authService.user$.subscribe(user => {
      if (user) {
        if (this.uidActual === user.uid && this.suscripcionPerfil) return;
        this.uidActual = user.uid;
        this.cargarDatos(user.uid);
      } else {
        this.navCtrl.navigateRoot('/login');
      }
    });
  }

  ionViewWillLeave() {
    this.limpiarSuscripciones();
  }

  ngOnDestroy() {
    this.limpiarSuscripciones();
  }

  limpiarSuscripciones() {
    this.suscripcionPerfil?.();
    this.suscripcionPerfil = undefined;
    this.suscripcionStories?.();
    this.suscripcionStories = undefined;
    this.suscripcionRankingTeam?.();
    this.suscripcionRankingTeam = undefined;
    this.suscripcionAuth?.unsubscribe();
    this.suscripcionAuth = undefined;
  }

  onImgError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img && img.src !== this.avatarFallback) {
      img.src = this.avatarFallback;
    }
  }

  cargarDatos(uid: string) {
    this.cargando = true;
    this.equipoCargadoId = null;
    this.coachCargadoId = null;

    this.suscripcionPerfil = runInInjectionContext(this.injector, () =>
      this.studentService.escucharPerfil(uid, async (datosPerfil) => {
        this.ngZone.run(async () => {
          if (this.perfil?.equipoId && !datosPerfil?.equipoId) {
            this.mostrarAlertaExpulsion();
            this.limpiarDatosLocales();
            this.cargando = false;
            return;
          }

          const fotoLimpia = datosPerfil?.foto && !datosPerfil.foto.includes('ui-avatars.com')
            ? normalizarAvatarUrl(datosPerfil.foto, this.avatarFallback)
            : this.avatarFallback;

          this.perfil = {
            ...datosPerfil,
            uid,
            xpTotal: datosPerfil?.xpTotal || 0,
            foto: fotoLimpia
          };

          try {
            if (this.perfil?.equipoId) {
              const cambioEquipo = this.equipoCargadoId !== this.perfil.equipoId;
              const cambioCoach = this.coachCargadoId !== this.perfil.coachId;

              if (cambioEquipo || cambioCoach) {
                this.equipoCargadoId = this.perfil.equipoId;
                this.coachCargadoId = this.perfil.coachId || null;

                const [rutina, coach]: [any, any] = await Promise.all([
                  runInInjectionContext(this.injector, () =>
                    this.studentService.obtenerRutinaActual(uid, this.perfil.equipoId)
                  ),
                  this.perfil.coachId
                    ? runInInjectionContext(this.injector, () =>
                        this.studentService.obtenerCoach(this.perfil.coachId)
                      )
                    : Promise.resolve(null)
                ]);

                this.coachActual = coach
                  ? { ...coach, foto: normalizarAvatarUrl(coach.foto, this.avatarFallback) }
                  : null;

                this.rutinaActual = rutina;

                if (rutina) {
                  this.verificarNotificaciones(rutina, this.coachActual);
                  this.calcularVencimiento(rutina);
                }

                this.configurarFechaYRutina();

                if (this.perfil.coachId) {
                  this.cargarRankingDelTeam(this.perfil.coachId);
                }
              }
            } else {
              this.limpiarDatosLocales();
            }
          } catch (error) {
            console.error('Error cargando dashboard de entreno:', error);
          } finally {
            this.cargando = false;
          }
        });
      })
    );
  }

  configurarFechaYRutina() {
    const opciones: Intl.DateTimeFormatOptions = {
      weekday: 'long', day: 'numeric', month: 'short', year: 'numeric'
    };
    this.fechaActualFormateada = new Date().toLocaleDateString('es-ES', opciones).replace(',', '');

    if (this.rutinaActual?.sesiones?.length) {
      let diaSemana = new Date().getDay();
      diaSemana = diaSemana === 0 ? 6 : diaSemana - 1;

      this.diaActualCalendario = diaSemana;
      const totalSesiones = this.rutinaActual.sesiones.length;
      const diaASeleccionar = diaSemana >= totalSesiones ? totalSesiones - 1 : diaSemana;
      this.seleccionarDia(diaASeleccionar);
    } else {
      this.esDiaDeDescanso = false;
      this.sesionHoyTexto = 'Rutina Activa';
    }
  }

  seleccionarDia(index: number) {
    this.diaSeleccionadoIndex = index;
    const sesion = this.rutinaActual?.sesiones?.[index];

    if (sesion && Array.isArray(sesion.ejercicios) && sesion.ejercicios.length > 0) {
      this.esDiaDeDescanso = false;
      this.sesionHoyTexto = sesion.nombre || `Día ${index + 1}`;
    } else {
      this.esDiaDeDescanso = true;
      this.fraseMotivacional = this.frasesDescanso[Math.floor(Math.random() * this.frasesDescanso.length)];
    }
  }

  cargarRankingDelTeam(coachId: string) {
    this.suscripcionRankingTeam?.();
    const q = query(
      collection(this.firestore, 'usuarios'),
      where('coachId', '==', coachId),
      where('rol', '==', 'alumno'),
      orderBy('xpTotal', 'desc')
    );

    this.suscripcionRankingTeam = runInInjectionContext(this.injector, () =>
      onSnapshot(
        q,
        (snapshot) => {
          this.ngZone.run(() => {
            const todosLosAlumnos = snapshot.docs.map(d => {
              const data = d.data();
              return {
                id: d.id,
                uid: data['uid'] || d.id,
                ...data,
                foto: normalizarAvatarUrl(data['foto'], this.avatarFallback)
              };
            });
            this.rankingTeam = todosLosAlumnos.filter((u: any) => (u.xpTotal || 0) > 0);
          });
        },
        (err) => console.error('Error cargando ranking del equipo:', err)
      )
    );
  }

  cargarHistorias(equipoId: string) {
    this.suscripcionStories?.();
    this.suscripcionStories = runInInjectionContext(this.injector, () =>
      this.studentService.obtenerHistoriasDelTeam(equipoId, (grupos) => {
        this.ngZone.run(() => {
          this.historias = grupos;
        });
      })
    );
  }

  async verHistoria(grupo: any) {
    const historiaReciente = grupo.historias[grupo.historias.length - 1];
    const modal = await this.modalCtrl.create({
      component: StoryViewerPage,
      componentProps: { historia: historiaReciente }
    });
    await modal.present();
  }

  async verPerfilCoach() {
    if (!this.coachActual) return;
    const modal = await this.modalCtrl.create({
      component: VerPerfilCoachComponent,
      componentProps: { coach: this.coachActual },
      breakpoints: [0, 0.85],
      initialBreakpoint: 0.85,
      cssClass: 'modal-pro-sheet'
    });
    await modal.present();
  }

  verPerfilCompanero(user: any) {
    this.companeroSeleccionado = {
      ...user,
      foto: normalizarAvatarUrl(user?.foto, this.avatarFallback)
    };
    this.modalCompaneroAbierto = true;
  }

  cerrarPerfilCompanero() {
    this.modalCompaneroAbierto = false;
    setTimeout(() => {
      this.companeroSeleccionado = null;
    }, 300);
  }

  limpiarDatosLocales() {
    this.rutinaActual = null;
    this.coachActual = null;
    this.diasRestantes = null;
    this.historias = [];
    this.rankingTeam = [];
    this.equipoCargadoId = null;
    this.coachCargadoId = null;
  }

  mostrarAlertaExpulsion() {
    this.mostrarModalExpulsion = true;
  }

  cerrarModalExpulsion() {
    this.mostrarModalExpulsion = false;
  }

  async subirStory() {
    try {
      const image = await Camera.getPhoto({
        quality: 80,
        allowEditing: false,
        resultType: CameraResultType.Uri,
        source: CameraSource.Prompt
      });
      const modal = await this.modalCtrl.create({
        component: UploadPreviewPage,
        componentProps: { imagePath: image.webPath }
      });
      await modal.present();
      const { data, role } = await modal.onDidDismiss();
      if (role === 'confirm' && data?.confirm) {
        await this.procesarSubidaFirebase(image);
      }
    } catch (error) {
      console.log('Cancelado o error en cámara:', error);
    }
  }

  async procesarSubidaFirebase(image: any) {
    const loading = await this.loadingCtrl.create({ message: 'Publicando historia...', spinner: 'crescent', mode: 'ios' });
    await loading.present();
    try {
      const blob = await this.readAsBlob(image);
      if (this.perfil && this.uidActual) {
        const usuarioStory = {
          uid: this.uidActual,
          nombre: this.perfil.nombre,
          foto: normalizarAvatarUrl(this.perfil.foto, this.avatarFallback),
          equipoId: this.perfil.equipoId
        };
        await runInInjectionContext(this.injector, () =>
          this.studentService.subirHistoria(blob, usuarioStory)
        );
        this.mostrarToast('Historia publicada correctamente', 'success');
      }
    } catch (error) {
      this.mostrarToast('Error al publicar la historia', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  private async readAsBlob(photo: any) {
    const response = await fetch(photo.webPath!);
    return await response.blob();
  }

  calcularVencimiento(rutina: any) {
    if (rutina?.fechaCreacion) {
      const fechaInicio = rutina.fechaCreacion.seconds
        ? new Date(rutina.fechaCreacion.seconds * 1000)
        : new Date(rutina.fechaCreacion);
      const semanas = rutina.semanas || 4;
      const fechaFin = new Date(fechaInicio);
      fechaFin.setDate(fechaFin.getDate() + (semanas * 7));
      const diferenciaMs = fechaFin.getTime() - Date.now();
      this.diasRestantes = Math.ceil(diferenciaMs / 86400000);
    }
  }

  verificarNotificaciones(rutina: any, coach: any) {
    if (!rutina) return;
    const idGuardado = localStorage.getItem('ultima_rutina_id');
    const fechaGuardada = localStorage.getItem('ultima_rutina_fecha');
    const esNueva = !idGuardado || idGuardado !== rutina['id'];
    const fechaActual = rutina['fechaActualizacion'] ? rutina['fechaActualizacion'].seconds : null;
    const fueEditada = Boolean(fechaActual && fechaGuardada !== fechaActual.toString());

    if (esNueva || fueEditada) {
      this.lanzarNotificacion(rutina, coach, fueEditada ? 'editado' : 'nuevo');
      localStorage.setItem('ultima_rutina_id', rutina['id']);
      if (fechaActual) localStorage.setItem('ultima_rutina_fecha', fechaActual.toString());
    }
  }

  lanzarNotificacion(rutina: any, coach: any, modo: 'nuevo' | 'editado') {
    const msj = modo === 'nuevo' ? 'te asignó un nuevo plan' : 'actualizó tu plan actual';
    const titulo = modo === 'nuevo' ? 'Nueva rutina' : 'Plan actualizado';
    const iconoDinamico = modo === 'nuevo' ? this.iconBarbell : this.iconConstruct;
    const foto = normalizarAvatarUrl(coach?.foto, this.avatarFallback);

    this.notificacion = {
      tipo: 'rutina',
      titulo,
      nombrePlan: rutina.nombre,
      mensaje: msj,
      icono: iconoDinamico,
      fotoCoach: foto
    };
    this.mostrarBienvenida = true;
  }

  cerrarBienvenida() {
    this.mostrarBienvenida = false;
  }

  irAEntrenar() {
    if (this.mostrarBienvenida) {
      this.cerrarBienvenida();
    }

    let diaAEnviar = this.diaSeleccionadoIndex;

    if (this.esDiaDeDescanso && this.rutinaActual?.sesiones) {
      const primerDiaConEjercicios = this.rutinaActual.sesiones.findIndex(
        (s: any) => Array.isArray(s.ejercicios) && s.ejercicios.length > 0
      );
      if (primerDiaConEjercicios !== -1) {
        diaAEnviar = primerDiaConEjercicios;
      }
    }

    setTimeout(() => {
      this.navCtrl.navigateForward(['/entreno/mi-rutina'], {
        queryParams: { dia: diaAEnviar }
      });
    }, 180);
  }

  async unirse() {
    if (!this.codigoInput.trim()) {
      return this.mostrarToast('Ingresa el código de tu equipo', 'warning');
    }
    const loading = await this.loadingCtrl.create({ message: 'Verificando código...', mode: 'ios' });
    await loading.present();
    try {
      await runInInjectionContext(this.injector, () =>
        this.studentService.unirseAEquipo(this.codigoInput.trim(), this.uidActual)
      );
      this.codigoInput = '';
      this.mostrarToast('Te uniste al equipo correctamente', 'success');
    } catch (error: any) {
      this.mostrarToast(error.message || 'Código inválido', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async mostrarToast(msj: string, color: string) {
    const t = await this.toastCtrl.create({ message: msj, duration: 2200, color, mode: 'ios', position: 'top' });
    t.present();
  }

  logout() {
    this.authService.logout();
    this.navCtrl.navigateRoot('/login');
  }
}
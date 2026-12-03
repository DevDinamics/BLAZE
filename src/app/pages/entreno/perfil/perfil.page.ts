import { Component, OnDestroy, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs/operators';
import { Subscription } from 'rxjs';

import { 
  IonContent, IonHeader, IonToolbar, IonIcon, IonModal, 
  NavController, ToastController, LoadingController, AlertController 
} from '@ionic/angular/standalone';
import { AuthService } from 'src/app/services/auth';
import { StudentService } from 'src/app/services/student';
import { Firestore, collection, query, where, getDocs } from '@angular/fire/firestore';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';

import { addIcons } from 'ionicons';
import { 
  happyOutline, calendarOutline, mailOutline, giftOutline,
  scaleOutline, bodyOutline, fitnessOutline, arrowBackOutline,
  cameraOutline, logOutOutline, chevronDownOutline, chevronForwardOutline,
  warningOutline, checkmarkOutline, createOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  styleUrls: ['./perfil.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonHeader, IonToolbar, IonIcon, IonModal]
})
export class PerfilPage implements OnDestroy {

  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);

  editando = false;
  cargando = true;
  uidUsuario: string | null = null;
  tabActual: 'personal' | 'preferencias' = 'personal';
  private authSub?: Subscription;
  private usuarioBackup: any = null;

  iconArrowBack = arrowBackOutline;
  iconCamera = cameraOutline;
  iconHappy = happyOutline;
  iconCalendar = calendarOutline;
  iconMail = mailOutline;
  iconGift = giftOutline;
  iconScale = scaleOutline;
  iconBody = bodyOutline;
  iconFitness = fitnessOutline;
  iconLogOut = logOutOutline;
  iconChevronDown = chevronDownOutline;
  iconChevronForward = chevronForwardOutline;
  iconCheckmark = checkmarkOutline;
  iconCreate = createOutline;
  iconWarning = warningOutline;

  usuario: any = {
    nombre: '',
    apellido: '',
    email: '',
    bio: '',
    avatar: 'assets/avatar-coach/avatar-hombre-1.webp',
    miembroDesde: '',
    fechaNacimientoFormateada: '',
    edad: 0,
    genero: '',
    peso: 0,
    altura: 0,
    xpTotal: 0,
    totalEntrenos: 0,
    rachaActual: 0,
    objetivo: 'Perder peso',
    experiencia: 'Principiante',
    lesiones: '',
    notificaciones: true
  };

  mostrarModalAvatares = false;

  avataresDisponibles = [
    'assets/avatar-coach/avatar-hombre-1.webp',
    'assets/avatar-coach/avatar-hombre-2.webp',
    'assets/avatar-coach/avatar-hombre-3.webp',
    'assets/avatar-coach/avatar-mujer-1.webp',
    'assets/avatar-coach/avatar-mujer-2.webp',
    'assets/avatar-coach/avatar-mujer-3.webp'
  ];

  modalMenuAbierto = false;
  menuTitulo = '';
  menuCampoTarget = '';
  menuOpciones: any[] = [];

  opcionesObjetivo = [
    { label: 'Perder peso', value: 'Perder peso' },
    { label: 'Aumentar músculo', value: 'Aumentar músculo' },
    { label: 'Recomposición corporal', value: 'Recomposición' },
    { label: 'Mejorar rendimiento', value: 'Rendimiento' }
  ];

  opcionesExperiencia = [
    { label: 'Principiante', value: 'Principiante' },
    { label: 'Intermedio', value: 'Intermedio' },
    { label: 'Avanzado', value: 'Avanzado' }
  ];

  modalAlertaAbierto = false;
  accionPendiente: 'logout' | 'navegacion' | 'none' = 'none';
  resolveSalida: ((value: boolean) => void) | null = null;

  constructor(
    private navCtrl: NavController,
    private authService: AuthService,
    private studentService: StudentService,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController,
    private alertCtrl: AlertController
  ) {
    addIcons({ 
      happyOutline, calendarOutline, mailOutline, giftOutline,
      scaleOutline, bodyOutline, fitnessOutline, arrowBackOutline,
      cameraOutline, logOutOutline, chevronDownOutline, chevronForwardOutline,
      warningOutline, checkmarkOutline, createOutline
    });
  }

  ionViewWillEnter() {
    if (this.authSub) this.authSub.unsubscribe();
    this.authSub = this.authService.user$.pipe(take(1)).subscribe(async user => {
      if (user) {
        this.uidUsuario = user.uid;
        await this.cargarDatosPerfil(user.uid, user.email || '');
      } else {
        this.cargando = false;
      }
    });
  }

  ngOnDestroy() {
    this.authSub?.unsubscribe();
  }

  async cargarDatosPerfil(uid: string, emailAuth: string) {
    this.cargando = true;
    try {
      const [datos, snapAprobados]: [any, any] = await Promise.all([
        runInInjectionContext(this.injector, () => this.studentService.obtenerMiPerfil(uid)),
        runInInjectionContext(this.injector, () => getDocs(query(
          collection(this.firestore, 'solicitudes_aprobacion'),
          where('alumnoId', '==', uid),
          where('estado', '==', 'aprobado')
        )))
      ]);

      const entrenosReales = snapAprobados?.size || 0;

      if (datos) {
        const edadCalculada = datos.edad || this.calcularEdad(datos.fechaNacimiento);

        this.usuario = {
          nombre: datos.nombre || 'Atleta',
          apellido: datos.apellido || '',
          email: datos.email || emailAuth,
          bio: datos.bio || '',
          avatar: normalizarAvatarUrl(datos.foto, 'assets/avatar-coach/avatar-hombre-1.webp'),
          miembroDesde: (datos.fechaRegistro || datos.createdAt)
            ? this.formatearFecha(datos.fechaRegistro || datos.createdAt)
            : '2026',
          fechaNacimientoFormateada: datos.fechaNacimiento
            ? this.formatearFechaCompleta(datos.fechaNacimiento)
            : 'No registrada',
          edad: edadCalculada,
          genero: datos.genero || datos.sexo || '',
          peso: Number(datos.peso) || 0,
          altura: Number(datos.altura) || 0,
          xpTotal: Number(datos.xpTotal) || 0,
          totalEntrenos: Math.max(entrenosReales, Number(datos.entrenamientosCompletados) || 0),
          rachaActual: Number(datos.rachaActual ?? datos.racha) || 0,
          objetivo: datos.objetivo || 'Perder peso',
          experiencia: datos.experiencia || datos.nivelExperiencia || 'Principiante',
          lesiones: datos.lesiones || datos.condiciones || '',
          notificaciones: datos.notificaciones !== false
        };
      }
    } catch (error) {
      console.error('Error cargando perfil:', error);
    } finally {
      this.cargando = false;
    }
  }

  onAvatarError() {
    this.usuario.avatar = 'assets/avatar-coach/avatar-hombre-1.webp';
  }

  private calcularEdad(fechaNac: any): number {
    if (!fechaNac) return 0;
    const birth = fechaNac.seconds ? new Date(fechaNac.seconds * 1000) : new Date(fechaNac);
    if (isNaN(birth.getTime())) return 0;
    const hoy = new Date();
    let edad = hoy.getFullYear() - birth.getFullYear();
    const m = hoy.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < birth.getDate())) {
      edad--;
    }
    return Math.max(0, edad);
  }

  regresar() {
    this.navCtrl.back();
  }

  abrirMenuOpciones(campo: string, titulo: string, opciones: any[]) {
    this.menuCampoTarget = campo;
    this.menuTitulo = titulo;
    this.menuOpciones = opciones;
    this.modalMenuAbierto = true;
  }

  seleccionarOpcion(valor: string) {
    this.usuario[this.menuCampoTarget] = valor;
    this.modalMenuAbierto = false;
  }

  abrirModalFoto() {
    if (this.editando) this.mostrarModalAvatares = true;
  }

  seleccionarAvatar(avatar: string) {
    this.usuario.avatar = avatar;
    this.mostrarModalAvatares = false;
  }

  alternarEdicion() {
    if (this.editando) {
      this.guardarCambios();
    } else {
      this.usuarioBackup = { ...this.usuario };
      this.editando = true;
    }
  }

  cancelarEdicion() {
    if (this.usuarioBackup) {
      this.usuario = { ...this.usuarioBackup };
      this.usuarioBackup = null;
    }
    this.editando = false;
  }

  async toggleNotificaciones() {
    this.usuario.notificaciones = !this.usuario.notificaciones;
    if (this.uidUsuario) {
      try {
        await runInInjectionContext(this.injector, () =>
          this.studentService.actualizarPerfil(this.uidUsuario!, {
            notificaciones: this.usuario.notificaciones
          })
        );
      } catch (e) {
        console.warn('Error actualizando notificaciones:', e);
      }
    }
  }

  async guardarCambios() {
    if (!this.uidUsuario) return;
    if (!this.usuario.nombre.trim()) {
      this.mostrarToast('El nombre no puede quedar vacío', 'warning');
      return;
    }

    const loading = await this.loadingCtrl.create({ message: 'Guardando...', mode: 'ios' });
    await loading.present();

    try {
      const datosActualizar = {
        nombre: this.usuario.nombre.trim(),
        apellido: this.usuario.apellido.trim(),
        peso: Number(this.usuario.peso) || 0,
        altura: Number(this.usuario.altura) || 0,
        foto: this.usuario.avatar,
        bio: this.usuario.bio.trim(),
        objetivo: this.usuario.objetivo,
        experiencia: this.usuario.experiencia,
        lesiones: this.usuario.lesiones.trim()
      };

      await runInInjectionContext(this.injector, () =>
        this.studentService.actualizarPerfil(this.uidUsuario!, datosActualizar)
      );
      this.mostrarToast('Perfil actualizado correctamente', 'success');
      this.editando = false;
      this.usuarioBackup = null;
    } catch (error) {
      this.mostrarToast('Error al actualizar el perfil', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  formatearFecha(timestamp: any) {
    if (!timestamp) return '';
    const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
    return date.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
  }

  formatearFechaCompleta(timestamp: any) {
    if (!timestamp) return '';
    const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
    return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  async ionViewCanLeave(): Promise<boolean> {
    if (this.editando) {
      this.accionPendiente = 'navegacion';
      this.modalAlertaAbierto = true;
      return new Promise((resolve) => {
        this.resolveSalida = resolve;
      });
    }
    return true;
  }

  intentarCerrarSesion() {
    if (this.editando) {
      this.accionPendiente = 'logout';
      this.modalAlertaAbierto = true;
    } else {
      this.ejecutarLogout();
    }
  }

  confirmarSalida() {
    this.modalAlertaAbierto = false;
    this.cancelarEdicion();

    setTimeout(() => {
      if (this.accionPendiente === 'logout') {
        this.ejecutarLogout();
      } else if (this.accionPendiente === 'navegacion' && this.resolveSalida) {
        this.resolveSalida(true);
      }
      this.limpiarEstadoAlerta();
    }, 250);
  }

  cancelarSalida() {
    this.modalAlertaAbierto = false;

    setTimeout(() => {
      if (this.accionPendiente === 'navegacion' && this.resolveSalida) {
        this.resolveSalida(false);
      }
      this.limpiarEstadoAlerta();
    }, 250);
  }

  limpiarEstadoAlerta() {
    this.accionPendiente = 'none';
    this.resolveSalida = null;
  }

  ejecutarLogout() {
    this.authService.logout();
    this.navCtrl.navigateRoot('/login');
  }

  async confirmarEliminarCuenta() {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar cuenta',
      message: 'Esta acción eliminará permanentemente tu perfil, historial de entrenamientos y nutrición.',
      mode: 'ios',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar cuenta',
          role: 'destructive',
          handler: () => {
            this.mostrarToast('Solicitud de baja enviada. Cerrando sesión...', 'medium');
            setTimeout(() => this.ejecutarLogout(), 1400);
          }
        }
      ]
    });
    await alert.present();
  }

  async mostrarToast(msj: string, color: string) {
    const t = await this.toastCtrl.create({ message: msj, duration: 2200, color, mode: 'ios', position: 'top' });
    t.present();
  }

  get alturaFormateada(): string {
    if (!this.usuario.altura) return '0.00';
    const metros = this.usuario.altura > 3 ? this.usuario.altura / 100 : this.usuario.altura;
    return metros.toFixed(2);
  }

  get bmi() {
    if (!this.usuario.peso || !this.usuario.altura) return 0;
    const alturaMetros = this.usuario.altura > 3 ? this.usuario.altura / 100 : this.usuario.altura;
    return parseFloat((this.usuario.peso / (alturaMetros * alturaMetros)).toFixed(1));
  }

  get imcEstado(): string {
    const imc = this.bmi;
    if (imc === 0) return 'Sin datos';
    if (imc < 18.5) return 'Bajo peso';
    if (imc < 25) return 'Saludable';
    if (imc < 30) return 'Sobrepeso';
    return 'Obesidad';
  }

  get imcTextColor(): string {
    const imc = this.bmi;
    if (imc === 0) return 'text-slate-400';
    if (imc < 18.5) return 'text-sky-600';
    if (imc < 25) return 'text-emerald-600';
    if (imc < 30) return 'text-amber-600';
    return 'text-rose-600';
  }
}
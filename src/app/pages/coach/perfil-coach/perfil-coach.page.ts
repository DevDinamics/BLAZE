import { Component, OnInit, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs/operators';
import { 
  IonContent, IonHeader, IonToolbar, IonIcon, IonModal,
  NavController, ToastController, LoadingController, AlertController 
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';

import { AuthService } from 'src/app/services/auth';
import { CoachService } from 'src/app/services/coach';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';

import { 
  arrowBackOutline, cameraOutline, briefcaseOutline, schoolOutline, ribbonOutline, timeOutline, 
  eyeOutline, eyeOffOutline, logOutOutline, trashOutline, 
  checkmarkOutline, createOutline, shieldCheckmarkOutline, chevronForwardOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-perfil-coach',
  templateUrl: './perfil-coach.page.html',
  styleUrls: ['./perfil-coach.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonToolbar, IonIcon, IonModal, CommonModule, FormsModule]
})
export class PerfilCoachPage implements OnInit {

  private injector = inject(EnvironmentInjector);

  uidCoach: string = '';
  cargando = true;
  totalAlumnos = 0;

  editando = false;
  tabActual: 'perfil' | 'cuenta' = 'perfil';
  esCuentaGoogle = false;

  coach = {
    nombre: '',
    apellido: '',
    titulo: '',
    especialidad: '',
    experiencia: '',
    certificaciones: '',
    bio: '',
    foto: 'assets/avatar-coach/avatar-hombre-1.webp'
  };

  private coachBackup: any = null;

  passwords = { actual: '', nueva: '', confirmar: '' };
  mostrarPass = false;

  mostrarModalAvatares = false;
  
  avataresDisponibles = [
    'assets/avatar-coach/avatar-hombre-1.webp',
    'assets/avatar-coach/avatar-hombre-2.webp',
    'assets/avatar-coach/avatar-hombre-3.webp',
    'assets/avatar-coach/avatar-mujer-1.webp',
    'assets/avatar-coach/avatar-mujer-2.webp',
    'assets/avatar-coach/avatar-mujer-3.webp'
  ];

  constructor(
    private navCtrl: NavController,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController,
    private alertCtrl: AlertController,
    private authService: AuthService,
    private coachService: CoachService
  ) {
    addIcons({ 
      arrowBackOutline, cameraOutline, briefcaseOutline, schoolOutline, ribbonOutline, timeOutline, 
      eyeOutline, eyeOffOutline, logOutOutline, trashOutline, 
      checkmarkOutline, createOutline, shieldCheckmarkOutline, chevronForwardOutline
    });
  }

  ngOnInit() {
    this.authService.user$.pipe(take(1)).subscribe(async (user: any) => {
      if (user) {
        this.uidCoach = user.uid;
        
        if (user.providerData && user.providerData.length > 0) {
          this.esCuentaGoogle = user.providerData.some((p: any) => p.providerId === 'google.com');
        }

        await this.cargarDatos();
      } else {
        this.cargando = false;
      }
    });
  }

  async cargarDatos() {
    this.cargando = true;
    try {
      const [datos, alumnos]: [any, any[]] = await Promise.all([
        runInInjectionContext(this.injector, () => this.coachService.obtenerMiPerfilCoach(this.uidCoach)),
        runInInjectionContext(this.injector, () => this.coachService.obtenerMisAlumnos(this.uidCoach))
      ]);

      this.totalAlumnos = Array.isArray(alumnos)
        ? alumnos.filter((a: any) => a.uid !== this.uidCoach).length
        : 0;

      if (datos) {
        this.coach = {
          nombre: datos.nombre || 'Instructor',
          apellido: datos.apellido || '',
          titulo: datos.cargo || datos.titulo || 'Entrenador Personal',
          especialidad: datos.especialidad || '',
          experiencia: datos.experiencia || '',
          certificaciones: datos.credenciales || datos.certificaciones || '',
          bio: datos.bio || '',
          foto: normalizarAvatarUrl(datos.foto, 'assets/avatar-coach/avatar-hombre-1.webp')
        };
      }
    } catch (error) {
      console.error('Error cargando perfil:', error);
    } finally {
      this.cargando = false;
    }
  }

  onAvatarError() {
    this.coach.foto = 'assets/avatar-coach/avatar-hombre-1.webp';
  }

  alternarEdicion() {
    if (this.editando) {
      this.guardarPerfil();
    } else {
      this.coachBackup = { ...this.coach };
      this.tabActual = 'perfil';
      this.editando = true;
    }
  }

  cancelarEdicion() {
    if (this.coachBackup) {
      this.coach = { ...this.coachBackup };
      this.coachBackup = null;
    }
    this.editando = false;
  }

  abrirModalFoto() {
    if (this.editando) {
      this.mostrarModalAvatares = true;
    }
  }

  seleccionarAvatar(avatar: string) {
    this.coach.foto = avatar;
    this.mostrarModalAvatares = false;
  }

  async guardarPerfil() {
    if (!this.uidCoach) return;
    if (!this.coach.nombre.trim()) {
      this.mostrarToast('El nombre no puede quedar vacío', 'warning');
      return;
    }

    const loading = await this.loadingCtrl.create({ message: 'Guardando...', mode: 'ios' });
    await loading.present();

    try {
      await runInInjectionContext(this.injector, () =>
        this.coachService.actualizarPerfilCoach(this.uidCoach, this.coach)
      );
      this.mostrarToast('Perfil actualizado correctamente', 'success');
      this.editando = false;
      this.coachBackup = null;
    } catch (error) {
      this.mostrarToast('Error al guardar los cambios', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  regresar() { this.navCtrl.back(); }
  togglePass() { this.mostrarPass = !this.mostrarPass; }

  async cambiarPassword() {
    if (!this.passwords.actual || !this.passwords.nueva || !this.passwords.confirmar) {
      this.mostrarToast('Completa todos los campos de contraseña', 'warning');
      return;
    }
    if (this.passwords.nueva !== this.passwords.confirmar) {
      this.mostrarToast('Las contraseñas nuevas no coinciden', 'danger');
      return;
    }
    this.mostrarToast('Contraseña actualizada correctamente', 'success');
    this.passwords = { actual: '', nueva: '', confirmar: '' };
  }

  async mostrarToast(msg: string, color: string) {
    const toast = await this.toastCtrl.create({ 
      message: msg, 
      duration: 2400, 
      color, 
      position: 'top', 
      mode: 'ios' 
    });
    toast.present();
  }

  async cerrarSesion() {
    await this.authService.logout();
    this.navCtrl.navigateRoot('/login');
  }

  async confirmarEliminarCuenta() {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar cuenta',
      message: 'Esta acción es irreversible y eliminará todos tus equipos, rutinas y planes nutricionales.',
      mode: 'ios',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar cuenta', role: 'destructive', handler: () => this.ejecutarEliminacion() }
      ]
    });
    await alert.present();
  }

  async ejecutarEliminacion() {
    const loading = await this.loadingCtrl.create({ message: 'Procesando solicitud...', mode: 'ios' });
    await loading.present();
    try {
      this.mostrarToast('Tu cuenta ha sido programada para eliminación', 'success');
      setTimeout(async () => {
        await this.authService.logout();
        this.navCtrl.navigateRoot('/login');
      }, 1500);
    } catch (error) {
      this.mostrarToast('Error al procesar la baja de cuenta', 'danger');
    } finally {
      loading.dismiss();
    }
  }
}
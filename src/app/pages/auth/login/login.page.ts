import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import {
  IonContent, IonIcon, IonModal, IonSpinner,
  NavController, ToastController
} from '@ionic/angular/standalone';

import { AuthService } from 'src/app/services/auth';
import { PwaInstallService } from 'src/app/services/pwa-install.service';
import { addIcons } from 'ionicons';
import {
  mailOutline, lockClosedOutline, eyeOutline, eyeOffOutline,
  arrowForwardOutline, logoGoogle, checkmarkCircleOutline,
  alertCircleOutline, keyOutline, downloadOutline, shareOutline, addCircleOutline
} from 'ionicons/icons';

import { Auth, signInWithEmailAndPassword, sendPasswordResetEmail } from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonContent, IonIcon, IonModal, IonSpinner]
})
export class LoginPage {

  public pwaService = inject(PwaInstallService);

  credenciales = { email: '', password: '' };

  mostrarPassword = false;
  cargando = false;
  cargandoGoogle = false;

  modalRecuperarAbierto = false;
  emailRecuperacion = '';
  enviandoCorreo = false;

  // Modal instructivo de instalación para iPhone (Safari iOS)
  modalGuiaIosAbierto = false;

  private readonly dominiosBloqueados = new Set([
    'yopmail.com', 'temp-mail.org', '10minutemail.com',
    'guerrillamail.com', 'mailinator.com', 'sharklasers.com'
  ]);

  iconMail = mailOutline;
  iconLock = lockClosedOutline;
  iconEye = eyeOutline;
  iconEyeOff = eyeOffOutline;
  iconArrow = arrowForwardOutline;
  iconGoogle = logoGoogle;
  iconKey = keyOutline;
  iconDownload = downloadOutline;
  iconShare = shareOutline;
  iconAddCircle = addCircleOutline;

  constructor(
    private auth: Auth,
    private firestore: Firestore,
    private navCtrl: NavController,
    private toastCtrl: ToastController,
    private authService: AuthService
  ) {
    addIcons({
      mailOutline, lockClosedOutline, eyeOutline, eyeOffOutline,
      arrowForwardOutline, logoGoogle, checkmarkCircleOutline,
      alertCircleOutline, keyOutline, downloadOutline, shareOutline, addCircleOutline
    });
  }

  async instalarApp() {
    const resultado = await this.pwaService.dispararInstalacion();
    if (resultado === 'ios') {
      this.modalGuiaIosAbierto = true;
    } else if (resultado === 'accepted') {
      this.mostrarMensaje('Instalando Blaze en tu dispositivo...', 'success');
    }
  }

  esEmailSeguro(email: string): boolean {
    const limpio = email.trim().toLowerCase();
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regex.test(limpio)) return false;
    const dominio = limpio.split('@')[1];
    return !this.dominiosBloqueados.has(dominio);
  }

  abrirModalRecuperar() {
    this.emailRecuperacion = this.credenciales.email.trim() || '';
    this.modalRecuperarAbierto = true;
  }

  async enviarCorreoRecuperacion() {
    const emailLimpio = this.emailRecuperacion.trim().toLowerCase();

    if (!emailLimpio || !this.esEmailSeguro(emailLimpio)) {
      this.mostrarMensaje('Ingresa un correo electrónico válido.', 'warning');
      return;
    }

    this.enviandoCorreo = true;

    try {
      await sendPasswordResetEmail(this.auth, emailLimpio);
      this.modalRecuperarAbierto = false;
      this.mostrarMensaje('Si el correo está registrado, recibirás un enlace en breve.', 'success');
    } catch (error: any) {
      if (error.code === 'auth/too-many-requests') {
        this.mostrarMensaje('Demasiados intentos. Espera unos minutos e intenta de nuevo.', 'warning');
      } else {
        this.modalRecuperarAbierto = false;
        this.mostrarMensaje('Si el correo está registrado, recibirás un enlace en breve.', 'success');
      }
    } finally {
      this.enviandoCorreo = false;
    }
  }

  async login() {
    if (this.cargando || this.cargandoGoogle) return;

    const emailLimpio = this.credenciales.email.trim().toLowerCase();
    const password = this.credenciales.password;

    if (!emailLimpio || !password) {
      this.mostrarMensaje('Ingresa tu correo electrónico y contraseña.', 'warning');
      return;
    }

    if (!this.esEmailSeguro(emailLimpio)) {
      this.mostrarMensaje('Usa un proveedor de correo electrónico válido.', 'warning');
      return;
    }

    this.cargando = true;

    try {
      const userCredential = await signInWithEmailAndPassword(this.auth, emailLimpio, password);

      if (!userCredential.user.emailVerified) {
        this.mostrarMensaje('Verifica tu correo haciendo clic en el enlace que te enviamos.', 'warning');
        await this.auth.signOut();
        this.cargando = false;
        return;
      }

      this.credenciales.password = '';
      await this.redirigirPorRol(userCredential.user.uid);

    } catch (error: any) {
      this.cargando = false;
      this.manejarErrorFirebase(error.code);
    }
  }

  async loginGoogle() {
    if (this.cargando || this.cargandoGoogle) return;

    this.cargandoGoogle = true;
    try {
      const user = await this.authService.loginConGoogle();
      if (user?.uid) {
        await this.redirigirPorRol(user.uid);
      } else {
        this.cargandoGoogle = false;
      }
    } catch (error: any) {
      this.cargandoGoogle = false;
      if (error.code !== 'auth/popup-closed-by-user') {
        this.mostrarMensaje('No se pudo completar el inicio con Google.', 'danger');
      }
    }
  }

  async redirigirPorRol(uid: string) {
    try {
      const userDocRef = doc(this.firestore, 'usuarios', uid);
      const userDocSnap = await getDoc(userDocRef);

      this.cargando = false;
      this.cargandoGoogle = false;

      if (!userDocSnap.exists()) {
        this.navCtrl.navigateRoot('/onboarding');
        return;
      }

      const data = userDocSnap.data();
      const rol = data['rol'];
      const onboardingComplete = data['onboardingComplete'];

      if (!onboardingComplete || rol === 'pendiente') {
        this.navCtrl.navigateRoot('/onboarding');
        return;
      }

      if (rol === 'coach') {
        this.navCtrl.navigateRoot('/coach/dashboard');
      } else if (rol === 'alumno' || rol === 'atleta') {
        this.navCtrl.navigateRoot('/entreno');
      } else {
        await this.auth.signOut();
        this.mostrarMensaje('Tu cuenta no tiene un rol válido asignado.', 'danger');
      }

    } catch (error) {
      console.error('Error al leer el perfil:', error);
      this.cargando = false;
      this.cargandoGoogle = false;
      this.mostrarMensaje('Error de conexión al validar tu perfil.', 'danger');
    }
  }

  async mostrarMensaje(mensaje: string, color: 'success' | 'warning' | 'danger') {
    const toast = await this.toastCtrl.create({
      message: mensaje,
      duration: 3200,
      position: 'top',
      mode: 'ios',
      color,
      icon: color === 'success' ? 'checkmark-circle-outline' : 'alert-circle-outline'
    });
    toast.present();
  }

  manejarErrorFirebase(codigoError: string) {
    let mensaje = 'Ocurrió un error al iniciar sesión.';
    if (['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password'].includes(codigoError)) {
      mensaje = 'Correo o contraseña incorrectos.';
    } else if (codigoError === 'auth/too-many-requests') {
      mensaje = 'Demasiados intentos fallidos. Intenta más tarde.';
    } else if (codigoError === 'auth/user-disabled') {
      mensaje = 'Esta cuenta ha sido deshabilitada.';
    }
    this.mostrarMensaje(mensaje, 'danger');
  }
}
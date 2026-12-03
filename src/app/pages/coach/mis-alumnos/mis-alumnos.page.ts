import { Component, OnDestroy, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';

import {
  NavController, LoadingController, AlertController, ToastController,
  IonHeader, IonToolbar, IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/angular/standalone';

import { addIcons } from 'ionicons';
import {
  arrowBackOutline, searchOutline, personOutline, scaleOutline, bodyOutline,
  fitnessOutline, closeOutline, barbellOutline, restaurantOutline, starOutline,
  mailOutline, calendarOutline, flagOutline, chatbubblesOutline, trashOutline,
  alertCircleOutline, flameOutline, chevronForwardOutline
} from 'ionicons/icons';

import {
  Firestore, collection, query, where, getDocs,
  writeBatch, doc, updateDoc, arrayRemove
} from '@angular/fire/firestore';

import { AuthService } from 'src/app/services/auth';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';

@Component({
  selector: 'app-mis-alumnos',
  templateUrl: './mis-alumnos.page.html',
  styleUrls: ['./mis-alumnos.page.scss'],
  standalone: true,
  imports: [IonSpinner, 
    CommonModule, FormsModule, DatePipe,
    IonHeader, IonToolbar, IonContent, IonIcon, IonModal
  ]
})
export class MisAlumnosPage implements OnDestroy {

  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);
  private router = inject(Router);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

  cargando = true;
  private suscripcionAuth?: Subscription;
  coachId: string | null = null;

  todosLosAlumnos: any[] = [];
  alumnosFiltrados: any[] = [];
  textoBusqueda = '';

  mostrarExpediente = false;
  alumnoSeleccionado: any = null;

  iconArrowBack = arrowBackOutline;
  iconSearch = searchOutline;
  iconPerson = personOutline;
  iconMail = mailOutline;
  iconClose = closeOutline;
  iconStar = starOutline;
  iconCalendar = calendarOutline;
  iconFlag = flagOutline;
  iconScale = scaleOutline;
  iconBody = bodyOutline;
  iconFitness = fitnessOutline;
  iconChatbubbles = chatbubblesOutline;
  iconBarbell = barbellOutline;
  iconRestaurant = restaurantOutline;
  iconTrash = trashOutline;
  iconAlert = alertCircleOutline;
  iconFlame = flameOutline;
  iconChevron = chevronForwardOutline;

  constructor(
    private navCtrl: NavController,
    private authService: AuthService,
    private loadingCtrl: LoadingController,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController
  ) {
    addIcons({
      arrowBackOutline, searchOutline, personOutline, scaleOutline, bodyOutline,
      fitnessOutline, closeOutline, barbellOutline, restaurantOutline, starOutline,
      mailOutline, calendarOutline, flagOutline, chatbubblesOutline, trashOutline,
      alertCircleOutline, flameOutline, chevronForwardOutline
    });
  }

  ionViewWillEnter() {
    this.suscripcionAuth?.unsubscribe();
    this.suscripcionAuth = this.authService.user$.pipe(take(1)).subscribe(user => {
      if (user) {
        this.coachId = user.uid;
        this.cargarAlumnos();
      } else {
        this.cargando = false;
      }
    });
  }

  ngOnDestroy() {
    this.suscripcionAuth?.unsubscribe();
  }

  onImgError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
  }

  async cargarAlumnos() {
    if (!this.coachId) return;
    this.cargando = true;

    try {
      const q = query(
        collection(this.firestore, 'usuarios'),
        where('coachId', '==', this.coachId)
      );

      const snapshot = await runInInjectionContext(this.injector, () => getDocs(q));

      const todos = snapshot.docs.map(d => {
        const data = d.data();
        const fechaRaw = data['fechaRegistro'] || data['createdAt'];
        return {
          uid: d.id,
          id: d.id,
          nombre: data['nombre'] || 'Sin Nombre',
          apellido: data['apellido'] || '',
          email: data['email'] || '',
          foto: normalizarAvatarUrl(data['foto'], this.avatarFallback),
          peso: Number(data['peso']) || 0,
          altura: Number(data['altura']) || 0,
          objetivo: data['objetivo'] || 'No definido',
          experiencia: data['experiencia'] || data['nivelExperiencia'] || 'Principiante',
          lesiones: data['lesiones'] || data['condiciones'] || '',
          bio: data['bio'] || '',
          rachaActual: Number(data['rachaActual'] ?? data['racha']) || 0,
          xpTotal: Number(data['xpTotal']) || 0,
          equipoId: data['equipoId'] || null,
          eliminado: data['eliminado'] === true,
          fechaRegistro: fechaRaw?.toDate ? fechaRaw.toDate() : (fechaRaw ? new Date(fechaRaw) : new Date()),
          vistoPorCoach: data['vistoPorCoach'] !== undefined ? data['vistoPorCoach'] : true,
          rol: data['rol']
        };
      });

      this.todosLosAlumnos = todos.filter((u: any) =>
        (u.rol === 'alumno' || u.rol === 'atleta') &&
        Boolean(u.equipoId) &&
        !u.eliminado
      );

      this.aplicarFiltro();
      await this.marcarAlumnosComoVistos();
    } catch (error) {
      console.error('Error al cargar alumnos:', error);
    } finally {
      this.cargando = false;
    }
  }

  async marcarAlumnosComoVistos() {
    if (!this.coachId || this.todosLosAlumnos.length === 0) return;

    const batch = writeBatch(this.firestore);
    let requiereActualizacion = false;

    this.todosLosAlumnos.forEach(alumno => {
      if (alumno.vistoPorCoach === false) {
        const alumnoRef = doc(this.firestore, 'usuarios', alumno.uid);
        batch.update(alumnoRef, { vistoPorCoach: true });
        requiereActualizacion = true;
      }
    });

    if (requiereActualizacion) {
      try {
        await runInInjectionContext(this.injector, () => batch.commit());
      } catch (error) {
        console.error('Error al limpiar las notificaciones:', error);
      }
    }
  }

  aplicarFiltro() {
    const q = this.textoBusqueda.trim().toLowerCase();
    if (!q) {
      this.alumnosFiltrados = [...this.todosLosAlumnos];
      return;
    }
    this.alumnosFiltrados = this.todosLosAlumnos.filter(a =>
      `${a.nombre} ${a.apellido}`.toLowerCase().includes(q) ||
      (a.objetivo || '').toLowerCase().includes(q) ||
      (a.email || '').toLowerCase().includes(q)
    );
  }

  limpiarBusqueda() {
    this.textoBusqueda = '';
    this.aplicarFiltro();
  }

  abrirExpediente(alumno: any) {
    this.alumnoSeleccionado = alumno;
    this.mostrarExpediente = true;
  }

  cerrarExpediente() {
    this.mostrarExpediente = false;
    setTimeout(() => {
      if (!this.mostrarExpediente) this.alumnoSeleccionado = null;
    }, 300);
  }

  regresar() {
    this.navCtrl.back();
  }

  iniciarChatConAlumno() {
    const alumno = this.alumnoSeleccionado;
    this.cerrarExpediente();
    setTimeout(() => {
      this.router.navigate(['/sala-chat'], {
        state: { contacto: alumno }
      });
    }, 150);
  }

  irACrearRutina() {
    const alumnoId = this.alumnoSeleccionado?.uid;
    this.cerrarExpediente();
    setTimeout(() => {
      this.router.navigate(['/coach/crear-rutina'], {
        queryParams: { preselectAlumno: alumnoId }
      });
    }, 150);
  }

  irACrearDieta() {
    const alumnoId = this.alumnoSeleccionado?.uid;
    this.cerrarExpediente();
    setTimeout(() => {
      this.router.navigate(['/coach/crear-dieta'], {
        queryParams: { preselectAlumno: alumnoId }
      });
    }, 150);
  }

  async confirmarEliminarAlumno() {
    const alumno = this.alumnoSeleccionado;
    if (!alumno) return;

    const alert = await this.alertCtrl.create({
      mode: 'ios',
      header: 'Remover del equipo',
      message: `¿Desvincular a ${alumno.nombre} ${alumno.apellido}? Su cuenta permanecerá activa pero ya no aparecerá en tu directorio.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Remover',
          role: 'destructive',
          handler: () => this.eliminarAlumno(alumno)
        }
      ]
    });

    await alert.present();
  }

  private async eliminarAlumno(alumno: any) {
    const loading = await this.loadingCtrl.create({
      message: 'Desvinculando...',
      spinner: 'crescent',
      mode: 'ios'
    });
    await loading.present();

    try {
      const batch = writeBatch(this.firestore);
      const alumnoRef = doc(this.firestore, 'usuarios', alumno.uid);
      batch.update(alumnoRef, {
        coachId: null,
        equipoId: null,
        nombreEquipo: null
      });

      if (alumno.equipoId) {
        const equipoRef = doc(this.firestore, 'equipos', alumno.equipoId);
        batch.update(equipoRef, {
          miembros: arrayRemove(alumno.uid)
        });
      }

      await runInInjectionContext(this.injector, () => batch.commit());

      this.todosLosAlumnos = this.todosLosAlumnos.filter(a => a.uid !== alumno.uid);
      this.aplicarFiltro();
      this.cerrarExpediente();

      const t = await this.toastCtrl.create({
        message: `${alumno.nombre} fue removido del equipo`,
        duration: 2200,
        color: 'medium',
        position: 'top',
        mode: 'ios'
      });
      await t.present();
    } catch (error) {
      console.error('Error al remover alumno:', error);
    } finally {
      await loading.dismiss();
    }
  }

  get alturaFormateada(): string {
    if (!this.alumnoSeleccionado?.altura) return '—';
    const metros = this.alumnoSeleccionado.altura > 3
      ? this.alumnoSeleccionado.altura / 100
      : this.alumnoSeleccionado.altura;
    return `${metros.toFixed(2)} m`;
  }

  get bmi(): number {
    if (!this.alumnoSeleccionado?.peso || !this.alumnoSeleccionado?.altura) return 0;
    const alturaMetros = this.alumnoSeleccionado.altura > 3
      ? this.alumnoSeleccionado.altura / 100
      : this.alumnoSeleccionado.altura;
    return parseFloat((this.alumnoSeleccionado.peso / (alturaMetros * alturaMetros)).toFixed(1));
  }

  get imcEstado(): string {
    const imc = this.bmi;
    if (imc === 0) return 'Sin datos';
    if (imc < 18.5) return 'Bajo peso';
    if (imc < 25) return 'Saludable';
    if (imc < 30) return 'Sobrepeso';
    return 'Obesidad';
  }

  get imcColorClass(): string {
    const imc = this.bmi;
    if (imc === 0) return 'text-slate-400';
    if (imc < 18.5) return 'text-sky-600';
    if (imc < 25) return 'text-emerald-600';
    if (imc < 30) return 'text-amber-600';
    return 'text-rose-600';
  }
}
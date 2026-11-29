import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs/operators';

import { 
  IonContent, IonHeader, IonToolbar, IonIcon, IonModal, 
  NavController, ToastController, LoadingController 
} from '@ionic/angular/standalone';

import { AuthService } from 'src/app/services/auth';
import { CoachService } from 'src/app/services/coach';
import { addIcons } from 'ionicons';
import { 
  arrowBackOutline, peopleOutline, addOutline, lockClosedOutline,
  ellipsisHorizontal, alertCircleOutline, checkmarkOutline, 
  copyOutline, shareOutline, keyOutline,
  closeOutline, createOutline, trashOutline, chevronForwardOutline, arrowForwardOutline
} from 'ionicons/icons';

import { Firestore, collection, query, where, getDocs } from '@angular/fire/firestore';

@Component({
  selector: 'app-equipos',
  templateUrl: './equipos.page.html',
  styleUrls: ['./equipos.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonHeader, IonToolbar, IonIcon, IonModal]
})
export class EquiposPage implements OnInit {

  private firestore = inject(Firestore);

  uidCoach: string | null = null;
  
  miPlan = {
    nombre: 'Plan Starter', 
    tipo: 'starter',
    maxEquipos: 1, 
    maxMiembrosPorEquipo: 5
  };

  equipos: any[] = [];
  cargando = true;
  codigoCopiado: string | null = null;

  mostrarModalPro = false;
  mostrarModalOpciones = false;
  equipoSeleccionado: any = null;

  mostrarModalFormEquipo = false;
  modoFormEquipo: 'crear' | 'editar' = 'crear';
  tempEquipo = { id: '', nombre: '', desc: '' };

  mostrarModalBorrar = false;
  equipoParaBorrar: any = null;

  constructor(
    private navCtrl: NavController,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController,
    private authService: AuthService,
    private coachService: CoachService
  ) {
    addIcons({ 
      arrowBackOutline, peopleOutline, addOutline, lockClosedOutline,
      ellipsisHorizontal, alertCircleOutline, checkmarkOutline,
      copyOutline, shareOutline, keyOutline,
      closeOutline, createOutline, trashOutline, chevronForwardOutline, arrowForwardOutline
    });
  }

  ngOnInit() {
    this.authService.user$.pipe(take(1)).subscribe(async user => {
      if (user) {
        this.uidCoach = user.uid;
        await this.cargarPerfilYEquipos();
      } else {
        this.cargando = false;
      }
    });
  }

  async cargarPerfilYEquipos() {
    if (!this.uidCoach) return;
    this.cargando = true;
    try {
      const listaEquipos = await this.coachService.obtenerMisEquipos(this.uidCoach);

      this.equipos = await Promise.all(
        listaEquipos.map(async (equipo: any) => {
          const qMiembros = query(
            collection(this.firestore, 'usuarios'),
            where('coachId', '==', this.uidCoach),
            where('equipoId', '==', equipo.id)
          );
          const snapMiembros = await getDocs(qMiembros);
          
          return {
            ...equipo,
            cantidadMiembrosReales: snapMiembros.size 
          };
        })
      );
    } catch (error) {
      console.error('Error cargando equipos:', error);
    } finally {
      this.cargando = false;
    }
  }

  regresar() {
    this.navCtrl.back();
  }

  // ── MODAL FORMULARIO: CREAR / EDITAR ──
  crearNuevoEquipo() {
    if (this.equipos.length >= this.miPlan.maxEquipos) {
      this.mostrarModalPro = true;
      return;
    }
    this.modoFormEquipo = 'crear';
    this.tempEquipo = { id: '', nombre: '', desc: '' };
    this.mostrarModalFormEquipo = true;
  }

  editarNombreEquipo() {
    const equipo = this.equipoSeleccionado;
    this.mostrarModalOpciones = false;
    if (equipo) {
      setTimeout(() => {
        this.modoFormEquipo = 'editar';
        this.tempEquipo = { id: equipo.id, nombre: equipo.nombre, desc: equipo.descripcion || '' };
        this.mostrarModalFormEquipo = true;
      }, 300);
    }
  }

  cerrarModalFormEquipo() {
    this.mostrarModalFormEquipo = false;
  }

  async confirmarFormEquipo() {
    if (!this.tempEquipo.nombre.trim()) {
      this.mostrarToast('Escribe un nombre para el equipo', 'warning');
      return;
    }
    
    this.cerrarModalFormEquipo();

    if (this.modoFormEquipo === 'crear') {
      await this.guardarEquipoEnNube(this.tempEquipo.nombre.trim(), this.tempEquipo.desc.trim());
    } else {
      await this.coachService.actualizarEquipo(this.tempEquipo.id, this.tempEquipo.nombre.trim());
      this.mostrarToast('Nombre actualizado', 'success');
      await this.cargarPerfilYEquipos();
    }
  }

  async guardarEquipoEnNube(nombre: string, desc: string) {
    if (!this.uidCoach) return;
    const loading = await this.loadingCtrl.create({ message: 'Creando grupo...', mode: 'ios' });
    await loading.present();

    try {
      await this.coachService.crearEquipo(nombre, this.uidCoach, this.miPlan.tipo);
      await this.cargarPerfilYEquipos();
      this.mostrarToast('Equipo creado correctamente', 'success');
    } catch (error) {
      console.error(error);
      this.mostrarToast('Error al crear el equipo', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  // ── MODAL OPCIONES ──
  opcionesEquipo(equipo: any) {
    this.equipoSeleccionado = equipo;
    this.mostrarModalOpciones = true;
  }

  cerrarOpciones() {
    this.mostrarModalOpciones = false;
    setTimeout(() => {
      if (!this.mostrarModalOpciones) this.equipoSeleccionado = null;
    }, 350);
  }

  // ── MODAL ELIMINAR ──
  iniciarBorradoEquipo() {
    const equipo = this.equipoSeleccionado;
    if (equipo) {
      this.confirmarBorrar(equipo);
    }
  }

  confirmarBorrar(equipo: any) {
    if (!equipo?.id) {
      this.mostrarToast('Error: identificador de equipo no disponible', 'danger');
      return;
    }
    this.mostrarModalOpciones = false; 
    this.equipoParaBorrar = equipo;
    
    setTimeout(() => {
      this.mostrarModalBorrar = true;
    }, 300);
  }

  cerrarModalBorrar() {
    this.mostrarModalBorrar = false;
    this.equipoParaBorrar = null;
  }

  async confirmarBorradoReal() {
    const equipo = this.equipoParaBorrar;
    this.cerrarModalBorrar();
    if (!equipo) return;

    const loading = await this.loadingCtrl.create({ message: 'Eliminando...', mode: 'ios' });
    await loading.present();
    
    try {
      await this.coachService.eliminarEquipo(equipo.id, equipo.miembros || []);
      this.mostrarToast('Equipo eliminado', 'medium');
      await this.cargarPerfilYEquipos();
    } catch (error) {
      console.error('Error al borrar:', error);
      this.mostrarToast('Error al eliminar', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  async copiarCodigo(codigo: string) {
    await navigator.clipboard.writeText(codigo);
    this.codigoCopiado = codigo;
    this.mostrarToast('Código copiado al portapapeles', 'success');
    setTimeout(() => {
      if (this.codigoCopiado === codigo) this.codigoCopiado = null;
    }, 2000);
  }

  async compartirCodigo(equipo: any) {
    const texto = `Únete a mi grupo de entrenamiento "${equipo.nombre}" en la app usando el código: ${equipo.codigo}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: equipo.nombre, text: texto });
      } catch {
        // Usuario canceló el diálogo nativo
      }
    } else {
      await this.copiarCodigo(equipo.codigo);
    }
  }

  async mostrarToast(mensaje: string, color: string) {
    const toast = await this.toastCtrl.create({
      message: mensaje,
      duration: 2000,
      color,
      position: 'top',
      mode: 'ios'
    });
    toast.present();
  }
}
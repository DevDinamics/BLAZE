import { Component, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs/operators';

import { 
  IonContent, IonHeader, IonToolbar, IonIcon, IonModal, 
  NavController, ToastController, LoadingController, AlertController
} from '@ionic/angular/standalone';

import { AuthService } from 'src/app/services/auth';
import { CoachService } from 'src/app/services/coach';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';
import { addIcons } from 'ionicons';
import { 
  arrowBackOutline, peopleOutline, addOutline, lockClosedOutline,
  ellipsisHorizontal, alertCircleOutline, checkmarkOutline, 
  copyOutline, shareOutline, keyOutline, personRemoveOutline,
  closeOutline, createOutline, trashOutline, chevronForwardOutline, arrowForwardOutline
} from 'ionicons/icons';

import { 
  Firestore, collection, query, where, getDocs, 
  doc, writeBatch, arrayRemove 
} from '@angular/fire/firestore';

@Component({
  selector: 'app-equipos',
  templateUrl: './equipos.page.html',
  styleUrls: ['./equipos.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonHeader, IonToolbar, IonIcon, IonModal]
})
export class EquiposPage {

  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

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

  // ── MODAL DE MIEMBROS INDIVIDUALES ──
  mostrarModalMiembros = false;
  equipoMiembrosActivo: any = null;
  miembrosEquipoLista: any[] = [];
  cargandoMiembros = false;
  revocandoUid: string | null = null;

  constructor(
    private navCtrl: NavController,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController,
    private alertCtrl: AlertController,
    private authService: AuthService,
    private coachService: CoachService
  ) {
    addIcons({ 
      arrowBackOutline, peopleOutline, addOutline, lockClosedOutline,
      ellipsisHorizontal, alertCircleOutline, checkmarkOutline,
      copyOutline, shareOutline, keyOutline, personRemoveOutline,
      closeOutline, createOutline, trashOutline, chevronForwardOutline, arrowForwardOutline
    });
  }

  ionViewWillEnter() {
    this.authService.user$.pipe(take(1)).subscribe(async user => {
      if (user) {
        this.uidCoach = user.uid;
        await this.cargarPerfilYEquipos();
      } else {
        this.cargando = false;
      }
    });
  }

  onImgError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
  }

  async cargarPerfilYEquipos() {
    if (!this.uidCoach) return;
    this.cargando = true;
    try {
      const listaEquipos = await runInInjectionContext(this.injector, () =>
        this.coachService.obtenerMisEquipos(this.uidCoach!)
      );

      this.equipos = await Promise.all(
        listaEquipos.map(async (equipo: any) => {
          const qMiembros = query(
            collection(this.firestore, 'usuarios'),
            where('coachId', '==', this.uidCoach),
            where('equipoId', '==', equipo.id)
          );
          const snapMiembros = await runInInjectionContext(this.injector, () => getDocs(qMiembros));
          const miembrosReales = snapMiembros.docs.map(d => {
            const data = d.data();
            return {
              uid: d.id,
              ...data,
              nombreCompleto: `${data['nombre'] || 'Atleta'} ${data['apellido'] || ''}`.trim(),
              foto: normalizarAvatarUrl(data['foto'], this.avatarFallback)
            };
          });
          
          return {
            ...equipo,
            miembrosReales,
            cantidadMiembrosReales: miembrosReales.length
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

  // ── GESTIÓN INDIVIDUAL DE MIEMBROS (REVOCAR ACCESO) ──
  async abrirGestionMiembros(equipo: any) {
    if (!equipo) return;
    this.mostrarModalOpciones = false;
    this.equipoMiembrosActivo = equipo;
    this.miembrosEquipoLista = [...(equipo.miembrosReales || [])];
    this.mostrarModalMiembros = true;
    await this.refrescarMiembrosDelEquipo(equipo.id);
  }

  async refrescarMiembrosDelEquipo(equipoId: string) {
    if (!this.uidCoach) return;
    this.cargandoMiembros = true;
    try {
      const qMiembros = query(
        collection(this.firestore, 'usuarios'),
        where('coachId', '==', this.uidCoach),
        where('equipoId', '==', equipoId)
      );
      const snap = await runInInjectionContext(this.injector, () => getDocs(qMiembros));
      this.miembrosEquipoLista = snap.docs.map(d => {
        const data = d.data();
        return {
          uid: d.id,
          ...data,
          nombreCompleto: `${data['nombre'] || 'Atleta'} ${data['apellido'] || ''}`.trim(),
          foto: normalizarAvatarUrl(data['foto'], this.avatarFallback)
        };
      });

      // Sincroniza contador en la tarjeta principal
      const idx = this.equipos.findIndex(e => e.id === equipoId);
      if (idx !== -1) {
        this.equipos[idx].miembrosReales = [...this.miembrosEquipoLista];
        this.equipos[idx].cantidadMiembrosReales = this.miembrosEquipoLista.length;
      }
    } catch (e) {
      console.error('Error refrescando miembros:', e);
    } finally {
      this.cargandoMiembros = false;
    }
  }

  cerrarModalMiembros() {
    this.mostrarModalMiembros = false;
    setTimeout(() => {
      if (!this.mostrarModalMiembros) {
        this.equipoMiembrosActivo = null;
        this.miembrosEquipoLista = [];
      }
    }, 300);
  }

  async confirmarRevocarMiembro(miembro: any) {
    if (!miembro?.uid || !this.equipoMiembrosActivo?.id || this.revocandoUid) return;

    const alert = await this.alertCtrl.create({
      header: 'Revocar acceso',
      message: `¿Desvincular a ${miembro.nombreCompleto} de "${this.equipoMiembrosActivo.nombre}"? Se liberará su lugar en el equipo.`,
      mode: 'ios',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Revocar acceso',
          role: 'destructive',
          handler: async () => {
            await this.ejecutarRevocacionIndividual(miembro);
          }
        }
      ]
    });
    await alert.present();
  }

  private async ejecutarRevocacionIndividual(miembro: any) {
    const equipoId = this.equipoMiembrosActivo?.id;
    if (!equipoId || !miembro?.uid) return;

    this.revocandoUid = miembro.uid;
    try {
      const batch = writeBatch(this.firestore);
      const userRef = doc(this.firestore, 'usuarios', miembro.uid);
      const equipoRef = doc(this.firestore, 'equipos', equipoId);

      // Limpiamos equipoId y coachId para que desaparezca de todos los paneles al instante
      batch.update(userRef, {
        equipoId: null,
        coachId: null
      });
      batch.update(equipoRef, {
        miembros: arrayRemove(miembro.uid)
      });

      await runInInjectionContext(this.injector, () => batch.commit());

      this.miembrosEquipoLista = this.miembrosEquipoLista.filter(m => m.uid !== miembro.uid);
      const idx = this.equipos.findIndex(e => e.id === equipoId);
      if (idx !== -1) {
        this.equipos[idx].miembrosReales = [...this.miembrosEquipoLista];
        this.equipos[idx].cantidadMiembrosReales = this.miembrosEquipoLista.length;
      }

      this.mostrarToast(`Acceso revocado a ${miembro.nombreCompleto}`, 'success');
    } catch (error) {
      console.error('Error revocando miembro:', error);
      this.mostrarToast('No se pudo revocar el acceso', 'danger');
    } finally {
      this.revocandoUid = null;
    }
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
      await runInInjectionContext(this.injector, () =>
        this.coachService.actualizarEquipo(this.tempEquipo.id, this.tempEquipo.nombre.trim())
      );
      this.mostrarToast('Nombre actualizado', 'success');
      await this.cargarPerfilYEquipos();
    }
  }

  async guardarEquipoEnNube(nombre: string, desc: string) {
    if (!this.uidCoach) return;
    const loading = await this.loadingCtrl.create({ message: 'Creando grupo...', mode: 'ios' });
    await loading.present();

    try {
      await runInInjectionContext(this.injector, () =>
        this.coachService.crearEquipo(nombre, this.uidCoach!, this.miPlan.tipo)
      );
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

  // ── MODAL ELIMINAR EQUIPO COMPLETO ──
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
      const uidsMiembros = (equipo.miembrosReales || []).map((m: any) => m.uid);
      await runInInjectionContext(this.injector, () =>
        this.coachService.eliminarEquipo(equipo.id, uidsMiembros.length ? uidsMiembros : (equipo.miembros || []))
      );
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
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { take } from 'rxjs/operators';
import { 
  IonContent, IonIcon, IonModal,
  NavController, LoadingController, AlertController, ToastController 
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';

import { 
  arrowBackOutline, addOutline, restaurantOutline, flameOutline,
  trashOutline, createOutline, documentTextOutline,
  folderOpenOutline, ellipsisHorizontal, copyOutline, searchOutline
} from 'ionicons/icons';

import { Firestore, collection, query, where, getDocs, doc, deleteDoc } from '@angular/fire/firestore';
import { AuthService } from 'src/app/services/auth';

@Component({
  selector: 'app-dietas',
  templateUrl: './dietas.page.html',
  styleUrls: ['./dietas.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, IonModal, CommonModule, FormsModule, RouterModule]
})
export class DietasPage {

  private firestore = inject(Firestore);
  private router = inject(Router);
  
  coachActual: any = null;
  cargando = true;
  busqueda = '';

  vistaActual: 'asignadas' | 'plantillas' = 'asignadas';
  asignadas: any[] = [];
  plantillas: any[] = [];

  mostrarModalOpciones = false;
  dietaSeleccionada: any = null;

  constructor(
    private navCtrl: NavController,
    private authService: AuthService,
    private loadingCtrl: LoadingController,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController
  ) {
    addIcons({ 
      arrowBackOutline, addOutline, restaurantOutline, flameOutline,
      trashOutline, createOutline, documentTextOutline,
      folderOpenOutline, ellipsisHorizontal, copyOutline, searchOutline
    });
  }

  ionViewWillEnter() {
    this.authService.user$.pipe(take(1)).subscribe(user => {
      if (user) {
        this.coachActual = user;
        this.cargarDietas(user.uid);
      } else {
        this.cargando = false;
      }
    });
  }

  get asignadasFiltradas(): any[] {
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return this.asignadas;
    return this.asignadas.filter(d =>
      (d.nombre || '').toLowerCase().includes(q) ||
      (d.alumnoNombre || '').toLowerCase().includes(q) ||
      (d.objetivo || '').toLowerCase().includes(q)
    );
  }

  get plantillasFiltradas(): any[] {
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return this.plantillas;
    return this.plantillas.filter(p =>
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.objetivo || '').toLowerCase().includes(q)
    );
  }

  async cargarDietas(coachId: string) {
    this.cargando = true;
    try {
      const qAlumnos = query(
        collection(this.firestore, 'usuarios'),
        where('coachId', '==', coachId)
      );
      const qDietas = query(
        collection(this.firestore, 'dietas'),
        where('coachId', '==', coachId)
      );

      // Ejecutamos ambas consultas en paralelo para mayor velocidad
      const [snapAlumnos, snapDietas] = await Promise.all([
        getDocs(qAlumnos),
        getDocs(qDietas)
      ]);
      
      const mapaAlumnos: Record<string, { nombre: string; foto: string }> = {};
      snapAlumnos.forEach(docSnap => {
        const data = docSnap.data();
        const nombreCompleto = `${data['nombre'] || ''} ${data['apellido'] || ''}`.trim();
        mapaAlumnos[docSnap.id] = {
          nombre: nombreCompleto || 'Atleta',
          foto: data['foto'] || ''
        };
      });
      
      const tempAsignadas: any[] = [];
      const tempPlantillas: any[] = [];

      snapDietas.forEach(docSnap => {
        const d = docSnap.data();
        const infoAlumno = mapaAlumnos[d['alumnoId']];

        const dietaEstructurada = {
          id: docSnap.id,
          nombre: d['nombrePlan'] || d['nombre'] || 'Plan Nutricional',
          objetivo: d['objetivo'] || '',
          calorias: d['metas']?.calorias || 0,
          comidasCount: Array.isArray(d['comidas']) ? d['comidas'].length : 0,
          alumnoId: d['alumnoId'],
          alumnoNombre: infoAlumno?.nombre || 'Sin asignar',
          alumnoFoto: infoAlumno?.foto || '',
          esPlantilla: d['esPlantilla'] === true,
          activa: d['activa'],
          rawDoc: d
        };

        if (dietaEstructurada.esPlantilla) {
          tempPlantillas.push(dietaEstructurada);
        } else if (dietaEstructurada.activa !== false) { 
          tempAsignadas.push(dietaEstructurada);
        }
      });

      this.asignadas = tempAsignadas;
      this.plantillas = tempPlantillas;

    } catch (error) {
      console.error('Error cargando dietas:', error);
    } finally {
      this.cargando = false;
    }
  }

  limpiarNombre(nombre: string): string {
    if (!nombre) return 'Plantilla sin título';
    return nombre.replace(/\(Plantilla\)/gi, '').trim();
  }

  regresar() {
    this.navCtrl.back();
  }

  cambiarVista(vista: 'asignadas' | 'plantillas') {
    this.vistaActual = vista;
  }

  crearNuevaDieta() {
    this.router.navigate(['/coach/crear-dieta'], {
      queryParams: this.vistaActual === 'plantillas' ? { modo: 'plantilla' } : {}
    });
  }

  abrirOpciones(dieta: any) {
    this.dietaSeleccionada = dieta;
    this.mostrarModalOpciones = true;
  }

  cerrarOpciones() {
    this.mostrarModalOpciones = false;
    setTimeout(() => this.dietaSeleccionada = null, 300);
  }

  usarPlantilla(dieta: any) {
    this.router.navigate(['/coach/crear-dieta'], { state: { plantilla: dieta } });
  }

  editarDieta() {
    const dieta = this.dietaSeleccionada;
    this.cerrarOpciones();
    if (dieta) {
      this.router.navigate(['/coach/crear-dieta'], { 
        state: { 
          plantilla: dieta,
          esEdicion: true 
        } 
      });
    }
  }

  iniciarBorrado() {
    const dieta = this.dietaSeleccionada;
    this.cerrarOpciones();
    if (dieta) {
      setTimeout(() => {
        this.confirmarBorrar(dieta);
      }, 320);
    }
  }

  async confirmarBorrar(dieta: any) {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar plan',
      message: `Se eliminará permanentemente ${dieta.esPlantilla ? 'esta plantilla nutricional' : 'este plan asignado'}.`,
      mode: 'ios',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            const loading = await this.loadingCtrl.create({ message: 'Eliminando...', mode: 'ios' });
            await loading.present();
            try {
              await deleteDoc(doc(this.firestore, 'dietas', dieta.id));
              
              const toast = await this.toastCtrl.create({ 
                message: 'Eliminado correctamente', 
                duration: 2000, 
                color: 'success', 
                mode: 'ios' 
              });
              toast.present();
              
              if (this.coachActual?.uid) {
                this.cargarDietas(this.coachActual.uid);
              }
            } catch (error) {
              const toast = await this.toastCtrl.create({ 
                message: 'Error al eliminar', 
                duration: 2000, 
                color: 'danger', 
                mode: 'ios' 
              });
              toast.present();
            } finally {
              loading.dismiss();
            }
          }
        }
      ]
    });
    await alert.present();
  }
}
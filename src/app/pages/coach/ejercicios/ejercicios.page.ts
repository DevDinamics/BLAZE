import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { 
  IonContent, IonHeader, IonToolbar, IonIcon, IonModal, NavController 
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  searchOutline, arrowBackOutline, chevronForwardOutline, 
  closeOutline, closeCircle 
} from 'ionicons/icons';
import { EjerciciosService, Ejercicio } from 'src/app/services/ejercicios';

@Component({
  selector: 'app-ejercicios',
  templateUrl: './ejercicios.page.html',
  styleUrls: ['./ejercicios.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonToolbar, IonIcon, IonModal, CommonModule, FormsModule]
})
export class EjerciciosPage implements OnInit {

  todosLosEjercicios: Ejercicio[] = [];
  ejerciciosFiltrados: Ejercicio[] = [];
  
  categorias = ['Todos', 'Pecho', 'Espalda', 'Piernas', 'Hombros', 'Brazos', 'Abdomen'];
  categoriaSeleccionada = 'Todos';

  dificultades = ['Todas', 'Principiante', 'Intermedio', 'Avanzado'];
  dificultadSeleccionada = 'Todas';

  busqueda = '';

  mostrarModalDetalle = false;
  ejercicioSeleccionado: any = null;

  constructor(
    private ejerciciosService: EjerciciosService,
    private navCtrl: NavController
  ) {
    addIcons({ 
      searchOutline, arrowBackOutline, chevronForwardOutline, 
      closeOutline, closeCircle 
    });
  }

  ngOnInit() {
    this.todosLosEjercicios = this.ejerciciosService.getEjercicios();
    this.ejerciciosFiltrados = [...this.todosLosEjercicios];
  }

  get hayFiltrosActivos(): boolean {
    return (
      this.categoriaSeleccionada !== 'Todos' ||
      this.dificultadSeleccionada !== 'Todas' ||
      this.busqueda.trim().length > 0
    );
  }

  filtrarPorCategoria(cat: string) {
    this.categoriaSeleccionada = cat;
    this.aplicarFiltros();
  }

  filtrarPorDificultad(dif: string) {
    this.dificultadSeleccionada = dif;
    this.aplicarFiltros();
  }

  limpiarFiltros() {
    this.categoriaSeleccionada = 'Todos';
    this.dificultadSeleccionada = 'Todas';
    this.busqueda = '';
    this.aplicarFiltros();
  }

  aplicarFiltros() {
    const q = this.busqueda.trim().toLowerCase();
    this.ejerciciosFiltrados = this.todosLosEjercicios.filter(e => {
      const coincideCategoria = this.categoriaSeleccionada === 'Todos' || e.musculo === this.categoriaSeleccionada;
      const coincideDificultad = this.dificultadSeleccionada === 'Todas' || e.dificultad === this.dificultadSeleccionada || !e.dificultad;
      const coincideBusqueda = !q ||
        e.nombre.toLowerCase().includes(q) ||
        (e.musculo || '').toLowerCase().includes(q);
      
      return coincideCategoria && coincideDificultad && coincideBusqueda;
    });
  }

  verDetalleEjercicio(item: Ejercicio) {
    this.ejercicioSeleccionado = item;
    this.mostrarModalDetalle = true;
  }

  cerrarDetalle() {
    this.mostrarModalDetalle = false;
    setTimeout(() => {
      if (!this.mostrarModalDetalle) this.ejercicioSeleccionado = null;
    }, 300);
  }

  regresar() {
    this.navCtrl.back();
  }
}
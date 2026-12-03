import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef, EnvironmentInjector, inject, ChangeDetectorRef, NgZone, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { 
  IonContent, IonHeader, IonToolbar, IonIcon, IonFooter, 
  NavController, AlertController, ToastController 
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  chevronBackOutline, arrowUpOutline, trashOutline, chatbubbleEllipsesOutline 
} from 'ionicons/icons';

import { AuthService } from 'src/app/services/auth';
import { ChatService } from 'src/app/services/chat';
import { normalizarAvatarUrl, estaEnLinea, textoEstadoConexion } from 'src/app/utils/avatar.util';
import { Subscription } from 'rxjs';
import { Firestore, doc, deleteDoc, collection, getDocs, writeBatch, onSnapshot, Unsubscribe } from '@angular/fire/firestore';

interface Mensaje {
  id: string;
  texto: string;
  emisorId: string;
  fecha: any;
}

@Component({
  selector: 'app-sala-chat',
  templateUrl: './sala-chat.page.html',
  styleUrls: ['./sala-chat.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonToolbar, IonIcon, IonFooter, CommonModule, FormsModule]
})
export class SalaChatPage implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild(IonContent, { static: false }) content!: IonContent;
  @ViewChild('inputBox', { static: false }) inputBox?: ElementRef<HTMLTextAreaElement>;

  private router = inject(Router);
  private chatService = inject(ChatService);
  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);
  private ngZone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';

  contacto: any = null;
  miUid: string = '';
  chatId: string = '';
  
  nuevoMensaje: string = '';
  mensajes: Mensaje[] = [];
  mensajeSeleccionadoId: string | null = null;
  
  otroEscribiendo = false;
  contactoOnline = false;
  contactoEstadoTexto = 'Desconectado';
  typingTimeout: any;

  private unsubMensajes: any;
  private unsubChat: any;
  private unsubContacto?: Unsubscribe;
  private intervaloEstado?: ReturnType<typeof setInterval>;
  private authSub: Subscription | null = null;

  constructor(
    private navCtrl: NavController,
    private authService: AuthService
  ) {
    addIcons({ chevronBackOutline, arrowUpOutline, trashOutline, chatbubbleEllipsesOutline });

    const nav = this.router.getCurrentNavigation();
    const state = nav?.extras?.state || history.state;

    if (state?.['contacto']) {
      this.contacto = {
        ...state['contacto'],
        foto: normalizarAvatarUrl(state['contacto'].foto, this.avatarFallback)
      };
      this.actualizarPresenciaContacto(this.contacto);
    }
    if (state?.['mensajeInicial']) {
      this.nuevoMensaje = state['mensajeInicial'];
    }
  }

  async ngOnInit() {
    this.authSub = this.authService.user$.subscribe(async user => {
      if (user && this.contacto) {
        this.miUid = user.uid;
        const contactoId = this.contacto.uid || this.contacto.id;

        if (!contactoId) {
          console.error('Error: No se encontró el identificador del contacto.', this.contacto);
          return;
        }

        // Escucha en tiempo real si el contacto se conecta/desconecta mientras están chateando
        this.escucharPresenciaContacto(contactoId);
        this.intervaloEstado = setInterval(() => {
          this.ngZone.run(() => this.actualizarPresenciaContacto(this.contacto));
        }, 30000);

        try {
          this.chatId = await runInInjectionContext(this.injector, () =>
            this.chatService.obtenerIdChat(this.miUid, contactoId)
          );
          
          if (this.chatId) {
            this.chatService.limpiarNotificaciones(this.chatId, this.miUid);

            this.unsubMensajes = runInInjectionContext(this.injector, () =>
              this.chatService.escucharMensajes(this.chatId, (mensajes) => {
                this.ngZone.run(() => {
                  this.mensajes = mensajes;
                  this.cdr.detectChanges();
                  this.hacerScrollAlFondo();
                  this.chatService.limpiarNotificaciones(this.chatId, this.miUid);
                });
              })
            );

            this.unsubChat = runInInjectionContext(this.injector, () =>
              this.chatService.escucharEstadoChat(this.chatId, (data) => {
                this.ngZone.run(() => {
                  this.otroEscribiendo = data[`escribiendo_${contactoId}`] || false;
                  this.cdr.detectChanges();
                  if (this.otroEscribiendo) this.hacerScrollAlFondo();
                });
              })
            );
          }
        } catch (error) {
          console.error('Error al inicializar el chat:', error);
        }
      }
    });
  }

  private escucharPresenciaContacto(contactoId: string) {
    this.unsubContacto?.();
    const userRef = doc(this.firestore, 'usuarios', contactoId);
    this.unsubContacto = runInInjectionContext(this.injector, () =>
      onSnapshot(userRef, (snap) => {
        this.ngZone.run(() => {
          if (snap.exists()) {
            const data = snap.data();
            this.contacto = {
              ...this.contacto,
              ...data,
              foto: normalizarAvatarUrl(data['foto'] || this.contacto?.foto, this.avatarFallback)
            };
            this.actualizarPresenciaContacto(this.contacto);
            this.cdr.detectChanges();
          }
        });
      })
    );
  }

  private actualizarPresenciaContacto(data: any) {
    this.contactoOnline = estaEnLinea(data);
    this.contactoEstadoTexto = textoEstadoConexion(data);
  }

  onImgError(event: Event) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
  }

  ngAfterViewInit() {
    if (this.nuevoMensaje && this.inputBox?.nativeElement) {
      setTimeout(() => {
        const el = this.inputBox!.nativeElement;
        this.autoAjustarAltura(el);
        el.focus();
      }, 150);
    }
  }

  ngOnDestroy() {
    if (this.unsubMensajes) this.unsubMensajes();
    if (this.unsubChat) this.unsubChat();
    this.unsubContacto?.();
    if (this.authSub) this.authSub.unsubscribe();
    if (this.intervaloEstado) clearInterval(this.intervaloEstado);
    clearTimeout(this.typingTimeout);
  }

  regresar() {
    this.navCtrl.back();
  }

  alEscribir() {
    if (!this.chatId) return;
    this.chatService.actualizarEscribiendo(this.chatId, this.miUid, true);

    clearTimeout(this.typingTimeout);
    this.typingTimeout = setTimeout(() => {
      this.chatService.actualizarEscribiendo(this.chatId, this.miUid, false);
    }, 2000);
  }

  onEnterPress(event: Event) {
    const keyEvent = event as KeyboardEvent;
    if (!keyEvent.shiftKey) {
      event.preventDefault();
      this.enviarMensaje(this.inputBox?.nativeElement);
    }
  }

  autoAjustarAltura(textarea: HTMLTextAreaElement) {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }

  async enviarMensaje(textarea?: HTMLTextAreaElement) {
    if (!this.nuevoMensaje.trim() || !this.chatId) return;

    const texto = this.nuevoMensaje.trim();
    this.nuevoMensaje = '';
    if (textarea) textarea.style.height = 'auto';

    clearTimeout(this.typingTimeout);
    this.chatService.actualizarEscribiendo(this.chatId, this.miUid, false);

    try {
      const contactoId = this.contacto.uid || this.contacto.id;
      await runInInjectionContext(this.injector, () =>
        this.chatService.enviarMensaje(this.chatId, texto, this.miUid, contactoId)
      );
      this.hacerScrollAlFondo();
    } catch (error) {
      console.error('Error al enviar el mensaje:', error);
    }
  }

  seleccionarMensaje(id: string) {
    this.mensajeSeleccionadoId = this.mensajeSeleccionadoId === id ? null : id;
  }

  async confirmarEliminarMensaje(msg: Mensaje) {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar mensaje',
      message: 'Este mensaje se borrará permanentemente para liberar espacio.',
      mode: 'ios',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            try {
              const msgRef = doc(this.firestore, `chats/${this.chatId}/mensajes/${msg.id}`);
              await runInInjectionContext(this.injector, () => deleteDoc(msgRef));
              this.mensajeSeleccionadoId = null;
            } catch (e) {
              console.error('Error eliminando mensaje:', e);
              this.mostrarToast('No se pudo eliminar el mensaje');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async confirmarVaciarChat() {
    if (!this.chatId || this.mensajes.length === 0) return;

    const alert = await this.alertCtrl.create({
      header: 'Vaciar conversación',
      message: 'Se eliminarán todos los mensajes de este chat para ahorrar espacio en la nube.',
      mode: 'ios',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Vaciar todo',
          role: 'destructive',
          handler: async () => {
            try {
              const mensajesRef = collection(this.firestore, `chats/${this.chatId}/mensajes`);
              const snapshot = await runInInjectionContext(this.injector, () => getDocs(mensajesRef));
              const batch = writeBatch(this.firestore);
              snapshot.docs.forEach(d => batch.delete(d.ref));
              await runInInjectionContext(this.injector, () => batch.commit());
              this.mostrarToast('Conversación eliminada');
            } catch (e) {
              console.error('Error vaciando chat:', e);
              this.mostrarToast('Error al vaciar el chat');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  formatearHora(fecha: any): string {
    if (!fecha) return '';
    const d = fecha.toDate ? fecha.toDate() : new Date(fecha);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  async mostrarToast(mensaje: string) {
    const t = await this.toastCtrl.create({
      message: mensaje,
      duration: 2000,
      mode: 'ios',
      color: 'dark'
    });
    await t.present();
  }

  hacerScrollAlFondo() {
    setTimeout(() => {
      if (this.content) {
        this.content.scrollToBottom(250);
      }
    }, 80);
  }
}
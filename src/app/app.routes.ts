import { Routes } from '@angular/router';

import { authGuard } from './guards/auth-guard';
import { roleGuard } from './guards/role.guard';
import { publicGuard } from './guards/public.guard';
import { onboardingGuard } from './guards/onboarding.guard';
import { unsavedChangesGuard } from './guards/unsaved-changes.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
    canActivate: [authGuard]
  },

  // ==========================================
  // ZONA PÚBLICA
  // ==========================================
  {
    path: 'login',
    loadComponent: () => import('./pages/auth/login/login.page').then(m => m.LoginPage),
    canActivate: [publicGuard]
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/auth/registro/registro.page').then(m => m.RegistroPage),
    canActivate: [publicGuard]
  },
  {
    path: 'auth/registro',
    loadComponent: () => import('./pages/auth/registro/registro.page').then(m => m.RegistroPage),
    canActivate: [publicGuard]
  },
  {
    path: 'login/unirse-equipo',
    loadComponent: () => import('./pages/login/unirse-equipo/unirse-equipo.page').then(m => m.UnirseEquipoPage),
    canActivate: [authGuard, roleGuard(['atleta', 'alumno'])]
  },

  // ==========================================
  // ZONA DEL COACH (BLINDADA POR ROL)
  // ==========================================
  {
    path: 'coach',
    canActivate: [authGuard, roleGuard(['coach'])],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/coach/dashboard/dashboard.page').then(m => m.CoachDashboardPage)
      },
      {
        path: 'ejercicios',
        loadComponent: () => import('./pages/coach/ejercicios/ejercicios.page').then(m => m.EjerciciosPage)
      },
      {
        path: 'rutinas',
        loadComponent: () => import('./pages/coach/rutinas/rutinas.page').then(m => m.RutinasPage)
      },
      {
        path: 'crear-rutina',
        loadComponent: () => import('./pages/coach/crear-rutina/crear-rutina.page').then(m => m.CrearRutinaPage)
      },
      {
        path: 'crear-rutina/:id',
        loadComponent: () => import('./pages/coach/crear-rutina/crear-rutina.page').then(m => m.CrearRutinaPage)
      },
      {
        path: 'equipos',
        loadComponent: () => import('./pages/coach/equipos/equipos.page').then(m => m.EquiposPage)
      },
      {
        path: 'dietas',
        loadComponent: () => import('./pages/coach/dietas/dietas.page').then(m => m.DietasPage)
      },
      {
        path: 'alumno-detalle',
        loadComponent: () => import('./pages/coach/alumno-detalle/alumno-detalle.page').then(m => m.AlumnoDetallePage)
      },
      {
        path: 'crear-dieta',
        loadComponent: () => import('./pages/coach/crear-dieta/crear-dieta.page').then(m => m.CrearDietaPage)
      },
      {
        path: 'perfil-coach',
        loadComponent: () => import('./pages/coach/perfil-coach/perfil-coach.page').then(m => m.PerfilCoachPage)
      },
      {
        path: 'mis-alumnos',
        loadComponent: () => import('./pages/coach/mis-alumnos/mis-alumnos.page').then(m => m.MisAlumnosPage)
      },
      {
        path: 'mensajes',
        loadComponent: () => import('./pages/coach/mensajes/mensajes.page').then(m => m.MensajesPage)
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },

  // ==========================================
  // ZONA DEL ALUMNO (BLINDADA POR ROL)
  // ==========================================
  {
    path: 'entreno',
    loadComponent: () => import('./pages/entreno/tabs/tabs.page').then(m => m.TabsPage),
    canActivate: [authGuard, roleGuard(['atleta', 'alumno'])],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/entreno/dashboard/dashboard.page').then(m => m.EntrenoDashboardPage)
      },
      {
        path: 'chat',
        loadComponent: () => import('./pages/chat/chat.page').then(m => m.ChatPage)
      },
      {
        path: 'sala-chat',
        loadComponent: () => import('./pages/sala-chat/sala-chat.page').then(m => m.SalaChatPage)
      },
      {
        path: 'nutricion',
        loadComponent: () => import('./pages/nutricion/dashboard/dashboard.page').then(m => m.NutricionPage)
      },
      {
        path: 'progreso',
        loadComponent: () => import('./pages/entreno/progreso/progreso.page').then(m => m.ProgresoPage)
      },
      {
        path: 'mi-rutina',
        loadComponent: () => import('./pages/entreno/mi-rutina/mi-rutina.page').then(m => m.MiRutinaPage)
      },
      {
        path: 'perfil',
        loadComponent: () => import('./pages/entreno/perfil/perfil.page').then(m => m.PerfilPage),
        canDeactivate: [unsavedChangesGuard]
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
    ]
  },
  {
    path: 'entreno/resumen',
    loadComponent: () => import('./pages/entreno/resumen/resumen.page').then(m => m.ResumenPage),
    canActivate: [authGuard, roleGuard(['atleta', 'alumno'])]
  },
  {
    path: 'nuevo-entreno',
    loadComponent: () => import('./pages/entreno/nuevo-entreno/nuevo-entreno.page').then(m => m.NuevoEntrenoPage),
    canActivate: [authGuard, roleGuard(['atleta', 'alumno'])]
  },

  // ==========================================
  // ONBOARDING Y COMUNICACIÓN COMPARTIDA
  // ==========================================
  {
    path: 'onboarding',
    loadComponent: () => import('./pages/onboarding/onboarding.page').then(m => m.OnboardingPage),
    canActivate: [onboardingGuard]
  },
  {
    path: 'perfil/ajustes',
    loadComponent: () => import('./pages/perfil/ajustes/ajustes.page').then(m => m.AjustesPage),
    canActivate: [authGuard]
  },
  {
    path: 'chat',
    loadComponent: () => import('./pages/chat/chat.page').then(m => m.ChatPage),
    canActivate: [authGuard]
  },
  {
    path: 'sala-chat',
    loadComponent: () => import('./pages/sala-chat/sala-chat.page').then(m => m.SalaChatPage),
    canActivate: [authGuard]
  },
  {
    path: '**',
    redirectTo: 'login'
  }
  
];
import { inject, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth, authState, signOut } from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';
import { switchMap, filter, take, timeout, catchError } from 'rxjs/operators';
import { from, of } from 'rxjs';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(Auth);
  const firestore = inject(Firestore);
  const router = inject(Router);
  const injector = inject(EnvironmentInjector);

  return authState(auth).pipe(
    filter(user => user !== undefined),
    take(1),
    timeout(8000),
    switchMap(user => {
      if (!user) {
        return of(router.createUrlTree(['/login']));
      }

      // Verificar correo si inició con email/password (Google ya viene verificado)
      const esPasswordProvider = user.providerData.some(p => p.providerId === 'password');
      if (esPasswordProvider && !user.emailVerified) {
        return from(
          runInInjectionContext(injector, async () => {
            await signOut(auth);
            return router.createUrlTree(['/login']);
          })
        );
      }

      return from(
        runInInjectionContext(injector, async () => {
          try {
            const docRef = doc(firestore, `usuarios/${user.uid}`);
            const snapshot = await getDoc(docRef);

            // Usuario autenticado (ej. primer ingreso con Google) sin documento aún
            if (!snapshot.exists()) {
              return router.createUrlTree(['/onboarding']);
            }

            const data = snapshot.data();
            const rolActual = data['rol'];

            if (!data['onboardingComplete'] || !rolActual || rolActual === 'pendiente') {
              return router.createUrlTree(['/onboarding']);
            }

            // Validación de rol si la ruta especifica data: { roles: [...] }
            const rolesPermitidos: string[] | undefined = route.data?.['roles'];
            if (rolesPermitidos && rolesPermitidos.length > 0 && !rolesPermitidos.includes(rolActual)) {
              const rutaDestino = rolActual === 'coach' ? '/coach/dashboard' : '/entreno';
              return router.createUrlTree([rutaDestino]);
            }

            return true;
          } catch (error) {
            console.error('Error en authGuard:', error);
            return router.createUrlTree(['/login']);
          }
        })
      );
    }),
    catchError(() => of(router.createUrlTree(['/login'])))
  );
};
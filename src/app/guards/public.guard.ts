import { inject, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth, authState } from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';
import { switchMap, filter, take, timeout, catchError } from 'rxjs/operators';
import { from, of } from 'rxjs';

export const publicGuard: CanActivateFn = (route, state) => {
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
        return of(true);
      }

      // Si se registró con contraseña y aún no verifica su correo, puede quedarse en login/registro
      const esPasswordProvider = user.providerData.some(p => p.providerId === 'password');
      if (esPasswordProvider && !user.emailVerified) {
        return of(true);
      }

      return from(
        runInInjectionContext(injector, async () => {
          try {
            const docRef = doc(firestore, `usuarios/${user.uid}`);
            const snapshot = await getDoc(docRef);

            if (!snapshot.exists()) {
              return router.createUrlTree(['/onboarding']);
            }

            const data = snapshot.data();

            if (!data['onboardingComplete'] || !data['rol'] || data['rol'] === 'pendiente') {
              return router.createUrlTree(['/onboarding']);
            }

            const ruta = data['rol'] === 'coach' ? '/coach/dashboard' : '/entreno';
            return router.createUrlTree([ruta]);
          } catch (error) {
            console.error('Error en publicGuard:', error);
            return true;
          }
        })
      );
    }),
    catchError(() => of(true))
  );
};
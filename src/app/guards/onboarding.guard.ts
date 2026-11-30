import { inject, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth, authState, signOut } from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';
import { switchMap, filter, take, timeout, catchError } from 'rxjs/operators';
import { from, of } from 'rxjs';

export const onboardingGuard: CanActivateFn = (route, state) => {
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

            if (!snapshot.exists()) return true;

            const data = snapshot.data();

            if (data['onboardingComplete'] === true && data['rol'] && data['rol'] !== 'pendiente') {
              const ruta = data['rol'] === 'coach' ? '/coach/dashboard' : '/entreno';
              return router.createUrlTree([ruta]);
            }

            return true;
          } catch (error) {
            console.error('Error en onboardingGuard:', error);
            return true;
          }
        })
      );
    }),
    catchError(() => of(router.createUrlTree(['/login'])))
  );
};
import { inject, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth, authState } from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';
import { switchMap, filter, take, timeout, catchError } from 'rxjs/operators';
import { from, of } from 'rxjs';

export const roleGuard = (rolesPermitidos: string[]): CanActivateFn => {
  return () => {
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

        return from(
          runInInjectionContext(injector, async () => {
            try {
              const snapshot = await getDoc(doc(firestore, `usuarios/${user.uid}`));
              if (!snapshot.exists()) {
                return router.createUrlTree(['/onboarding']);
              }

              const data = snapshot.data();
              const rol = data['rol'];

              if (!data['onboardingComplete'] || !rol || rol === 'pendiente') {
                return router.createUrlTree(['/onboarding']);
              }

              if (!rolesPermitidos.includes(rol)) {
                const destino = rol === 'coach' ? '/coach/dashboard' : '/entreno';
                return router.createUrlTree([destino]);
              }

              return true;
            } catch {
              return router.createUrlTree(['/login']);
            }
          })
        );
      }),
      catchError(() => of(router.createUrlTree(['/login'])))
    );
  };
};
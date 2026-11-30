import { CanDeactivateFn } from '@angular/router';

export interface CanComponentDeactivate {
  ionViewCanLeave: () => boolean | Promise<boolean>;
}

export const unsavedChangesGuard: CanDeactivateFn<CanComponentDeactivate> = (component) => {
  return component?.ionViewCanLeave ? component.ionViewCanLeave() : true;
};
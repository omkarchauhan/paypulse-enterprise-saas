import { bootstrapApplication } from '@angular/platform-browser';
import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { AppComponent } from './app/app.component';

const authErrorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError(err => {
           if (err.status === 401 && !req.url.includes('/api/auth/')) {
        localStorage.removeItem('paypulse_token');
        localStorage.removeItem('paypulse_user');
        window.location.reload();
      }

      return throwError(() => err);
    })
  );
};

bootstrapApplication(AppComponent, {
  providers: [provideHttpClient(withInterceptors([authErrorInterceptor]))]
}).catch(err => console.error(err));

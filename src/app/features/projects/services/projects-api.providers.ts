import { inject, type Provider } from '@angular/core';

import { AppConfigService } from '@core/config/services/app-config.service';

import { HttpProjectPhotosApi } from './http-project-photos-api.service';
import { HttpProjectsApi } from './http-projects-api.service';
import { MockProjectPhotosApi } from './mock-project-photos-api.service';
import { MockProjectsApi } from './mock-projects-api.service';
import { ProjectPhotosApi } from './project-photos-api';
import { ProjectsApi } from './projects-api';

/** Provee los puertos de proyectos y de sus fotos: API real o mock según `features.useMockProjects`. */
export function provideProjectsApi(): Provider[] {
  return [
    MockProjectsApi,
    HttpProjectsApi,
    {
      provide: ProjectsApi,
      useFactory: () =>
        inject(AppConfigService).useMockProjects ? inject(MockProjectsApi) : inject(HttpProjectsApi),
    },
    MockProjectPhotosApi,
    HttpProjectPhotosApi,
    {
      provide: ProjectPhotosApi,
      useFactory: () =>
        inject(AppConfigService).useMockProjects
          ? inject(MockProjectPhotosApi)
          : inject(HttpProjectPhotosApi),
    },
  ];
}

import { describe, expect, it } from 'vitest';

import { tenantSubdomain } from './hostname-tenant-resolver';

const RESERVED = ['www', 'app', 'api', 'admin', 'staging', 'localhost'];

describe('tenantSubdomain', () => {
  describe('con dominios base', () => {
    const config = { reservedSubdomains: RESERVED, baseDomains: ['stargrowos.com'] };

    it('toma el subdominio de un dominio propio', () => {
      expect(tenantSubdomain('empresa-a.stargrowos.com', config)).toBe('empresa-a');
      expect(tenantSubdomain('Empresa-A.StarGrowOS.com', config)).toBe('empresa-a');
    });

    it('no confunde un dominio de hosting con un tenant', () => {
      expect(tenantSubdomain('star-grow-os.vercel.app', config)).toBeNull();
      expect(tenantSubdomain('star-grow-os-git-main-equipo.vercel.app', config)).toBeNull();
    });

    it('ignora el dominio raíz, los reservados y los subdominios anidados', () => {
      expect(tenantSubdomain('stargrowos.com', config)).toBeNull();
      expect(tenantSubdomain('www.stargrowos.com', config)).toBeNull();
      expect(tenantSubdomain('a.b.stargrowos.com', config)).toBeNull();
      expect(tenantSubdomain('otrostargrowos.com', config)).toBeNull();
    });
  });

  describe('sin dominios base', () => {
    const config = { reservedSubdomains: RESERVED };

    it('toma la primera etiqueta de un host de tres o más', () => {
      expect(tenantSubdomain('empresa-a.stargrowos.com', config)).toBe('empresa-a');
    });

    it('ignora hosts locales, IPs y reservados', () => {
      expect(tenantSubdomain('localhost', config)).toBeNull();
      expect(tenantSubdomain('127.0.0.1', config)).toBeNull();
      expect(tenantSubdomain('www.stargrowos.com', config)).toBeNull();
    });
  });
});

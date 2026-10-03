# shared/types

Tipos auxiliares **genéricos** (no modelan negocio) que se compartan entre capas.

Ejemplos previstos (no implementados todavía porque aún no se necesitan):

- `Nullable<T>`: alias de `T | null` para firmas donde la ausencia es explícita.
- `Dictionary<T>`: mapa indexado por clave string.
- Tipos de marca (*branded types*) para identificadores (por ejemplo `TenantId`).

Reglas:

1. Aquí no viven modelos de dominio: los de negocio van en la feature, los
   transversales (por ejemplo `AppError`) en `shared/models`, y los de infraestructura
   en `core/*/models`.
2. No crear tipos hipotéticos "por si acaso": esta carpeta documenta dónde ubicarlos
   cuando aparezcan.
3. `shared` nunca importa de `core`, `features` ni `layouts`.

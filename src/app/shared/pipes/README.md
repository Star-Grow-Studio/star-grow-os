# shared/pipes

Pipes puros reutilizables y **agnósticos del negocio**.

Ejemplos previstos (no implementados todavía porque aún no se necesitan):

- `sgDateFormat`: formateo según `TenantSettings.dateFormat` y `locale`.
- `sgCurrency`: formateo según `TenantSettings.currency`.
- `sgTimeAgo`: fechas relativas ("hace 5 min").

Notas:

1. Los pipes deben ser `pure` por defecto (sin `pure: false`) para no degradar
   el rendimiento.
2. El formato regional depende del tenant: el pipe recibirá la configuración
   como parámetro en lugar de leerla desde una variable global.
3. `shared` nunca importa de `features/`, `layouts/` ni `core/`.

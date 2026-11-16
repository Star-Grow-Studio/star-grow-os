# Contexto Arquitectónico y Modelo de Datos — OperApp (Star Grow OS)

Este documento constituye la **fuente de verdad y referencia permanente de arquitectura de base de datos** para OperApp / Star Grow OS, derivado formalmente del diagrama entidad-relación oficial (drawSQL).

---

## 1. Visión General del Modelo y Principio Multi-Tenant

El sistema opera bajo una arquitectura **multi-tenant con aislamiento lógico por registro**:
* Todas las entidades principales poseen una columna obligatoria `tenant_id: uuid`.
* Cualquier consulta, mutación o validación debe asegurar que los registros pertenezcan al mismo tenant (`tenant_id`), garantizando que los datos de una empresa nunca se mezclen con los de otra.
* Las relaciones jerárquicas (como `projects` → `areas` → `assignments`) conservan la integridad de tenant en toda la cadena.

---

## 2. Catálogo Completo de Tablas y Esquema Relacional

### 2.1. `projects` (Proyectos)
Entidad raíz del portafolio operativo. Cada proyecto agrupa áreas, asignaciones, tareas, evidencias e informes.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador único universal del proyecto |
| `tenant_id` | `uuid` | No | FK | Identificador del tenant propietario |
| `name` | `varchar(200)` | No | | Nombre oficial del proyecto |
| `description` | `text` | Sí | | Descripción detallada y objetivos de la obra o servicio |
| `location` | `text` | Sí | | Ubicación física o dirección de ejecución |
| `start_date` | `date` | No | | Fecha de inicio programada |
| `end_date` | `date` | No | | Fecha estimada de finalización |
| `owner_id` | `uuid` | No | FK | Responsable del proyecto (`tenant_users.id` / usuario asignado) |
| `status` | `enum` | No | | Estado del proyecto (`in_progress`, `completed`, `not_started`, `cancelled`) |
| `created_by` | `uuid` | No | FK | Usuario que registró el proyecto |
| `created_at` | `timestamptz` | No | | Marca temporal de creación |
| `updated_at` | `timestamptz` | No | | Marca temporal de última modificación |

---

### 2.2. `areas` (Áreas y Subáreas)
Estructura física u organizativa de un proyecto. Maneja una **relación autorreferenciada** para modelar dos niveles operativos: **Área principal** y **Subárea**.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador único del área |
| `tenant_id` | `uuid` | No | FK | Tenant al que pertenece |
| `project_id` | `uuid` | No | FK (`projects.id`) | Proyecto al que pertenece la estructura |
| `name` | `varchar(160)` | No | | Nombre del área o subárea (máx. 160 caracteres) |
| `description` | `text` | Sí | | Descripción opcional del área física |
| `created_at` | `timestamptz` | No | | Fecha y hora de creación |
| `updated_at` | `timestamptz` | No | | Fecha y hora de última modificación |
| `parent_id` | `uuid` | Sí | FK (`areas.id`) | Autorreferencia: `NULL` para Área Principal; `uuid` de otra área para Subárea |

**Reglas de integridad de `areas`:**
1. Si `parent_id IS NULL`, el registro es un **Área Principal**.
2. Si `parent_id IS NOT NULL`, el registro es una **Subárea** dependiente del área apuntada por `parent_id`.
3. Una subárea DEBE compartir exactamente el mismo `project_id` y `tenant_id` que su área padre.
4. Un área no puede ser su propio padre (`parent_id != id`).
5. No se permiten ciclos jerárquicos (A -> B -> A).
6. Para este módulo, la experiencia de usuario expone dos niveles jerárquicos (Área → Subárea).
7. La eliminación de un área requiere validar dependencias: subáreas hijas (`parent_id = id`), asignaciones (`assignments.area_id = id`) y tareas (`tasks.area_id = id`).

---

### 2.3. `assignments` (Asignaciones)
Actividades operativas asignadas a un colaborador específico dentro de un proyecto y área.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador de la asignación |
| `tenant_id` | `uuid` | No | FK | Tenant del registro |
| `project_id` | `uuid` | No | FK (`projects.id`) | Proyecto al que pertenece |
| `area_id` | `uuid` | Sí | FK (`areas.id`) | Área o subárea donde se ejecuta la labor |
| `collaborator_id` | `uuid` | No | FK (`tenant_users.id`) | Colaborador / empleado asignado |
| `created_by` | `uuid` | No | FK | Usuario que creó la asignación |
| `title` | `varchar(255)` | No | | Título de la actividad |
| `description` | `text` | Sí | | Descripción e instrucciones de trabajo |
| `estimated_minutes`| `int` | Sí | | Duración estimada en minutos |
| `scheduled_at` | `timestamptz` | Sí | | Fecha y hora programada |
| `status` | `enum` | No | | Estado (`in_progress`, `completed`, `pending`, etc.) |
| `started_at` | `timestamptz` | Sí | | Momento real de inicio |
| `completed_at` | `timestamptz` | Sí | | Momento de finalización |
| `created_at` | `timestamptz` | No | | Fecha de creación |
| `updated_at` | `timestamptz` | No | | Fecha de actualización |
| `task_id` | `uuid` | Sí | FK (`tasks.id`) | Tarea estandarizada asociada (si aplica) |

---

### 2.4. `tasks` (Tareas / Plantillas de Actividad)
Plantillas y definiciones de actividades estandarizadas o periódicas.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador de la tarea |
| `tenant_id` | `uuid` | No | FK | Tenant de la tarea |
| `project_id` | `uuid` | No | FK (`projects.id`) | Proyecto vinculado |
| `area_id` | `uuid` | Sí | FK (`areas.id`) | Área predeterminada de ejecución |
| `default_employee`| `uuid` | Sí | FK | Colaborador asignado por defecto |
| `title` | `text` | No | | Título de la tarea |
| `description` | `text` | Sí | | Descripción de la tarea |
| `periodicity` | `jsonb` | Sí | | Reglas de periodicidad o recurrencia |
| `icon` | `varchar` | Sí | | Icono representativo para la interfaz |

---

### 2.5. `evidences` (Evidencias de Obra / Registro)
Registros fotográficos y archivos que certifican el cumplimiento de una asignación.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador de la evidencia |
| `tenant_id` | `uuid` | No | FK | Tenant del archivo |
| `assignment_id` | `uuid` | No | FK (`assignments.id`) | Asignación que respalda |
| `uploaded_by` | `uuid` | No | FK | Usuario que capturó o subió el archivo |
| `storage_key` | `text` | No | | Clave única de almacenamiento (S3 / bucket) |
| `file_name` | `varchar(255)` | No | | Nombre original del archivo |
| `mime_type` | `varchar(100)` | No | | Tipo MIME (`image/jpeg`, `image/png`, etc.) |
| `file_size_bytes` | `bigint` | No | | Tamaño en bytes |
| `latitude` | `decimal(10,7)`| Sí | | Coordenada GPS de captura (latitud) |
| `longitude` | `decimal(10,7)`| Sí | | Coordenada GPS de captura (longitud) |
| `captured_at` | `timestamptz` | No | | Momento exacto de toma de la evidencia |
| `created_at` | `timestamptz` | No | | Registro en base de datos |
| `expires_at` | `timestamptz` | Sí | | Fecha de expiración de acceso temporal |

---

### 2.6. `assignment_status_history` (Historial de Estados de Asignaciones)
Registro de auditoría para trazabilidad de cambios en asignaciones.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador del evento |
| `tenant_id` | `uuid` | No | FK | Tenant del evento |
| `assignment_id` | `uuid` | No | FK (`assignments.id`) | Asignación monitoreada |
| `changed_by` | `uuid` | No | FK | Usuario que produjo el cambio |
| `previous_status`| `enum` | Sí | | Estado previo |
| `new_status` | `enum` | No | | Nuevo estado aplicado |
| `note` | `text` | Sí | | Observaciones o motivo del cambio |
| `created_at` | `timestamptz` | No | | Momento del cambio de estado |

---

### 2.7. `non_compliances` (No Conformidades / Hallazgos)
Gestión de incidentes, defectos o desviaciones de calidad detectados en obra.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador de la no conformidad |
| `tenant_id` | `uuid` | No | FK | Tenant del hallazgo |
| `project_id` | `uuid` | No | FK (`projects.id`) | Proyecto donde ocurrió |
| `assignment_id` | `uuid` | Sí | FK (`assignments.id`) | Asignación asociada |
| `responsible_user_id`| `uuid` | Sí | FK | Usuario responsable de subsanar |
| `reported_by` | `uuid` | No | FK | Usuario que reportó la desviación |
| `title` | `varchar(200)` | No | | Título del hallazgo |
| `description` | `text` | No | | Detalle técnico del incumplimiento |
| `type` | `varchar(50)` | No | | Tipo o categoría de no conformidad |
| `severity` | `enum` | No | | Severidad (`baja`, `media`, `alta`, `crítica`) |
| `status` | `enum` | No | | Estado (`abierta`, `en_progreso`, `resuelta`, `cerrada`) |
| `detected_at` | `timestamptz` | No | | Momento de detección |
| `due_date` | `timestamptz` | Sí | | Fecha límite de resolución |
| `corrective_action`| `text` | Sí | | Plan de acción correctivo |
| `resolved_at` | `timestamptz` | Sí | | Momento de resolución |
| `closed_at` | `timestamptz` | Sí | | Momento de cierre formal |
| `created_at` | `timestamptz` | No | | Registro en el sistema |
| `updated_at` | `timestamptz` | No | | Última actualización |

---

### 2.8. `non_compliance_history` (Historial de No Conformidades)
Trazabilidad de cambios de estado y comentarios en hallazgos.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador del evento de historial |
| `tenant_id` | `uuid` | No | FK | Tenant |
| `non_compliance_id`| `uuid` | No | FK (`non_compliances.id`) | No conformidad |
| `actor_membership_id`| `uuid` | No | FK | Miembro que ejecutó la acción |
| `event_type` | `varchar(50)` | No | | Tipo de evento |
| `previous_status`| `varchar(30)` | Sí | | Estado anterior |
| `new_status` | `varchar(30)` | Sí | | Nuevo estado alcanzado |
| `comment` | `text` | Sí | | Justificación o comentario |
| `metadata` | `jsonb` | Sí | | Carga útil estructurada |
| `created_at` | `timestamptz` | No | | Momento del evento |

---

### 2.9. `feedback` (Retroalimentación)
Calificaciones y comentarios de satisfacción sobre el servicio o asignaciones.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador del feedback |
| `tenant_id` | `uuid` | No | FK | Tenant |
| `project_id` | `uuid` | No | FK (`projects.id`) | Proyecto involucrado |
| `assignment_id` | `uuid` | Sí | FK (`assignments.id`) | Asignación específica evaluada |
| `created_by` | `uuid` | Sí | FK | Autor del feedback |
| `rating` | `smallint` | Sí | | Puntuación numérica (1 - 5) |
| `satisfaction_level`| `varchar(30)`| Sí | | Nivel de satisfacción descriptivo |
| `comment` | `text` | Sí | | Comentario general |
| `observations` | `text` | Sí | | Observaciones adicionales |
| `created_at` | `timestamptz` | No | | Fecha de creación |
| `updated_at` | `timestamptz` | No | | Fecha de actualización |

---

### 2.10. `feedback_attachments` (Adjuntos de Retroalimentación)
Archivos o documentos adjuntos como soporte a la retroalimentación recibida.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador del adjunto |
| `tenant_id` | `uuid` | No | FK | Tenant |
| `feedback_id` | `uuid` | No | FK (`feedback.id`) | Retroalimentación asociada |
| `uploaded_by` | `uuid` | No | FK | Usuario que subió el adjunto |
| `storage_key` | `text` | No | | Clave en almacenamiento externo |
| `file_name` | `varchar(255)` | No | | Nombre del archivo |
| `mime_type` | `varchar(100)` | No | | Tipo MIME |
| `file_size_bytes`| `bigint` | No | | Tamaño en bytes |
| `created_at` | `timestamptz` | No | | Fecha de subida |

---

### 2.11. `reports` (Informes)
Consolidados e informes periódicos de avance, calidad u operación.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador del informe |
| `tenant_id` | `uuid` | No | FK | Tenant |
| `project_id` | `uuid` | Sí | FK (`projects.id`) | Proyecto asociado (opcional si es reporte global) |
| `created_by` | `uuid` | No | FK | Usuario generador |
| `type` | `varchar(50)` | No | | Tipo de reporte (`semanal`, `mensual`, `calidad`) |
| `title` | `varchar(255)` | No | | Título del informe |
| `period_start` | `date` | No | | Fecha de inicio del periodo reportado |
| `period_end` | `date` | No | | Fecha fin del periodo |
| `status` | `varchar(30)` | No | | Estado (`generado`, `en_proceso`, `error`) |
| `storage_key` | `text` | Sí | | Clave del PDF o exportable generado |
| `error_message`| `text` | Sí | | Detalle en caso de fallo en generación |
| `created_at` | `timestamptz` | No | | Fecha de solicitud / creación |
| `updated_at` | `timestamptz` | No | | Fecha de última actualización |

---

### 2.12. `notifications` (Notificaciones)
Avisos dirigidos a usuarios del sistema.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador de la notificación |
| `tenant_id` | `uuid` | No | FK | Tenant |
| `user_id` | `uuid` | No | FK | Usuario receptor |
| `type` | `uuid` | No | FK (`notifications_type.id`) | Tipo de notificación clasificada |
| `title` | `varchar(255)` | No | | Título del aviso |
| `message` | `text` | No | | Mensaje o cuerpo de la notificación |
| `entity_type` | `varchar(50)` | Sí | | Entidad relacionada (`project`, `assignment`, `evidence`) |
| `entity_id` | `uuid` | Sí | | ID de la entidad relacionada para redirección |
| `read_at` | `timestamptz` | Sí | | Marca de lectura (`NULL` = no leída) |
| `created_at` | `timestamptz` | No | | Momento de emisión |

---

### 2.13. `notifications_type` (Tipos de Notificación)
Catálogo paramétrico de categorías de notificación.

| Columna | Tipo de Dato | Nulable | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | No | PK | Identificador del tipo |
| `tenant_id` | `uuid` | No | FK | Tenant |
| `title` | `varchar(255)` | No | | Nombre descriptivo del tipo |
| `description` | `text` | No | | Explicación del propósito del tipo |
| `code` | `varchar` | Sí | | Código mnemotécnico |

---

### 2.14. `tenant_users` & `projects_tenant_users` (Membresías y Asignación de Proyectos)
Gestión de usuarios dentro del tenant y su asignación a proyectos específicos (relación N:M).

* **`tenant_users`**:
  - `id`: `uuid` (PK)
  - `tenant_id`: `uuid` (FK)
  - `user_id`: `uuid` (FK)
* **`projects_tenant_users`**:
  - `id`: `uuid` (PK)
  - `tenant_id`: `uuid` (FK)
  - `project_id`: `uuid` (FK -> `projects.id`)
  - `user_id`: `uuid` (FK)

---

## 3. Cadena de Integridad Fundamental: Proyecto → Área → Subárea → Asignación

```
[projects]
   │
   ├── (1:N) ──> [areas (parent_id IS NULL: Área Principal)]
   │                │
   │                └── (1:N autorreferenciada) ──> [areas (parent_id = área_id: Subárea)]
   │                                                     │
   ├── (1:N) ────────────────────────────────────────────┼──> [assignments]
   │                                                     │         │
   │                                                     │         ├── (1:N) ──> [evidences]
   │                                                     │         └── (1:N) ──> [assignment_status_history]
   └── (1:N) ────────────────────────────────────────────┴──> [tasks]
```

### Reglas Clave:
1. Las asignaciones y tareas se vinculan a una estructura (`area_id`), la cual puede ser un Área Principal o una Subárea específica.
2. Al intentar eliminar un Área, debe verificarse si existen:
   - Subáreas hijas asociadas.
   - Asignaciones asociadas directamente a dicha área.
   - Tareas asociadas a dicha área.
3. Si existen registros dependientes, la interfaz **debe impedir la eliminación** y detallar con precisión los motivos para prevenir inconsistencias o huérfanos.

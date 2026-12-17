
Reglas:
- Organización por función en src/features/. Lo compartido va en src/shared/.
- La lógica (calificar, repasos, puntajes) no toca el DOM y tiene tests.
- Solo src/shared/storage accede a localStorage o IndexedDB.
- Todo texto cargado por usuarios se trata como texto, nunca como HTML.
- Un cambio por vez: no mezcles reorganizar código con agregar funciones.
- Antes de borrar o mover archivos, mostrame qué los usa.
- Corré tests y build antes de dar una tarea por terminada.
- Commits con prefijo: feat, fix, refactor, docs, test.
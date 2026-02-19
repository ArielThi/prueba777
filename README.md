# Mini Terraria+ (demo)

Prototipo en HTML5 Canvas inspirado en Terraria, ahora con más sistemas jugables.

## Incluye

- Mundo procedural por bloques (césped, tierra, piedra, madera, hojas y arena).
- Árboles y una zona tipo desierto.
- Movimiento, salto, gravedad y colisiones por tiles.
- Minado con resistencia de bloque y colocación por inventario.
- Hotbar seleccionable con teclas `1-5`.
- Enemigos slime con IA básica, daño al jugador y combate con tecla `F`.
- Vida del jugador, respawn y ciclo día/noche.

## Controles

- `A / D` o flechas: mover.
- `Espacio` (o `W`/flecha arriba): saltar.
- Click izquierdo: minar.
- Click derecho: colocar bloque seleccionado.
- `1-5`: seleccionar item del hotbar.
- `F`: atacar enemigos cercanos.

## Ejecutar local

```bash
python3 -m http.server 4173
```

Después abre `http://localhost:4173`.

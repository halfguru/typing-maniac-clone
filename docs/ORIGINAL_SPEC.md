# Typing Maniac — Original Game Specification

Derived from the decompiled original SWF (`reference/typing-maniac.swf`) and extracted embedded resources. This document is the source-of-truth reference for the faithful recreation. If the existing clone's behavior conflicts with this document, the original behavior wins.

## 1. Source Material & Decompilation

- **Original file:** `reference/typing-maniac.swf` — 625×510 stage, 30 FPS, compressed SWF (`CWS`), SWF version 10, ~1.9 MB.
- **Platform:** ActionScript 3 / Flex (`DoABC2`), authored by Metro Games for MindJolt/Facebook.
- **Language of original code:** Spanish class, method, and variable names.
- **Decompiled scripts:** 598 `.as` files in `reference/decompiled/scripts/` (JPEXS FFDec 26.6.0).
- **Core game package:** `juego/` — ~120 classes covering configuration, words, level rules, scoring, library/bonus, generator, player, audio, and views.
- **Embedded resources** (inside `GraficosMindJolt_bytes`, `SonidosMindJolt_bytes`, `DiccionarioEnMindJolt_bytes`):
  - `graficos.swf` — 1,259,148 bytes, 770 sprite symbols, 1,102 shapes, 124 images, 23 buttons, fonts, texts, frame labels.
  - `sonidos.swf` — 363,378 bytes, 80 audio assets (79 mp3/wav + one silent placeholder).
  - Dictionary — XOR-encrypted (key `157`) + zlib-compressed word list; decrypted to 27,963 English words (`reference/extracted/dictionary.txt`).
  - `TextosMindJolt_textosJuego.bin` / `textosModo.bin` — plain JSON localized strings.
- **Extracted files:** `reference/extracted/` (raw exports, `assets/graficos.swf`, `assets/sonidos.swf`, `graficos/`, `sonidos/`, `dictionary.txt`).
- All `reference/` content is git-ignored.

## 2. Stage & Coordinate System

- **Stage:** 625×510, 30 FPS, black background.
- **Gameplay world:** Uses a **centered coordinate system** relative to `holderDelAreaSuperior` inside `InterfazGlobalMC`. The SWF places that holder at twips `(6280, 5200)` = stage pixels **`(314, 260)`**; `PantallaDeJuego_MindJolt` is added to it at local `(0, 0)`. Therefore `stage = (314 + worldX, 260 + worldY)`:
  - Falling-word x range: `[-145, 175]`
  - Falling-word y range: `[-250, 200]`
  - Active-word input position: `(-2, 220)`
  - Player/character position: `(-4, 34)`
  - Hands position: `(-3, 103)`
  - Desk position: `(-74, 119)`
  - Typewriter position: `(-4, 104)`
  - Limit sign position: `(152, 183)`
  - Level label: `(300, -197)`
  - Score label: `(300, -153)`
- **Presentation:** The original `PantallaDeJuego_MindJolt` background is the library/bookshelf room (`reference/extracted/graficos/sprites/DefineSprite_1949_PantallaDeJuego_MindJolt/1.png`). Main active scene art is layered:
  1. `mc_fondo_abajo` (bottom)
  2. `mc_fondo_medio`
  3. `mc_fondo_arriba` (top)
  - Player added at child index 1, hands at child index 2.

## 3. Game Flow

1. **Boot / loading**
   - Embedded resources load (`JuegoMindJolt`), dictionary/lexicon initializes (`Inicializacion`, `VerSiCargar`, `Cargando`).
   - Default UI volumes are set: click sounds 50, hover sounds 20; default music channel volume 20, effects 100 (from `AdministradorDeSonido`).
2. **Main menu**
   - `MenuMC_MindJolt` animated menu (typewriter + title scroll). Interface music `Typing_maniac_musica_para_menu` plays via `"musica de interfaz"`.
   - Only the Play button is used in MindJolt mode; language bar is hidden, challenge/invite buttons are Facebook-only.
   - Clicking Play transitions to `Jugando` and creates `PantallaDeJuego_MindJolt`.
3. **Countdown / start**
   - `MCTablaConteo` animation at `(0, -100)` with "START" / "TYPING!" text (localized keys `CuentaRegresiva.texto1/2`).
   - Sound: `a3 2 1 start typing` at 60% volume.
   - On animation finish: gameplay music `typing maniac musica` starts, score state resets, word generator starts, keyboard controller attaches.
4. **Gameplay**
   - Words fall from `y = -250` to `y = 200` over a randomized descent time.
   - Player types letters; Enter or Space submits; Backspace deletes.
5. **Level complete**
   - When the level's required correct-word count is reached, level increments and all current words burn away.
   - `VistaPasarNivel` opens a `Bonus_EN` "LEVEL COMPLETE" scroll panel (625×533 target size), animated in over 2s with alpha/size tweens.
   - Panel displays (animated counters): **ACCURACY %**, **ACCURACY BONUS**, **ERROR FREE BONUS**, **TOTAL**.
   - Enter skips animations; after the counters finish, Enter continues to the next level.
   - At levels 3, 4, 5, 6 the first time (subject to high-score/max-level thresholds) an old-man tutorial animation shows the newly unlocked book type (`libro_rojo`, `libro_azul`, `libro_amarillo`, `libro_violeta`); Enter dismisses it.
   - Next level resumes with music picked by `level % 7`: `< 3` → default track, `< 5` → level 2 track, otherwise → level 3 track.
6. **Game over**
   - When lost-word count reaches the level's limit, all words burn away; `MCHasPerdidoCartel` ("YOU LOST!") drops in at `(-5, -260)` with `cae cartel perdes`; music switches to `musica perdes`.
   - LIMIT stack animation plays; player plays one of two lose animations (`pierde` or `pierde2`) with corresponding audio; then game ends.
   - Original MindJolt flow posts score then returns to menu; offline recreation should provide an equivalent game-over summary/return flow without requiring MindJolt.

## 4. Controls & Active Word Input

- **Valid letters:** `A–Z`, `Ñ`, `Ä`, `Ö`, `Ü`, `Å` (uppercased; `;` maps to `Ñ` in the original keyboard handler).
- **Enter / Space:** submit current input.
- **Backspace:** delete last letter (sound `borra letra` at 25%).
- **Max active input length:** 10 letters; typing an 11th triggers the error animation instead of adding a letter.
- **Typing a letter:** plays `tipea letra`; appends to active input; re-evaluates all candidate prefixes.
- **Active input display:** `MCContenedorLetras` typewriter-key container at `(-2, 220)`, 13 key graphics available (`teclas_0`…`teclas_13`), max 10 letters displayed.
- **Submission (Enter/Space):**
  - Empty input does nothing.
  - Plays `enter b` at 75% volume.
  - First checks bonus books (`ModeloBonus.VerificarPalabra`, stop at first match), then falling words (`ModeloBiblioteca.VerificarPalabra`).
  - Exact case-insensitive match destroys the word/book; book takes priority if same word exists in both.
  - If no match: error state (`BAD`), error sound `erra palabra b`, combos reset, error animation on matching candidate word(s), and those candidates speed up. Input clears either way.
- **Prefix highlighting:**
  - `ModeloPalabraTipeable.VerificarPrefijo(prefix)`: matches if word starts with prefix and prefix is non-empty.
  - Matching words highlight and typed portion is colored with the state's highlight color.
  - Input candidate set in `Contenedor.VerificarPrefijo` only replaces when at least one word matches.
- **Backspace / clearing:** also re-evaluates prefixes; empty prefix un-highlights all words.

## 5. Word Types

Each falling word is one of six constructor types. Weights are fixed percentages used to build a weighted random pool (`ConjuntoAleatorio` adds types with `NivelParaEmpezar <= current level`).

| Type             | Unlock level | Weight | Model / View                                 | Behavior                                                                                                              |
| ---------------- | ------------ | ------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| normal           | 1            | 80     | `ModeloPalabraNormal` / `VistaPalabraNormal` | Standard word. Border hidden.                                                                                         |
| negra (black)    | 2            | 10     | `ModeloPalabraNegra` / `VistaPalabraNegra`   | Dark color transform; **error speed factor 12** instead of 2; special error sound `tipea mal palabra negra d` at 30%. |
| fuego (fire)     | 3            | 2      | `ModeloPalabraFuego` / `VistaPalabraFuego`   | Bonus word; warm red/yellow palette; completing turns it into a **FIRE** book.                                        |
| frío (ice)       | 4            | 3      | `ModeloPalabraFrio` / `VistaPalabraFrio`     | Bonus word; blue/white palette; becomes **ICE** book.                                                                 |
| lento (slow)     | 5            | 3      | `ModeloPalabraLento` / `VistaPalabraLento`   | Bonus word; yellow/purple palette; becomes **SLOW** book.                                                             |
| vida (wind/life) | 6            | 3      | `ModeloPalabraVida` / `VistaPalabraVida`     | Bonus word; yellow/blue palette; becomes **WIND** book.                                                               |

### Text Colors

| Type         | Normal word color | Highlighted matched letters |
| ------------ | ----------------- | --------------------------- |
| normal       | `#421A13`         | `#0099FF`                   |
| negra        | `#FFFFFF`         | `#0099FF`                   |
| fuego        | `#FFFF99`         | `#8F0149`                   |
| frío         | `#FFFFFF`         | `#0F367B`                   |
| lento        | `#CC0000`         | `#014B26`                   |
| vida         | `#FFFF00`         | `#FF9900`                   |
| frozen (all) | `#FFFFFF`         | `#0F367B`                   |

### Color Transforms (word parchment tint)

- **Negra:** color `(0.19, 0.19, 0.19, 1)` offsets `(41, 41, 47, 0)`; border `(0.55, 0.55, 0.55, 1)` offsets `(41, 41, 47, 0)`.
- **Fuego:** color `(1, 0.4, 0.4, 1)` offsets `(0, -50, -50, 0)`.
- **Frío:** color `(-0.4, 1, 1, 1)` offsets `(0, -72, 255, 0)`.
- **Lento:** color `(1, 0.75, 0, 1)`, offsets `(0, 0, 0, 0)`.
- **Vida:** color `(0.5, 0.3, 1, 1)`, offsets `(0, 0, 0, 0)`.
- Normal and bonus words have their border `alpha = 0`.

### Magic / Bonus Word Rule

- Bonus-type words begin at level 2 (`NIVEL_PRIMER_BONUS`). At levels 2–6, after level-up:
  - 4 generated words are normal weighted-random; the **5th generated word** is forced to the constructor whose `NivelParaEmpezar == current level` (level 2 → negra, 3 → fuego, 4 → frío, 5 → lento, 6 → vida).
  - This resets on each level-up and stops after level 6.
- If a bonus-type falling word is completed (and max bonus not reached), it converts into a book at the library (bezier flight) instead of simply disappearing.

## 6. Word Movement, Errors, Freeze, Slow

### Falling

- New word spawns at random x in `[-145, 175]` using `nextIntRange`; y starts `-250`; visible after spawn.
- If a new word's collision rectangle intersects an existing word, spawn is discarded (`EstoColisionandoConAlgunaPalabra`).
- Collision rectangle (for overlap checks): `x, y, width, 19` where width depends on word length:
  - `len >= 10`: 175
  - `len >= 7`: 125
  - `len >= 5`: 84
  - else 64
- Descent is a tween from `y = -250` to `y = 200` with duration from `ReglaDeTiempoDeBajada` (seconds).

### Error submission speed-up

- Remaining time calculation: `remainingFraction = 1 - (elapsed / duration)`; `remainingSeconds = remainingFraction * duration`.
- Error: `newRemaining = remainingSeconds / factor`; clamp minimum to `0.133` seconds; continue tween to y=200 with `newRemaining`.
- Default factor = **2** (remaining time halved). Black word factor = **12**.
- If word is already at `y + 1 >= 200`, it immediately falls to ground.

### Frozen (`frío` power)

- `CongelarTodasLasPalabras` increments frozen counter; first freeze stops all tweens and emits freeze event; schedules:
  - Unfreeze alarm at **8000 ms**.
  - `se acaba ice` warning sound at `8000 * 0.7 = 5600 ms` (looped 3 times? second arg is loops=3).
- During freeze: word state becomes `EstadoFrio`; descends paused; text colors become frozen colors; generator paused.
- Unfreeze resumes tween with the same remaining-time logic; when all words disappear while frozen, freeze ends immediately (`VerificarSiHayPalabrasYPararCongelado`).
- Book completion calls `UsarMagiaFrio` → freeze all + stop generator; on finish resume generator.
- Music switches to `typing maniac musica ice_slow`; hands switch to one-hand mode; character becomes relaxed.

### Slowed (`lento` power)

- Duration **12000 ms**; factor **2** (`FACTOR_RALENTIZAR`).
- `RalentizarTodasLasPalabras` increments slow counter and emits event; each word's remaining time is multiplied by 2 (if state allows).
- Plays `se acaba slow` warning at `12000 * 0.7 = 8400 ms`.
- On expiry, words accelerate (remaining time divided by 2), events fire, and normal music returns if no other slow/freeze active.
- Book completion calls `UsarMagiaLento`; one-hand mode and relaxed character also activate.

### Fire (`fuego` power)

- `QuemarTodasLasPalabras` removes all falling words with burn visuals/sounds (`palabra se quema b`), without marking them as lost.
- Does **not** directly award points in the original source.

### Wind / Life (`vida` power)

- Resets the player's wrong/lost word counter to zero and empties/vacuums the LIMIT paper stack; plays `activa power up wind b`.

## 7. Library & Bonus Books

- `ModeloBiblioteca` manages falling words; `ModeloBonus` manages books.
- Books are created from completed bonus words via `ConstructorDeLibro*`, with localized labels:
  - Fire → `FIRE` (`ConstructorDeLibroFuego`, red book)
  - Frío → `ICE` (`ConstructorDeLibroFrio`, blue book)
  - Lento → `SLOW` (`ConstructorDeLibroLento`, yellow book)
  - Vida → `WIND` (`ConstructorDeLibroVida`, violet book)
- Conversion sequence: bonus word hit → destroy animation (`NombreRecursoCorrecto`/airplane) → rotate + bezier flight to top-right (`VALOR_X_BEZIER = 258`, `VALOR_X_BEZIER_SI_APLASTA = 204`, `VALOR_Y_BEZIER = -34`) → if room in library (`bonus count + pending bonuses < 6`), transform to book and fall into stack; else show crashed plane and discard.
- **Max bonus books capacity:** `CANTIDAD_BONUS_PERMITIDOS = 6` (applies to existing books + pending bonus words).
- Book stack:
  - Floor baseline `VALOR_Y_PISO_LIBROS = 40`
  - Each book height `VALOR_ALTO_LIBRO = 14.5`
  - Current stack Y = `40 - book_count * 14.5`
  - Book types have separate clipped scroll graphics (`MCPapiroEstados*`/`efecto*`).
  - Book spawns at `(VALOR_X_BEZIER, VALOR_Y_BEZIER)` and tweens down over 5s to stack Y; when multiple books arrive, older books shift down by 14.5 (2s) and bounce with elastic ease; `cae libro a biblioteca` sound.
  - Book normal size `71.8 × 31`; selected/highlighted `83 × 28` (`VALOR_H_LIBRO_SELECCIONADO`, `VALOR_W_LIBRO_SELECCIONADO`); book z-order brought to front when highlighted.
  - When all books are removed, lower ones shift and play `baja fila libros` at 30%.
- Typing a book word shows two-part unlock animation (`GRAFICO_PERGAMINO_LIBRO_CORRECTO` → `_PARTE_DOS`) with `destello libro antes de abrirse`; `UsarMagia()` then triggers the corresponding power.

## 8. Level Rules & Difficulty

Parameterized rules use `ConfiguracionParametroEstandar`:
`(mediaMin, mediaMax, baseMedia, mediaIncrement, mediaEveryXLevels, levelFrom, deltaMin, deltaMax, deltaBase, deltaIncrement, deltaEveryXLevels)`.

`ValorConDesviacion`: `value = base + increment * floor((level - levelFrom) / every)`, clamped to `[mediaMin, mediaMax]`; then `+ round(value * (randomInt(-delta..delta) / 100))`, clamped again. `ValorSinDesviacion` returns the base value (without random delta).

### Spawn Interval (`ReglaDeIntervaloDeGeneracion`, milliseconds)

| Level range | Base mean | Decrement per level | Clamp min | Delta base / growth | Delta clamp |
| ----------- | --------- | ------------------- | --------- | ------------------- | ----------- |
| 1–3         | 1300      | −150                | 150       | 30% (+0%)           | 0–50%       |
| 4–7         | 850       | −50                 | 150       | 30%                 | 0–50%       |
| 8–11        | 770       | −20                 | 150       | 30%                 | 0–50%       |
| ≥ 12        | 690       | −10                 | 150       | 30%                 | 0–50%       |

Max mean clamped to 10,000 ms.

### Descent Time (`ReglaDeTiempoDeBajada`, seconds; source uses integer getters)

| Level range | Base mean | Decrement per level | Clamp min | Delta base / growth      | Delta clamp |
| ----------- | --------- | ------------------- | --------- | ------------------------ | ----------- |
| 1–2         | 21.66     | −3.33               | 3.33      | 0% (+9% every 2 levels)  | 0–60%       |
| 3–4         | 15        | −2.66               | 3.33      | 18% (+9% every 2 levels) | 0–60%       |
| 5–7         | 9.66      | −1.33               | 3.33      | 18% (+9% every 2 levels) | 0–60%       |
| ≥ 8         | 5.66      | −0.6                | 2.6       | 18% (+9% every 2 levels) | 0–60%       |

> Note: `ConfiguracionParametroEstandar` fields/returns are `int`, so fractional source literals truncate (verify exact runtime rounding against Ruffle when tuning).

### Word Length (`ReglaDeLargoDePalabra`)

- Base mean: `4`, `+1` every 4 levels, starting level 1; clamp `3..10`.
- Delta: `12%`, `+7%` every 4 levels; clamp `0..50%`.

### Max Words on Screen (`ReglaDeCantidadDePalabrasEnPantalla`)

- Fixed mean 15, clamp 5–100, no delta.

### Words Needed to Level Up (`ReglaDePalabrasBienParaSubirNivel`)

- Level 1+: `8 + 2 * floor((level - 1) / 2)`, clamped `5..100`, no delta.

### Lost Words Allowed / LIMIT (`ReglaDePalabrasParaPerder`)

| Level range | Base limit | Growth                                |
| ----------- | ---------- | ------------------------------------- |
| 1–6         | 8          | +2 every 2 levels                     |
| 7–12        | 14         | +1 every 2 levels (starting level 7)  |
| ≥ 13        | 17         | +1 every 8 levels (starting level 13) |

Clamped `5..100`; no delta.

### Level Gates for Word Types (`ConfiguracionDeNivel`)

- Normal starts level 1
- Negra starts level 2
- Fuego starts level 3
- Frío starts level 4
- Lento starts level 5
- Vida starts level 6
- Bonus window: first bonus level 2, last bonus level 6
- Magic word: every 5th generated word (4 normal + 1 bonus)
- Bonus cap: 6
- Freeze duration: 8000 ms
- Slow duration: 12000 ms
- Slow factor: 2
- Error speed minimum remaining time: 0.133 s
- Score per letter: 10
- Extra score per letter for streak state: 2
- Extra score per word per level: 2

## 9. Scoring & Streak States

### Word score

`wordScore = 10 * word.length * (10 + streakExtra) + 2 * level`

- `streakExtra` comes from the current non-row streak state index × 2 (see below).
- `ModeloPuntaje` counts `palabras_bien`, `palabras_errada` (wrong submissions), `palabras_al_suelo` (words hitting ground), reset at each level start.
- `Accuracy = int(100 * bien / (bien + errada + al_suelo))`.
- `PerfectRaw = 10 * (6 * wordLengthMean + 2 * level) * wordsToLevelUpMean`.
- `AccuracyBonus = int(Accuracy * PerfectRaw / 100)`.
- `PerfectBonus = PerfectRaw` only when `Accuracy == 100`, else 0.
- `Total = AccuracyBonus + PerfectBonus`; added to score when leaving the level-complete screen via `AumentarPuntajePorFinDeNivel`.

### Streak states (`ModeloEstadoAcertado`)

Consecutive correct words escalate through states:

| State index | Display key                   | Extra points | Max count before next state (inclusive count) |
| ----------- | ----------------------------- | ------------ | --------------------------------------------- |
| 0           | GOOD (`clase good`)           | 0            | 8                                             |
| 1           | GREAT (`clase great`)         | +2           | 9                                             |
| 2           | PERFECT (`clase perfect`)     | +4           | 9                                             |
| 3           | FANTASTIC (`clase fantastic`) | +6           | 11 (max=10)                                   |
| 4–10        | FANTASTIC2..8                 | +8..+20      | 11 each                                       |
| 11          | FANTASTIC9                    | +22          | 5001                                          |

- Any wrong submission or word hitting the ground resets the streak to 0 and sets the next state to BAD (wrong submission) or MISS (ground hit).
- At streaks matching `VALORES_CON_ESTADOS_IN_ROW = [10,20,30,40,50,60,70,80,90,100,150,200,250,300,350,400,450,500,550,600,650,700,750,800,850]`, the `IN A ROW xN` state (`Clase cartel in a row`) is shown for that notification instead of the normal state.
- `BAD`/`MISS`/states play their state sound via `VistaEstado`; e.g. `sonido miss`, `acierta palabra b`, `acierta palabra b great`, etc.
- State indicator animations (`MCMiss`, `MCBad`, `MCGood`, `MCGreat`, `MCPerfect`, `MCFantastic`, `MCCartelInARow`) spawn at the word's position with frame label `"iniciar"` (or local strings).

## 10. HUD / Visual Systems

- **Level label:** `MCEtiquetaNivel` at `(300, -197)`; `"LEVEL"` text + level number; animation `"principio"` on level start.
- **Score label:** `MCEtiquetaPuntos` at `(300, -153)`; `"SCORE"` text + number; score number tweens over 10 frames/seconds? (`new Tween(..., 10)` — 10 seconds? Actually fl.transitions.Tween duration in seconds; source passes 10; score label animates `"principio"` when tween ends). `TIEMPO_CAMBIAR_PUNTAJE = 20` (used as frames? in `VistaPasarNivel`, passed as duration 2*20/20 seconds).
- **Good/Progress stack:** `MCTorrePapelBien` at `(267, 196)` (15 frames), one increment per correct word; flashes green tint at 75%+ (`PORCENTAJE_PARA_TITILEO_PILA_VERDE=75`, tint offsets red −50, blue −130, 200 ms toggles).
- **Bad/Limit stack:** `MCTorrePapeles` at `(-19, 185)` (38 frames), one increment per lost word; flashes red tint at 50%+ (`PORCENTAJE_PARA_TITILEO_PILA_ROJO=50`, tint greenMultiplier 0, blueMultiplier −0.4, 200 ms); plays `alarma perdes b`; while flashing, `typing maniac musica estas por perder` loops.
- **Percentage arrows/counters:**
  - Good arrow `MCFlechaPorcentaje02` at `(152, 186)` (50 frames), shows `%N`.
  - Bad arrow `MCFlechaPorcentaje01` at `(152, 186)` (50 frames), shows `%N`.
  - Good indicator `MCIndicadorVerde` at `(152, 210)`; bad indicator `MCIndicadorRojo` at `(152, 210)`.
  - Pile frames decrement with animation on level up / wind reset; duration 800 ms default (2500 ms on game over/level).
- **Desk/typewriter/character/hands:**
  - `MCEscritorio` at `(-74, 119)`, `MCMaquinaDeEscribir` at `(-4, 104)`, `MCCartelPorcentaje` at `(152, 183)`.
  - Character `MCPersonaje02Estados` at `(-4, 34)`; hands `MCManoAnimada` at `(-3, 103)` inserted at index 2, character at index 1.
  - Hand animation mapping:
    - Left-hand keys: `Y U I O P H J K L Ñ N M 7 8 9 0` → frame `tecla01`
    - Right-hand keys: `Q W E R T A S D F G Z X C V B Ä Ö Ü Å` → frame `tecla02`
    - Enter: `enter`; backspace: right-hand frame; during slow/freeze single-hand state: `tecla03`, enter `mano loca`; hands hidden `sin_manos`.
  - Character states: normal (`normal`), angry/desperate (`desesperado`) when any word is within 120 px of the floor (`VALOR_Y_PISO - UMBRAL_SOBRE_EL_PISO_PARA_CARA_ROJA = 200 - 120 = 80`), relaxed (`relajado`) during slow/freeze, celebrate (`festeja`) on level complete, lose (`pierde` / `pierde2` / `pierde2_parte2`).
  - `MCPersonaje01Estados` is an alternate green character (`clase tipo verde`) used for special/cheat mode.
- **Old man walking:** `MCViejoCaminado` appears randomly 5–15 s after level start (75% chance backwards animation, 25% forwards); animation labels `inicio` / `otro_inicio`.
- **Active word error graphic:** `MCError` at active input with `"error"` animation.
- **Floating state popups:** created from `MCMiss`/`MCBad`/`MCGood`/`MCGreat`/`MCPerfect`/`MCFantastic`/`MCCartelInARow`, frame label `"iniciar"`, placed at word layer above word.

## 11. Audio

- **Music assets** (from `SonidosMindJolt.Asociaciones.musica`):
  - `Typing_maniac_musica` → key `"typing maniac musica"` (priority 1)
  - `Typing_maniac_musica_nivel_2` → `"typing maniac musica nivel 2"` (priority 1)
  - `Typing_maniac_musica_nivel_3` → `"typing maniac musica nivel 3"` (priority 1)
  - `Typing_maniac_musica_ice_slow` → `"typing maniac musica ice_slow"` (priority 2)
  - `Typing_maniac_musica_estas_por_perder` → `"typing maniac musica estas por perder"` (priority 3)
  - `Musica_pasa_nivel` → `"musica pasa nivel"` (priority 4)
  - `Musica_perdes` → `"musica perdes"` (priority 5)
  - `Typing_maniac_musica_para_menu` → `"musica de interfaz"` / `"typing maniac musica para menu"`
- **Music selection:** highest-priority active track wins; music loops infinitely. Default music channel volume 20%, effects 100%.
- **Sound effects** (76 mapped cue names): typing (`tipea letra`), delete (`borra letra`), enter (`enter a/b/c`), error (`erra palabra b`, black-word variants, `sonido miss`), power activations (`activa power up fire/ice/slow/wind b`), warnings (`se acaba ice/slow`, `alarma perdes b`), burn (`palabra se quema a/b`), book (`destello libro antes de abrirse`, `cae libro a biblioteca`, `baja fila libros`), level (`pasa de nivel`, `suma puntos a/b`, `carita feliz/triste`), game over (`cae cartel perdes`, `perdes animacion1 el tipo se agacha`, `perdes animacion2 el tipo tira papeles`, `termina el juego perdiste 1/2`), word appear/explode/in-a-row cues, UI click/hover (`Click_boton`, `Over_boton`).
- Complete mapping lives in `SonidosMindJolt.as` and extracted files in `reference/extracted/sonidos/sounds/` (filenames encode symbol ID + name). Association table can be regenerated from `reference/extracted/sonidos/symbolClass/symbols.csv`.

## 12. Text / Localization

- Gameplay strings (`reference/extracted/binaryData/27_TextosMindJolt_textosJuego.bin`):
  - Bonus: `FIRE`, `ICE`, `SLOW`, `WIND`
  - Indicators: `MISS`, `BAD!`, `GOOD`, `GREAT`, `PERFECT`, `FANTASTIC`, `IN A ROW`
  - Countdown: `START`, `TYPING!`
  - `LOADING`, `LEVEL`, `SCORE`, `SPECIAL`, `YOU LOST!`
- Mode strings (`26_TextosMindJolt_textosModo.bin`): Play button `PLAY`, abort dialog, tooltips, fatal error message, music/effects labels.
- Dictionary: 27,963 English words, grouped by length 0–40; generation picks a word length first, then a random word of that exact length from a random set (`Conjunto.DameUno` uses `nextInt() % cardinal`).
- Special dictionary entries: `LVLUP<n>` (cheat hook logs; no real jump in this build) and `SUPERNERD` (spawns `JugadorAutomatico`, hidden auto-play mode, once per run).

## 13. RNG

- `GeneradorDeNumerosAleatorios`: Park–Miller LCG `semilla = semilla * 16807 % 2147483647` (unsigned 32-bit behavior); seed defaults to `1 + Date.time % 65534` when `-1`; seed cannot be 0.
- `nextDouble = gen() / 2147483647`.
- `nextIntRange(min, max)`: `min -= 0.4999; max += 0.4999; return Math.round(min + (max - min) * nextDouble())`.
- `ConjuntoAleatorio.DameUno()`: weighted pick using `nextInt() % totalWeight`; additive weights.
- `EstrategiaDeConjuntoRandom.DameUno()`: uniform index `nextInt() % cardinal`.
- For faithful tests, implement the same LCG with deterministic seed injection (`?seed=` debug / tests), even though production may use time seed.

## 14. Extracted Asset Inventory

All paths relative to `reference/extracted/`:

- `dictionary.txt` — 27,963 words (newline-separated).
- `assets/graficos.swf`, `assets/sonidos.swf`, `assets/diccionario.bin`.
- `graficos/`:
  - `sprites/` — 770 `DefineSprite_<id>_<name>/` directories, total ~145 MB of rendered PNG frames (8,910 files). Includes all UI and game animations. Do **not** commit this raw export; curate/optimize.
  - `shapes/` — 1,102 SVG vector shapes (~4.4 MB).
  - `images/` — 124 bitmap images (~1.1 MB).
  - `buttons/` — 23 buttons (92 state PNGs).
  - `fonts/` — Arial bold/regular and `arial_12pt_st` TTF extracts.
  - `texts/` — 138 static text definitions.
  - `scripts/` — 324 AS3 classes from the graphics SWF (mostly Flex skins).
  - `symbolClass/symbols.csv` — class name ↔ character ID mapping.
  - `frames/1.png` — rendered root frame at 625×510? (3,426 bytes).
- `sonidos/`:
  - `sounds/` — 80 audio files (`<symbolId>_<ExportName>.<ext>`), ~389 KB total; all actual game SFX/music.
  - `symbolClass/symbols.csv` — sound export names ↔ symbol IDs.
- `binaryData/` — original embedded byte blobs and JSON texts.

### Key symbol IDs (graphics SWF)

| Resource key / use                     | Class                                                                                                                   | Char ID | Frames |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------- | ------ |
| Game background screen                 | `PantallaDeJuego_MindJolt`                                                                                              | 1949    | 2      |
| Menu (MindJolt)                        | `MenuMC_MindJolt`                                                                                                       | 1901    | 34     |
| Game transparent full-screen container | `MCTransparente`                                                                                                        | 1947    | 2      |
| Floor hit-test                         | `MCPisoTransparente`                                                                                                    | 1976    | 2      |
| Desk                                   | `MCEscritorio`                                                                                                          | 1975    | 2      |
| Typewriter                             | `MCMaquinaDeEscribir`                                                                                                   | 852     | 10     |
| Hands                                  | `MCManoAnimada`                                                                                                         | 858     | 54     |
| Character 2 (main)                     | `MCPersonaje02Estados`                                                                                                  | 430     | 414    |
| Character 1 (green)                    | `MCPersonaje01Estados`                                                                                                  | 2047    | 430    |
| Active input keys                      | `MCContenedorLetras`                                                                                                    | 827     | 83     |
| Active input error                     | `MCError`                                                                                                               | 826     | 10     |
| Level label                            | `MCEtiquetaNivel`                                                                                                       | 870     | 18     |
| Score label                            | `MCEtiquetaPuntos`                                                                                                      | 874     | 8      |
| Score/level popup label                | `MCEtiquetaPuntaje`                                                                                                     | 878     | 8      |
| Countdown                              | `MCTablaConteo`                                                                                                         | 796     | 93     |
| Word parchment (normal etc.)           | `MCPapirosEstados`                                                                                                      | 750     | 186    |
| Word parchment frozen                  | `MCPapirosEstadosFrio`                                                                                                  | 645     | 333    |
| Word parchment fire                    | `MCPapirosFuego`                                                                                                        | 714     | 317    |
| Word parchment black                   | `MCPapirosNegro`                                                                                                        | 538     | 186    |
| Word parchment slow                    | `MCPapiroEstadosLento`                                                                                                  | 684     | 325    |
| Word parchment life                    | `MCPapiroEstadosVida`                                                                                                   | 671     | 325    |
| Word normal effect                     | `estadoA`                                                                                                               | 725     | 4      |
| Word normal effects                    | `estadoB`                                                                                                               | 727     | 169    |
| Frozen burst effect                    | `estadoC`                                                                                                               | 726     | 16     |
| Fire effect                            | `estadoD`                                                                                                               | 749     | 25     |
| Book effects                           | `efectoAmarillo`(683), `efectoAzul`(633), `efectoRojo`(713), `efectoVioleta`(670), `efectoDeshielo`(644)                | —       | 33–62  |
| Bonus scroll panel (level complete)    | `Bonus_EN`                                                                                                              | 1523    | 21     |
| Bonus labels / first-bonus scroll      | `CartelesLibros_EN`                                                                                                     | 2075    | 110    |
| Bonus arrow                            | `MCFlechaBonus`                                                                                                         | 2061    | 109    |
| Lost sign                              | `MCHasPerdidoCartel`                                                                                                    | 779     | 87     |
| Won sign                               | `MCHasGanadoCartel`                                                                                                     | 775     | 116    |
| Old man tutorial                       | `McViejo_EN`                                                                                                            | 2183    | 76     |
| Old man walking                        | `MCViejoCaminado`                                                                                                       | 2032    | 595    |
| Good stack                             | `MCTorrePapelBien`                                                                                                      | 845     | 15     |
| Bad stack                              | `MCTorrePapeles`                                                                                                        | 848     | 38     |
| Good percent arrow                     | `MCFlechaPorcentaje02`                                                                                                  | 833     | 50     |
| Bad percent arrow                      | `MCFlechaPorcentaje01`                                                                                                  | 836     | 50     |
| Good indicator                         | `MCIndicadorVerde`                                                                                                      | 2103    | 50     |
| Bad indicator                          | `MCIndicadorRojo`                                                                                                       | 2104    | 50     |
| State popups                           | `MCGood`(297), `MCGreat`(282), `MCPerfect`(285), `MCFantastic`(294), `MCBad`(288), `MCMiss`(291), `MCCartelInARow`(310) | —       | 39/55  |
| Flying paper                           | `MCPapelVolando`                                                                                                        | 2100    | 25     |
| Transparent parchment effect           | `MCPergaminoTransparente`                                                                                               | 2105    | 2      |
| Loading screen                         | `MCPantallaCargador`                                                                                                    | 1550    | 58     |
| Limit sign                             | `CartelPorcentaje_EN`                                                                                                   | 319     | 50     |
| Extra assets                           | `MCLibroVerdeClip`(770), `MCLibroRojoClip`(753), `MCTipoVerde`(2059), `MCFlechaAnima`(772), `MCTransparente`(1947)      | —       | —      |

> The `reference/extracted/graficos/sprites/` frames were exported by FFDec at 1×, each canvas matching the symbol's overall bounds. Registration offsets are not encoded in the PNG, but were reconstructed from the SWF XML symbol bounds (see `scripts/curate-original-assets.mjs`).

### Curated Runtime Assets

`scripts/curate-original-assets.mjs` copies only the game-ready subset actually used by the runtime into `public/assets/original/` and generates typed manifests:

- `sounds/` - 37 audio files matching the 37 used runtime cues in `src/game/assets/generated/originalSounds.generated.ts` (unused alternates/UI aliases are excluded).
- `sprites/sheets/` - 611 curated frames packed into 14 dimension-based 2x supersampled spritesheets (`characters_1..3`, `bonus`, `hands`, `indicators`, `towerGood`, `towerBad`, `frostBurst`, `fireBurst`, `thawEffect`, `paperFly`, `desk`, `typewriter`), with frame metadata in `src/game/assets/generated/originalSprites.generated.ts` (`sheet`, `frame`, `width`, `height`, `offsetX`, `offsetY`). The original 1x FFDec frames are resampled with Lanczos to 2x, palette-quantized to 256 colours, and split where needed to stay under 4096px; the runtime slices them at `frameWidth * 2` and draws each frame at `ORIGINAL_SPRITE_DISPLAY_SCALE` (0.5) so logical offsets/sizes stay unchanged. Used groups cover world desk/typewriter, character normal/celebrate/relaxed/angry/lose sequences, hand animations, paper towers, indicators, bonus flight, and burst effects. Legacy screen/menu, parchment, UI label, arrow, single-frame character/hand, and `typewriterKeys.teclas_*` frames are intentionally excluded (modern vector UI replaces them; key frames also had baked placeholder `M` glyphs).
- `data/` - `dictionary.txt`, `texts-game.json`, `texts-mode.json`.
- `fonts/` - only the 3 used fonts: `helvetica-rounded-black.ttf`, `chaparral-pro-bold.ttf`, `myriad-pro.ttf`.

Runtime helpers live in `src/game/assets/` (`manifest.ts`, `phaserLoader.ts`, `data.ts`).

## 15. Differences vs the Old Clone (Removed)

The old clone (now removed from this branch) added or changed many things that are **not** in the original:

- Alchemist / cyberpunk themes and `WizardRenderer` / `BackgroundRenderer` (original: library/bookshelf room, typewriter, hands, geek character).
- Supabase auth / leaderboard, Sentry, PostHog (not in original SWF; keep out of gameplay path).
- Tutorial / settings scenes, mute button UI, version badge.
- Custom power-ups/mechanics (e.g., FIRE +50 per word, WIND reset LIMIT as described in old DESIGN.md) vs original behavior in this spec.
- 1920×1080 resolution vs original 625×510 centered world.
- Different scoring/combo formula and `words.json` — replace with original dictionary (27,963 words) and original formulas.
- Original is keyboard-only during gameplay (Enter/Space submit, Backspace, A–Z + Ñ Ä Ö Ü Å).

## 16. Hybrid HD Presentation Layer

The project intentionally keeps **gameplay/spec fidelity** while modernizing presentation:

- Logical stage remains **625x510**; the canvas renders at **1250x1020** (`STAGE.renderScale = 2`) with a 2x camera zoom and `Phaser.Scale.FIT` downscaling.
- Menu/gameplay library backgrounds (`public/assets/modern/*.svg`), the frame/chrome controls, HUD stat cards, `LIMIT` sign, word cards, level-complete panel, and game-over panel are modern vector/text implementations.
- Original character, hands, desk, paper towers, indicators, book conversion flights, and burst effects remain from curated original sprites for gameplay fidelity. Active-word keycaps, percentage badges, and the `LIMIT` sign are modern vector UI.
- The level-complete summary mirrors the original `VistaPasarNivel` animation timings: 2s panel scale/alpha intro, accuracy count-up (40 frames), sequential 20-frame bonus/total counters, happy/sad face beat (100% accuracy = happy, otherwise sad) beside the `ERROR FREE BONUS` row with the original face sound cues, pulsing highlighted `<ENTER>` in the continue prompt, and Enter-to-skip followed by Enter-to-continue. Successful-word score changes count up over 10 frames and wiggle the score card (`VistaPuntaje`).
- Starting the next level plays the original-style transition: level label/card wiggle, 10-frame score count-up, 800ms tower/indicator/badge retraction with `baja fila libros`, and character/hand reset.
- Game over plays one of the original character loss animations (`pierde` bend-down frames 20-50 or `pierde2` throw sequence frames 272-322 with the original loss sound cues) before the `YOU LOST!` panel drops in with a bounce and reveals the pulsing `PRESS <ENTER> TO CONTINUE` prompt (`MCHasPerdidoCartel` equivalent). The right-side power books sit in a modern `SPECIAL` bookcase niche with the first-use tutorial callout (`CartelesLibros_EN` equivalent).
- Top-right controls expose music/effects quick toggles, fullscreen, a menu Settings gear, and (in gameplay) Pause and `X` abort buttons.
- Gameplay rules, RNG order, word data, scoring, timings, and audio cues remain unchanged from the sections above.
- Modern quality-of-life additions (outside the original Flash scope): local best score/level and lifetime play stats via `localStorage` (menu lines, game-over run summary, `+X over previous best`, `NEW BEST!` badge), Settings panel with persisted music/effects volume sliders, reduced-motion and high-contrast toggles, How to Play overlay (menu button, `?`/`F1`, pause menu), manual pause via `Esc` or the pause button (`data-phase="paused"`) with Resume/Restart/Settings/How to Play/Quit actions, auto-pause on blur/tab hide, `R` retry on game over, fullscreen toggle, and a `LOADING LIBRARY` progress card during the first gameplay asset load (`data-phase="loading"`). Letter keys such as `P` are never used as pause shortcuts because they are needed for typing words.
- Reduced motion skips large panel intros, game-over bounces, pulsing prompts, and HUD score/progress/wiggle animations; high contrast switches word cards to black/white/yellow, LIMIT badges to pure black with bright borders, and power-book labels to bold high-contrast palettes, applied live when changed from the pause menu.

## 17. Known Optional Gaps & Modern Deviations

These are intentional hybrid/modern choices or optional polish items, not open blockers:

- Original MindJolt/Facebook leaderboards and score posting are replaced by local best records (`localStorage` + `NEW BEST!`).
- The old-man tutorial animation at levels 3-6 is not implemented; bonus book rules/powers still follow the original.
- Menu animation is replaced by the modern HD menu; original menu frame animation is not reproduced.
- Original gameplay sprites (character/hands/effects/towers) are 2x Lanczos-upsampled from the 1x FFDec exports for smoother HD scaling; a full vector redraw is not needed for gameplay fidelity.
- Curated frames are packed into 14 spritesheets and gameplay assets/sounds load lazily on `GameScene` entry; pressing play the first time shows a modern `LOADING LIBRARY` progress card (`data-phase="loading"`) before the countdown.
- Power-book stack spacing uses 20px instead of the original 14.5px so stacked English labels no longer overlap slightly; book count, order, and activation rules are unchanged.
- The `LIMIT` towers, bars, indicators, and percentage badges ease on changes (250ms increase, 800ms decrease) instead of snapping per event, while the underlying counters and rules stay identical.
- Original audio alternates/cheat cues and UI click/over sounds are not shipped since the modern runtime does not play them.

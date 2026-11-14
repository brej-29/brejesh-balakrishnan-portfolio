---
name: The Unfinished Machines
description: An experimental kinetic portfolio presented as a mechanical exhibition.
colors:
  paper: "#ede9df"
  ink: "#293c36"
  red: "#b73821"
  line: "#b9bcb0"
  catalog-paper: "#f4f0e7"
  muted-ink: "#63705f"
  machine-cream: "#e7dfcc"
  machine-dark: "#283b37"
  machine-red: "#cd482c"
  machine-mint: "#7eaaa0"
  machine-brass: "#b99b60"
  machine-rubber: "#30342e"
typography:
  display:
    fontFamily: '"Archivo Variable", sans-serif'
    fontSize: "clamp(48px, 5.6vw, 88px)"
    fontWeight: 460
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline:
    fontFamily: '"Archivo Variable", sans-serif'
    fontSize: "clamp(32px, 3.4vw, 52px)"
    fontWeight: 450
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  title:
    fontFamily: '"Archivo Variable", sans-serif'
    fontSize: "29px"
    fontWeight: 540
    letterSpacing: "-0.035em"
  body:
    fontFamily: '"Archivo Variable", sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.85
  label:
    fontFamily: '"IBM Plex Mono", monospace'
    fontSize: "9px"
    fontWeight: 400
    letterSpacing: "0.04em"
  quotation:
    fontFamily: "Georgia, serif"
    fontSize: "31px"
    fontWeight: 400
    lineHeight: 1.35
rounded:
  flat: "0"
  circle: "50%"
components:
  catalog-button:
    textColor: "{colors.ink}"
    padding: "0 0 9px"
  machine-control:
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    height: "40px"
  machine-control-pressed:
    textColor: "{colors.red}"
  selector-arrow:
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    width: "43px"
    height: "43px"
  selector-arrow-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  catalog-tab:
    textColor: "{colors.ink}"
    padding: "13px 0"
  catalog-tab-selected:
    textColor: "{colors.red}"
  search:
    textColor: "{colors.ink}"
    rounded: "{rounded.flat}"
    padding: "12px 0"
  project-row:
    textColor: "{colors.ink}"
    padding: "20px 0"
    width: "100%"
  catalog:
    backgroundColor: "{colors.catalog-paper}"
    textColor: "{colors.ink}"
    padding: "0"
    width: "min(1180px, 94vw)"
    height: "90svh"
---

# Design System: The Unfinished Machines

## Overview

**Creative North Star: "The Unfinished Machines"**

A warm, precise mechanical exhibition makes engineering work tangible. The central object invites turning, winding and disassembly; its surrounding typography reads like an exhibition label. The atmosphere is curious and tactile, with enough restraint for the work and its evidence to remain readable.

The visual relationship is between a materially shaded machine and a flat paper catalog. Motion communicates assembly, selection and stored energy. The catalog provides a direct reading path to every project and the maker's background, including when the sculpture cannot render.

**Key Characteristics:**

- Warm paper, green-black ink and restrained oxide-red emphasis.
- Solid mechanical geometry with cream, mint and brass materials.
- Tight sans-serif headlines, small monospaced exhibit labels and occasional italic serif emphasis.
- Circular physical controls, ruled catalog entries and square paper surfaces.
- Optional motion and sound with an independently usable catalog.

This record describes `src/styles/exhibition.css`, `src/exhibition/machine.ts` and `src/main.ts`. The frontmatter captures implemented values, not a proposed replacement scale. CSS declarations and Three.js materials remain the implementation sources.

## Colors

The interface pairs warm paper with green-black ink; red supplies editorial emphasis and selection, while the sculpture adds muted material colors.

### Primary

- **Oxide red** (`red`): italic headline emphasis, selected controls, evidence markers and keyboard focus.

### Secondary

- **Machine mint** (`machine-mint`) and **machine brass** (`machine-brass`): colored structural parts and metallic details within the sculpture.
- **Machine red** (`machine-red`): the sculpture's initial accent material. This is distinct from the interface red because material rendering and light affect its appearance.

### Neutral

- **Warm paper** (`paper`): the exhibition ground and page background.
- **Catalog paper** (`catalog-paper`): the lighter reading surface inside the native dialog.
- **Green-black ink** (`ink`): interface text and major rules.
- **Muted ink** (`muted-ink`): secondary descriptions and supporting notes.
- **Fine rule** (`line`): the root rule color, also used beneath the winding action. Other separators use local muted green-gray values in the stylesheet; there is no unified border scale.
- **Machine cream**, **machine dark** and **machine rubber**: rendered shell, structure and feet. These material colors are not replacements for interface colors.

The five cartridge families also change the sculpture's red and mint material colors in code. Those family variations are local material states, not additional interface accents. The sidecar's derived tonal ramps support palette previews only; they are not implemented color scales.

**The Material Boundary Rule.** Keep interface colors independent of the sculpture's lit material colors.

## Typography

**Display and body:** self-hosted Archivo Variable with sans-serif fallback. **Exhibit labels:** self-hosted IBM Plex Mono with monospace fallback. **Emphasis:** Georgia with serif fallback, rendered italic.

The sans-serif carries both the large editorial statement and long-form evidence. Mono is reserved for numbering, folios, dates and material lists; it does not turn the reading experience into a terminal. Georgia italic gives a small number of phrases a contrasting human voice.

The frontmatter's display role is the exhibition heading; headline is the catalog/dossier heading; title is the selected exhibit title; body is dossier and history prose; label is caption metadata. Body prose has a maximum measure of 65ch. Dossier introductions use 20px type at 1.55 line-height with a 50ch maximum. Catalog introductions use 15px at 1.6 with a 49ch maximum. The quotation role is italic in use.

There is no inferred modular type scale. Sizes follow each observed role. At 1000px and below the exhibit heading becomes 59px; at 650px it becomes 43px with unit line-height; at 370px it becomes 38px. The final stylesheet keeps headline letter-spacing at -0.04em across these breakpoints.

## Layout

The exhibition occupies 100svh with a minimum height of 740px. Its heading and caption occupy the left field, while the machine fills the right field. Identity and catalog access sit at the top; a horizontal physical selector and maker link anchor the bottom. Main horizontal inset is 5.3%, widening to 7% from 1600px. Positioning is intentionally compositional rather than a general card grid.

The desktop catalog is a native dialog capped at 960px high. Its reading layout has a 270px index and a scrolling content column, with 36px by 48px content padding. At 1000px the index becomes 220px and content padding becomes 30px.

At 650px and below, the exhibition minimum height becomes 780px. The heading, machine, controls, caption and selector stack within that composition. The dialog occupies the viewport, the index sits above the reading pane, and every catalog section wraps onto visible rows. The exhibit selector can scroll horizontally and recenters the selected tick. Its final mobile tick width is 28px. At 370px and below alternate number labels are hidden, while the controls remain present and named.

Spacing is component-specific. The implementation does not define a reusable spacing-token scale; preserve the observed layout relationships rather than inventing one.

## Elevation & Depth

Depth belongs primarily to the sculpture: perspective, solid geometry, roughness and metalness, directional light and soft cast shadows give its parts weight. The exhibition labels and catalog rows remain flat. The catalog alone lifts over the exhibition using a broad shadow, a dimmed blurred backdrop and an opening motion. While reading, the exhibition is desaturated and the machine's frame updates pause.

### Shadow Vocabulary

- **Catalog lift** (`0 20px 90px #1c2f3240`): separation between the reading surface and the exhibition.
- **Backdrop** (`#243a345e`, `blur(6px)`): subdued scene behind the modal.
- **Machine ground shadow**: Three.js soft shadows on a shadow-receiving ground with opacity 0.15.

**The Physical Depth Rule.** Use real material shading for the machine and restrained surface layering for the catalog.

## Shapes

Paper surfaces and search fields use square edges. Circular controls echo wheels and bearings: desktop machine controls are 40px high; selector arrows are 43px square. The identity seal and catalog count are also circular. Fine horizontal rules organize captions, rows and navigation without enclosing every item in a card.

The machine combines rounded structural boxes, cylinders, rings, shafts and small spherical details. Its five cartridge families change visible geometry while preserving the underlying assembly and shared material language.

## Components

### Exhibition actions

Catalog access, winding, disassembly and dossier links use typography, underlines and inline stroke icons. Normal button hover changes text to red; pressing moves the button down 1px. Focus uses a 2px red outline offset by 5px, with the search field using a 3px offset. The disassembly control is an underlined text action beside circular motion and audio controls; pressed states expose `aria-pressed` and red color.

### Physical selector

Previous and next controls are outlined circles that invert to ink and paper on hover. Each numbered tick is a button. The selected tick becomes thicker, taller and red, with a matching red number. Tick height and color transition over 0.3s. Left and right arrow keys also select exhibits outside the dialog and search field. Selection updates the caption and sculpture together.

### Catalog navigation

The desktop section index is a vertical set of ruled text buttons. The selected section becomes red and increases to weight 650. On mobile, these buttons wrap rather than hiding sections behind a clipped row. Preserve their actual button-group semantics; they are not implemented as an ARIA tab widget.

### Project rows and search

Project entries are full-width ruled buttons with a small mono number, a 20px title, secondary metadata and a trailing arrow. Hover adds 8px left padding over 0.2s. The search field is transparent with a bottom rule and 16px Archivo text; the visible label remains separate from its placeholder. Search updates the collection and provides an explicit empty state.

### Catalog and dossiers

The native modal contains the section index and a scrollable reading pane. Escape and the close button dismiss it, and closing restores focus to the opener. Dossiers use folios, a standfirst, external evidence links, long-form prose, material lists and next-project navigation. These are reading surfaces, not decorative cards. Section and project hashes support direct entry.

### Mechanical exhibit

Dragging rotates the assembly with inertia; a click opens the selected dossier. Disassembly separates its levels vertically. Selection swaps among five cartridge families and gives the mechanism an impulse. Winding accelerates the rotors and launches small traveling signal beads. Audio is opt-in and uses brief synthesized tones.

The renderer follows document visibility and pauses during catalog reading. Reduced-motion preference initially pauses the mechanism, removes CSS transitions and animations, and makes yaw and assembly changes immediate; visitors can explicitly resume or wind it. If WebGL initialization fails or the context is lost, a textual message replaces the sculpture interaction, sculpture-only controls hide, and the catalog stays available.

## Do's and Don'ts

### Do:

- **Do** preserve paper, ink and oxide-red roles across interface additions.
- **Do** reserve monospaced type for labels, numbers and technical material lists.
- **Do** keep catalog sections visible on mobile and keep project reading independent of WebGL.
- **Do** preserve visible keyboard focus, pressed-state labels and optional motion and audio.
- **Do** use solid geometry and material shading when extending the machine.

### Don't:

- **Don't** replace the exhibition with a conventional navbar, static hero or scrolling card grid.
- **Don't** introduce terminal styling or floating wireframe spheres.
- **Don't** treat the mechanical sculpture as a literal model of the underlying software.
- **Don't** autoplay audio or make animation necessary to reach the work.
- **Don't** turn every catalog entry into a raised, rounded card.

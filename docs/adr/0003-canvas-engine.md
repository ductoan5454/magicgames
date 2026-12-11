# ADR 0003 – Lightweight canvas engine for the first Originals
Date: 2026-12-11 · Status: accepted
The PRD prefers Phaser for 2D. Phaser 4 is newly released; for grid/puzzle/arcade games of this size a ~15 KiB custom engine (shared lifecycle, input, sound, saves, SDK bridge) loads far faster than a ~1 MB framework and keeps game logic pure and unit-testable. Phaser remains the choice for physics-heavy or scene-heavy future titles; the SDK is engine-agnostic.

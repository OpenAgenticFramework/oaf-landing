---
kind: scene
anchor: shape
chapter: Agent
length: 2.4
title: Every field stays yours to edit.
# Scene 3: the agent diagram (instructions, model, tool), then the provider and model
# fields, then down to "If the model fails".
stage:
  shots:
    - capture: agent-model-tools
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0.05, focus: full }
        - { at: 0.4, focus: diagram }
        - { at: 0.8, focus: diagram }
        - { at: 1.1, focus: provider }
        - { at: 1.4, focus: provider }
        - { at: 1.62, focus: fallback }
        - { at: 1.8, focus: fallback }
        - { at: 2.1, focus: fallback, hidden: true }
      focus:
        diagram: [24, 27, 54, 74]
        provider: [70, 36, 99, 51]
        fallback: [70, 82, 99, 95]
      focusNarrow:
        diagram: [2, 30, 98, 42]
        provider: [3, 50, 97, 70]
        fallback: [3, 50, 97, 70]
      rings:
        - { label: 'Instructions', box: [25.2, 36.5, 37.2, 53.5], on: 0.42, off: 0.95 }
        - { label: 'Model', box: [25.2, 55, 37.2, 60], on: 0.42, off: 0.95 }
        - { label: 'Tool', box: [41, 46.5, 52.2, 54.8], on: 0.42, off: 0.95 }
        - { label: 'Provider and model', box: [71.2, 44.5, 98.2, 49.3], boxNarrow: [4, 53.5, 96, 69], on: 1.12, off: 1.5, dim: true }
        - { label: 'If the model fails', box: [71.2, 83.5, 98.5, 94.5], on: 1.64, off: 2.05, dim: true }
still:
  capture: agent-model-tools
  rings: [[25.2, 36.5, 37.2, 53.5], [25.2, 55, 37.2, 60], [41, 46.5, 52.2, 54.8], [71.2, 44.5, 98.2, 49.3]]
  ringsNarrow: [[4, 53.5, 96, 69]]
---

An agent is instructions, a model and the tools it may use. Tools that change something ask before running, by default. Add knowledge from text, files or web pages, and test it before anyone relies on it.

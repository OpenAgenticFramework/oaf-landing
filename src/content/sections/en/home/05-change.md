---
kind: scene
anchor: change
chapter: Change
length: 2.6
title: Swap a model or edit a step without starting over.
# Scene 5: push-in on Model and the Local Ollama list; dissolve to Versions
# ("Version 2 is live"); then the edited step and its settings.
stage:
  shots:
    - capture: model-picker
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0, focus: full }
        - { at: 0.3, focus: model }
        - { at: 0.5, focus: model }
        - { at: 0.7, focus: model-list }
        - { at: 0.85, focus: versions }
        - { at: 1, focus: versions, hidden: true }
      focus:
        model: [70, 36, 99, 50]
        model-list: [70, 40, 99, 86]
        versions: [70, 12, 99, 52]
      focusNarrow:
        model: [3, 62, 97, 76]
        model-list: [3, 28, 97, 70]
        versions: [0, 6, 100, 22]
      rings:
        - { label: 'Model', box: [85.3, 45, 97.8, 49], boxNarrow: [8.5, 68.5, 91.5, 73.7], on: 0.32, off: 0.6, dim: true }
        - { label: 'Models on Local Ollama', box: [79.5, 50.5, 99, 84.5], boxNarrow: [6.4, 29.6, 93.5, 68.7], on: 0.62, off: 0.85, dim: true }
    - capture: agent-versions
      camera:
        - { at: 0.82, focus: versions, hidden: true }
        - { at: 1, focus: versions }
        - { at: 1.42, focus: versions }
        - { at: 1.6, focus: versions, hidden: true }
      focus:
        versions: [70, 12, 99, 52]
      focusNarrow:
        versions: [3, 18, 97, 48]
      rings:
        - { label: 'Version 2 is live', box: [70.6, 14, 99, 31.5], boxNarrow: [4, 23.5, 96, 44.5], on: 1.02, off: 1.45, dim: true }
    - capture: workflow-step-edit
      camera:
        - { at: 1.4, focus: step, hidden: true }
        - { at: 1.6, focus: step }
        - { at: 1.8, focus: settings }
        - { at: 2, focus: settings }
        - { at: 2.3, focus: settings, hidden: true }
      focus:
        step: [50, 13, 99, 75, 1]
        settings: [50, 16, 99, 62]
      rings:
        - { label: 'The step', box: [52.2, 48.6, 64.5, 57.3], on: 1.75, off: 2.2 }
        - { label: 'Its settings', box: [70.5, 27, 99, 40.5], on: 1.75, off: 2.2 }
still:
  capture: model-picker
  rings: [[79.5, 50.5, 99, 84.5]]
  ringsNarrow: [[6.4, 29.6, 93.5, 68.7]]
  insets: [agent-versions, workflow-step-edit]
  insetSide: start
---

Pick another model for an agent, add one to use if the model fails, or set which model new agents get. Each publish makes a fixed version, so workflows that use the old one keep working.

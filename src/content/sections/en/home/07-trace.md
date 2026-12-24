---
kind: scene
anchor: trace
chapter: Runs
length: 3.2
title: Every run leaves a record you can read.
# Scene 7: Needs you, the approval request, the run drawing with the flow reaching each
# step in order, then the model call.
stage:
  shots:
    - capture: needs-you
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0, focus: full }
        - { at: 0.25, focus: request }
        - { at: 0.45, focus: request }
        - { at: 0.65, focus: request, hidden: true }
      focus:
        request: [31, 18, 85, 40]
      focusNarrow:
        request: [2, 29, 98, 50]
      rings:
        - { label: 'Needs you', box: [70.7, 32.4, 77.6, 35.4], boxNarrow: [66, 40.5, 90, 44.5], on: 0.27, off: 0.62, dim: true }
    - capture: approval-request
      camera:
        - { at: 0.45, focus: approve, hidden: true }
        - { at: 0.65, focus: approve }
        - { at: 0.95, focus: approve }
        - { at: 1.15, focus: approve, hidden: true }
      focus:
        approve: [31, 2, 86, 30]
      focusNarrow:
        approve: [2, 5, 98, 30]
      rings:
        - { label: 'Approve', box: [77.2, 5.6, 84.6, 9.8], boxNarrow: [56.5, 22.5, 95.5, 28], on: 0.67, off: 1.1, dim: true }
    - capture: run-trace
      camera:
        - { at: 0.95, focus: drawing, hidden: true }
        - { at: 1.15, focus: drawing }
        - { at: 1.95, focus: drawing }
        - { at: 2.15, focus: drawing, hidden: true }
      cameraNarrow:
        - { at: 0.95, focus: drawing, hidden: true }
        - { at: 1.15, focus: drawing }
        - { at: 1.5, focus: drawing }
        - { at: 1.8, focus: drawing-end }
        - { at: 1.95, focus: drawing-end }
        - { at: 2.15, focus: drawing-end, hidden: true }
      focus:
        drawing: [17, 38, 99, 82]
      focusNarrow:
        drawing: [5, 55, 95, 80]
        drawing-end: [5, 74, 95, 100]
      flow:
        viewBox: [1440, 900]
        paths:
          - 'M652 469 L718 469'
          - 'M944 469 L1012 469'
          - 'M1132 518 L1132 598'
          - 'M1022 654 L955 654'
        steps:
          - { box: [724, 422, 948, 517], at: 1.2 }
          - { box: [1020, 422, 1244, 517], at: 1.36 }
          - { box: [1020, 606, 1244, 702], at: 1.52 }
          - { box: [724, 606, 948, 702], at: 1.68 }
        narrow:
          viewBox: [390, 844]
          paths:
            - 'M195 573 L195 633'
            - 'M195 715 L195 777'
          steps:
            - { box: [107, 646, 283, 722], at: 1.25 }
            - { box: [107, 791, 283, 844], at: 1.6 }
    - capture: run-step-model
      camera:
        - { at: 1.95, focus: full, hidden: true }
        - { at: 2.15, focus: full }
        - { at: 2.4, focus: model-call }
        - { at: 2.6, focus: model-call }
        - { at: 2.9, focus: model-call, hidden: true }
      focus:
        model-call: [32, 47, 84, 57.5]
      focusNarrow:
        model-call: [3, 60, 97, 76]
      rings:
        - { label: 'Answered by lfm3:latest', box: [33.3, 49.7, 81.5, 55.7], boxNarrow: [7, 63.4, 90, 74], on: 2.42, off: 2.85, dim: true }
still:
  capture: run-trace
  ringsNarrow: [[5, 55, 95, 77.5]]
  insets: [approval-request, run-step-model]
  flow: true
---

Each run lists what happened: which model answered, the tools it called, tokens in and out, and each approval. Workflow runs show on the canvas as they happen. Anything waiting on a person appears in Needs you.

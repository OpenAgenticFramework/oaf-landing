---
kind: scene
anchor: workflow
chapter: Workflow
length: 2.6
title: Connect agents, tools and people on a canvas.
# Scene 4: push-in on "Schedule"; the palette dissolves into the flow (the canvas steps
# stay put); a pan along the flow with edges drawn in data-flow order.
stage:
  shots:
    - capture: add-step-palette
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0, focus: full }
        - { at: 0.3, focus: palette }
        - { at: 0.6, focus: palette }
        - { at: 0.85, focus: canvas }
        - { at: 0.9, focus: canvas }
        - { at: 1.08, focus: canvas, hidden: true }
      focus:
        palette: [15, 49, 38, 82]
        canvas: [12, 21, 88, 39, 1.13]
      # Phones: the palette is a phone capture; the dissolve to the flow happens at full frame
      # (both captures share the top bar).
      cameraNarrow:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0, focus: full }
        - { at: 0.3, focus: palette }
        - { at: 0.6, focus: palette }
        - { at: 0.85, focus: full }
        - { at: 0.9, focus: full }
        - { at: 1.08, focus: full, hidden: true }
      focusNarrow:
        palette: [16.6, 38, 100, 60, 1.2]
      clamp: false
      rings:
        - { label: 'Schedule', box: [16.3, 67.7, 33, 71.3], boxNarrow: [21.5, 47.6, 97.4, 51], on: 0.32, off: 0.78, dim: true }
    - capture: workflow-flow
      camera:
        - { at: 0.85, focus: canvas, hidden: true }
        - { at: 0.9, focus: canvas, hidden: true }
        - { at: 1.08, focus: canvas }
        - { at: 1.3, focus: steps-1 }
        - { at: 1.55, focus: steps-2 }
        - { at: 1.8, focus: steps-3 }
        - { at: 2, focus: canvas-end }
        - { at: 2.05, focus: canvas-end }
        - { at: 2.3, focus: canvas-end, hidden: true }
      focus:
        canvas: [12, 43, 88, 61, 1.13]
        steps-1: [12, 45, 50, 60]
        steps-2: [31, 45, 69, 60]
        steps-3: [50, 45, 88, 60]
        canvas-end: [12, 43, 88, 61, 1.13]
      # Phones: the flow is small on the phone capture, so the camera pans along it close up.
      cameraNarrow:
        - { at: 0.85, focus: full, hidden: true }
        - { at: 0.9, focus: full, hidden: true }
        - { at: 1.08, focus: full }
        - { at: 1.3, focus: steps-1 }
        - { at: 1.55, focus: steps-2 }
        - { at: 1.8, focus: steps-3 }
        - { at: 2, focus: steps-3 }
        - { at: 2.2, focus: full }
        - { at: 2.3, focus: full, hidden: true }
      focusNarrow:
        steps-1: [23, 50, 53, 58, 3]
        steps-2: [47, 50, 77, 58, 3]
        steps-3: [68.3, 50, 98.3, 58, 3]
      clamp: false
      flow:
        viewBox: [1440, 900]
        paths:
          - 'M410 475 L462 475'
          - 'M690 475 L746 475'
          - 'M967 458 C990 456 1006 468 1022 475'
        steps:
          - { box: [468, 428, 692, 524], at: 1.14 }
          - { box: [748, 428, 972, 524], at: 1.4 }
          - { box: [1028, 428, 1252, 524], at: 1.66 }
        # The same edges on the phone capture (780x1688 pixels).
        narrow:
          viewBox: [780, 1688]
          paths:
            - 'M186 910 L216 910'
            - 'M373 910 L404 910'
            - 'M557 898 C571 898 580 904 591 910'
          steps:
            - { box: [222, 878, 371, 942], at: 1.26 }
            - { box: [410, 878, 557, 942], at: 1.51 }
            - { box: [597, 878, 746, 942], at: 1.76 }
      video: { tag: 'Video slot: 10 s muted 16:9 loop can replace these stills' }
still:
  capture: workflow-flow
  # The flow is small on the phone capture: phone stills keep a crop of the wide one.
  cropNarrow: [10, 40, 54, 64]
  insets: [add-step-palette]
  video: true
  flow: true
diagram:
  label: 'Diagram: a manual start sends an item to the Lead triage agent, then to an approval with approved and rejected ports; an approved item goes on to Write a file.'
  note: Items flow along each connection.
  items:
    - { kind: node, title: Manual start, sub: trigger }
    - { kind: node, title: Lead triage, sub: agent, key: true }
    - { kind: node, title: Approval, sub: approved or rejected }
    - { kind: node, title: Write a file, sub: tool }
---

Every workflow starts with a trigger: a schedule, a webhook, an inbound email or a manual start. Add steps for agents, logic, data, tools and approvals, then connect them port to port. Items flow along each connection.

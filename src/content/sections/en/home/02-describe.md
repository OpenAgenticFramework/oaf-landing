---
kind: scene
anchor: describe
chapter: Describe
length: 1.8
title: Say what you need in plain words.
# Scene 2: push-in on the typed sentence, then down to "With the assistant".
# Capture 11 (agent builder) does not exist yet; when it lands, add it as a second shot.
stage:
  shots:
    - capture: assistant-describe
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0.05, focus: full }
        - { at: 0.4, focus: sentence }
        - { at: 0.7, focus: sentence }
        - { at: 0.95, focus: how-to-start }
        - { at: 1.2, focus: how-to-start }
        - { at: 1.5, focus: how-to-start, hidden: true }
      focus:
        sentence: [29, 16, 71, 39]
        how-to-start: [29, 40, 71, 80]
      focusNarrow:
        sentence: [2, 19, 98, 42]
        how-to-start: [2, 46, 98, 88]
      rings:
        - { label: 'One sentence', box: [29.3, 28.7, 70.7, 36.2], boxNarrow: [3.5, 32.5, 96.5, 39.8], on: 0.42, off: 0.85, dim: true }
        - { label: 'With the assistant', box: [29.5, 43.7, 49.7, 54.7], boxNarrow: [3.5, 49.2, 96.5, 57.8], on: 0.97, off: 1.4, dim: true }
      video: { tag: 'Video slot: muted 16:9 loop, this capture is its poster' }
still:
  capture: assistant-describe
  rings: [[29.3, 28.7, 70.7, 36.2]]
  ringsNarrow: [[3.5, 32.5, 96.5, 39.8]]
  video: true
---

The assistant on Home asks a few questions, then builds an agent or a workflow while you watch. It asks before it tests, publishes or connects anything, and you can undo what it did.

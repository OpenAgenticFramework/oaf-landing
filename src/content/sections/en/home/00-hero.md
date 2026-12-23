---
kind: scene
anchor: top
chapter: Start
length: 2
title: Build AI agents and workflows on machines you run.
ctas:
  - { label: Install it, href: '#install', variant: primary }
  - { label: Read the docs, href: 'https://openagenticframework.github.io/OpenAgenticFramework/', variant: secondary }
  - { label: See the source, href: 'https://github.com/OpenAgenticFramework/OpenAgenticFramework', variant: text }
fine: { text: Free software. Apache 2.0. }
# Scene 0: the screen untilts and grows to full bleed, push-in on the prompt and the
# "Build an agent" card, then pull back.
stage:
  screen:
    - { at: 0, pose: hero }
    - { at: 0.12, pose: hero }
    - { at: 0.62, pose: full }
  shots:
    - capture: home
      camera:
        - { at: 0, focus: full }
        - { at: 0.5, focus: full }
        - { at: 0.9, focus: cards }
        - { at: 1.1, focus: cards }
        - { at: 1.38, focus: full }
        - { at: 1.4, focus: full }
        - { at: 1.7, focus: full, hidden: true }
      cameraNarrow:
        - { at: 0, focus: hero }
        - { at: 0.5, focus: hero }
        - { at: 0.9, focus: cards }
        - { at: 1.1, focus: cards }
        - { at: 1.38, focus: full }
        - { at: 1.4, focus: full }
        - { at: 1.7, focus: full, hidden: true }
      focus:
        cards: [30, 11, 86, 45]
      # Phone capture: the prompt, then the two cards.
      focusNarrow:
        hero: [0, 0, 100, 60]
        cards: [3, 28, 97, 68]
      rings:
        - { label: 'Build an agent', box: [31, 28.5, 57.7, 40.5], boxNarrow: [4.1, 40.8, 95.8, 52.8], on: 0.92, off: 1.25, dim: true }
      video: { tag: 'Video slot: 12 s muted 16:9 loop, this capture is its poster' }
still:
  capture: home
  rings: [[31, 28.5, 57.7, 40.5]]
  ringsNarrow: [[4.1, 40.8, 95.8, 52.8]]
  video: true
---

OpenAgenticFramework is a platform you install yourself. Describe a job in plain words, wire agents into workflows, pick any model, including ones you run locally, and read every step each run takes.

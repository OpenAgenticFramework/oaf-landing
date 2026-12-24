---
kind: scene
anchor: why
chapter: Why run it
length: 1.5
title: Your agents, your models, your install.
# Scene 1: the screen shrinks into the OAF node; nodes and edges appear in data-flow order.
stage:
  screen:
    - { at: -0.45, pose: full }
    - { at: 0.1, pose: node-center }
    - { at: 0.75, pose: node-center }
    - { at: 1.2, pose: full }
  shots:
    - capture: home
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0.9, focus: full }
        - { at: 1.2, focus: full, hidden: true }
  diagram:
    nodes:
      - { id: grp, kind: group, label: 'Your install', box: [30, 8, 38, 55], boxNarrow: [27, 8, 46, 52], at: -0.05 }
      - { id: you, kind: node, title: 'You', sub: 'a request', box: [5, 25, 14, 10], boxNarrow: [2, 25, 21, 10], at: -0.1 }
      - { id: oaf, kind: tag, label: 'OpenAgenticFramework, the web UI', box: [35.5, 43, 13, 3.2], boxNarrow: [33.5, 9.8, 33, 3], narrow: false, below: true, at: 0.05 }
      - { id: vault, kind: node, title: 'Vault', sub: 'keys, encrypted', box: [41.5, 49, 14, 8.5], boxNarrow: [34, 50.5, 32, 7], below: true, at: 0.12 }
      - { id: prov, kind: node, cycle: [Anthropic, OpenAI, Ollama (local)], sub: 'the AI provider you pick', box: [78, 22, 17, 15], boxNarrow: [77, 23, 21.5, 15], at: 0.3 }
    edges:
      - { id: e1, dir: r, wide: [19, 30, 16.2], dirNarrow: r, narrow: [23, 30, 10.2], at: 0 }
      - { id: e2, dir: u, wide: [48.5, 49, 6.2], dirNarrow: u, narrow: [50, 50.5, 3.4], below: true, at: 0.16 }
      - { id: e3, dir: r, wide: [61.5, 30, 16.2], dirNarrow: r, narrow: [66.5, 30, 10.2], at: 0.24 }
diagram:
  label: 'Diagram: you send a request to OAF on your install, which reaches the AI provider you choose; the vault feeds keys to OAF and stays inside the install.'
  note: Arrows show which way requests and keys travel.
  items:
    - { kind: node, title: You, sub: a request }
    - kind: group
      label: Your install
      direction: column
      narrow: beside
      items:
        - { kind: node, title: Vault, sub: 'keys, encrypted' }
        - { kind: node, title: OAF, sub: agents and workflows, key: true }
    - { kind: node, title: AI provider, cycle: [Anthropic, OpenAI, Ollama (local)] }
---

Many agent tools tie you to one cloud and one model. OAF runs where you install it. You pick the AI provider, change it later, and your keys stay in an encrypted vault on your own install.

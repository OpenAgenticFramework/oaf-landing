---
kind: scene
anchor: own
chapter: Yours
length: 1.6
title: Yours to read, run and change.
# Scene 8: the screen shrinks into the Web UI node; edges appear in request order.
stage:
  screen:
    - { at: -0.45, pose: full }
    - { at: 0.1, pose: node-left }
    - { at: 0.85, pose: node-left }
    - { at: 1.2, pose: full }
  shots:
    - capture: home
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 1.4, focus: full }
  diagram:
    nodes:
      - { id: grp, kind: group, label: 'Your install: one machine, Docker Compose', box: [18, 6, 79, 57], boxNarrow: [3, 17, 94, 48], at: -0.05 }
      - { id: brw, kind: node, title: 'Browser', sub: 'you', box: [3, 24, 11, 10], boxNarrow: [17, 7.5, 26, 6.5], at: -0.1 }
      - { id: ui, kind: tag, label: 'Web UI', box: [20, 15.2, 10, 3.2], boxNarrow: [9.5, 18.3, 16, 2.6], narrow: false, at: 0.05 }
      - { id: api, kind: node, title: 'API', sub: 'does all the UI does', box: [47, 24, 12, 10], boxNarrow: [52, 28.5, 38, 9], at: 0.12 }
      - { id: ws1, kind: node, title: 'Workspace', runs: 3, box: [66, 9, 28, 13], boxNarrow: [5, 48, 28, 12], at: 0.22 }
      - { id: ws2, kind: node, title: 'Workspace', runs: 3, box: [66, 22.5, 28, 13], boxNarrow: [36, 48, 28, 12], at: 0.26 }
      - { id: ws3, kind: node, title: 'Workspace', runs: 3, box: [66, 36, 28, 13], boxNarrow: [67, 48, 28, 12], at: 0.3 }
      - { id: note, kind: note, label: 'Each run in its own sealed box, thrown away afterwards', box: [66, 50.5, 28, 4], boxNarrow: [5, 61, 90, 2.6], at: 0.34 }
    edges:
      - { id: e1, dir: r, wide: [14, 29, 5.8], dirNarrow: d, narrow: [30, 14, 6.5], at: 0 }
      - { id: e2, dir: r, wide: [42, 29, 4.8], dirNarrow: r, narrow: [40.5, 33, 11.2], at: 0.08 }
      - { id: e3, dir: r, wide: [59, 29, 6.8], dirNarrow: d, narrow: [71, 37.5, 6.5], at: 0.18 }
      - { id: e4, dir: r, wide: [62.5, 15.5, 3.3], dirNarrow: d, narrow: [19, 44, 3.6], at: 0.2 }
      - { id: e5, dir: r, wide: [62.5, 42.5, 3.3], dirNarrow: d, narrow: [81, 44, 3.6], at: 0.2 }
      - { id: e6, dir: r, dirNarrow: d, narrow: [50, 44, 3.6], at: 0.2 }
      - { id: bus, bus: true, dir: d, wide: [62.5, 15.5, 27], dirNarrow: r, narrow: [19, 44, 62], at: 0.19 }
diagram:
  label: 'Diagram: the browser reaches the web UI, the web UI calls the API, and the API starts runs inside walled-off workspaces of one install; each run gets its own sealed box.'
  note: Each run in its own sealed box, thrown away afterwards.
  items:
    - { kind: node, title: Browser, sub: you }
    - kind: group
      label: 'Your install: one machine, Docker Compose'
      direction: row
      items:
        - { kind: node, title: Web UI, key: true }
        - { kind: node, title: API, sub: does all the UI does }
        - kind: group
          items:
            - { kind: node, title: Workspace, runs: 3 }
            - { kind: node, title: Workspace, runs: 3 }
            - { kind: node, title: Workspace, runs: 3 }
---

Apache 2.0, self-hosted with Docker Compose. Every run happens in its own sealed container that is thrown away afterwards. Many workspaces share one install, each walled off. Anything the web UI does, the API does too.

---
kind: scene
anchor: install
chapter: Install
length: 1.3
title: Install it with Docker Compose.
commands:
  - git clone https://github.com/OpenAgenticFramework/OpenAgenticFramework
  - cd OpenAgenticFramework
  - docker compose up -d
commandsNote: The quickstart shows the one-time setup link and the password to keep.
ctas:
  - { label: Read the quickstart, href: 'https://openagenticframework.github.io/OpenAgenticFramework/getting-started.html', variant: text }
# Scene 10: the screen tilts away once (bookend of the start), then the motion stops.
stage:
  screen:
    - { at: -0.25, pose: full }
    - { at: 0.35, pose: away }
  shots:
    - capture: home
      camera:
        - { at: -0.62, focus: full, hidden: true }
        - { at: -0.6, focus: full }
        - { at: 1.3, focus: full }
---

You need a 64-bit x86 Linux machine with 4 GB of memory, 20 GB of free disk and Docker Engine 26 or later. No account or registry login.

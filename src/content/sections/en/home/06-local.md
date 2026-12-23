---
kind: scene
anchor: local
chapter: Local models
length: 1.6
title: Use models you run yourself.
fine:
  text: "A provider on your own network needs an entry in the install's egress allowlist."
  link: { label: See the docs., href: 'https://openagenticframework.github.io/OpenAgenticFramework/' }
# Scene 6: push-in on the Local Ollama row, then its "No key needed" badge.
# Capture 17 (Add a provider, Ollama) does not exist yet; when it lands it goes first.
stage:
  shots:
    - capture: providers
      camera:
        - { at: -0.6, focus: full, hidden: true }
        - { at: -0.3, focus: full }
        - { at: 0, focus: full }
        - { at: 0.3, focus: row }
        - { at: 0.55, focus: row }
        - { at: 0.75, focus: badge }
        - { at: 1, focus: badge }
        - { at: 1.3, focus: badge, hidden: true }
      focus:
        row: [21, 20, 95, 33]
        badge: [21, 20, 95, 33]
      focusNarrow:
        row: [3, 30, 97, 52]
        # Framed low so the badge sits high, with room for its tab below it.
        badge: [5, 43, 62, 58]
      rings:
        # On phones the tab goes below the row: above it sits a line of text.
        - { label: 'Local Ollama', box: [21.8, 22.8, 94.2, 31], boxNarrow: [4.1, 37.7, 95.8, 49.7], on: 0.32, off: 0.7, dim: true, tabNarrow: below }
        - { label: 'No key needed', box: [74.2, 25.4, 82.6, 28.2], boxNarrow: [8.5, 45.6, 37.8, 48.2], on: 0.77, off: 1.25, dim: true, tabNarrow: below }
still:
  capture: providers
  rings: [[74.2, 25.4, 82.6, 28.2]]
  ringsNarrow: [[8.5, 45.6, 37.8, 48.2]]
---

Add Ollama, or any server that speaks OpenAI's API such as vLLM or LM Studio, as an AI provider. Agents then answer through models on your own machines. Hosted providers such as Anthropic, OpenAI, OpenRouter and Gemini work the same way.

---
name: verify-yejian
description: Drive the 页间 reading demo in a real Chromium browser and capture evidence for reading, opening documents, annotations, AI previews, and the phone layout.
---

# Verify 页间

## Launch

From the project root in PowerShell, install Playwright into a temporary tool directory once. The app itself is static and requires no install, server, port, login, or seed step. Open `demo/index.html` in Edge for an interactive run. The commands here launch their own headless Edge on the same file and create a disposable browser context with independent local storage for each journey.

```powershell
$yejianTools = Join-Path $env:TEMP 'yejian-verification-tools'
npm.cmd install --prefix $yejianTools --no-audit --no-fund playwright@1.66.0
$yejianProof = Join-Path $env:TEMP ('yejian-proof-' + [guid]::NewGuid())
node .cursor/skills/verify-yejian/verify.cjs doctor $yejianProof
```

The ready state shows `山野慢行`, the loaded cover and its preloaded highlight. Use a current Edge installation, or set `YEJIAN_BROWSER` to the absolute executable path of a compatible Chromium browser. PowerShell can close an interactive run by closing its tab. Headless runs close automatically.

## Doctor

`node .cursor/skills/verify-yejian/verify.cjs doctor $yejianProof` starts a clean browser context, checks the exact local demo URL and the visible ready state, and closes the browser. Require exit code zero, `doctor: PASS` and a `doctor.log` ending in `Browser closed. Result: PASS`. Writes go to the disposable browser context and the proof directory. No shared browser profile, database, or port is involved.

## Drive

Use [the feature map](features/README.md) to choose a journey. Use a new proof directory for each run when comparing results. The annotations journey selects text by moving the pointer over the measured glyphs, then uses the real selection toolbar and annotation panel. Other journeys use Playwright role, label and text locators.

```powershell
node .cursor/skills/verify-yejian/verify.cjs annotations $yejianProof
```

Each journey starts from fresh storage. Concurrent runs can use the same demo files with different evidence directories. `phone` uses Chromium with a 412 × 915 mobile viewport and touch support for layout and drawer navigation. For native selection behavior, repeat the annotation journey on the target phone with its browser selection handles.

## Evidence

Save the `.log` and matching screenshots and ARIA snapshots in `$yejianProof`. The log names the action and observed result. Persistence journeys verify the mutation through the visible app after a reload. All journeys observe page errors and HTTP requests. For a new path, capture the UI before the action and the resulting state, and pair a mutation with a second, read-only view. Treat example AI responses as demo evidence, with zero HTTP requests required.

## Cleanup

The helper closes only its own launched browser in `finally` and Playwright disposes its temporary profile. Each journey opens a new profile, including after a failure. Leave `$yejianProof` in place. Verify with `Get-ChildItem -LiteralPath $yejianProof`. The shared Playwright installation can remain for subsequent checks.

## Helpers

Run `node .cursor/skills/verify-yejian/verify.cjs <journey> <absolute-proof-directory>` from the project root. Supported journeys are `doctor`, `annotations`, `reading`, `library`, `assistant`, and `phone`. Failed journeys return a nonzero exit code and attempt to save a screenshot and ARIA snapshot alongside the log.

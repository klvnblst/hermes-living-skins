# Kanto Companions Installed (Hermes Desktop Theme)

Kanto Companions is a **Desktop-only** theme plugin — it runs inside **Hermes Desktop**, not the Python CLI agent loader.

## Activate in Hermes Desktop

1. If you installed via the CLI (`hermes plugins install`) while Hermes Desktop was open, press **`Ctrl+K`** (or `Cmd+K`) → **Reload desktop plugins** (or restart Hermes Desktop).
2. Open **Capabilities → Plugins** in Hermes Desktop and make sure **Kanto Companions** is toggled **ON** (packages placed in `$HERMES_HOME/plugins/` ship opt-in by default on Hermes Desktop).
3. Switch themes via **`Ctrl+K` → Change theme → Kanto Companions** (or run `/skin kanto-companions` inside a **Hermes Desktop chat**).

> **Tip:** To avoid the Python CLI `No __init__.py` warning and skip the manual enable toggle on fresh machines, install Kanto Companions directly inside **Hermes Desktop** (**Capabilities → Plugins → Install from Git** → `klvnblst/hermes-living-skins/dist/kanto-companions`).
>
> Do **not** set `display.skin: kanto-companions` in `config.yaml` — `display.skin` is for Python CLI YAML skins only (`$HERMES_HOME/skins/*.yaml`), whereas Desktop plugin themes are persisted in Hermes Desktop's own theme selector.

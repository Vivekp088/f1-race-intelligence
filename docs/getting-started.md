# Install and run

The application uses Python 3.11 and Streamlit. This guide covers macOS first; for **Windows, Linux, and virtual machines**, use the [Platform support guide](platforms.md).

## 1. Prepare your computer

Install [VS Code](https://code.visualstudio.com/) and [Git](https://git-scm.com/). Install **uv** using its [official instructions](https://docs.astral.sh/uv/getting-started/installation/). On older Intel Macs, uv-managed Python avoids relying on Homebrew's pip/ensurepip setup.

Verify that these commands work in VS Code's Terminal:

```bash
git --version
uv --version
```

## 2. Download the code

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
```

If you've already cloned the repo, check your current changes before pulling:

```bash
git status
git pull --ff-only
```

Never use `git reset --hard` to resolve a merge conflict without first backing up your work.

## 3. Install dependencies

```bash
bash scripts/setup/setup_mac.sh
```

The script creates `.venv` with Python 3.11 if missing, checks the interpreter, and installs Python dependencies. For Windows use `scripts/setup/setup_windows.ps1`; for Linux use `scripts/setup/setup_linux.sh`. For headless Linux VMs use `docker compose up --build -d` or follow the native Linux steps. See [Platform support](platforms.md).

## 4. Run the app

```bash
.venv/bin/python -m streamlit run app.py
```

Open <http://localhost:8501>. In VS Code use **Python: Select Interpreter** and select `.venv/bin/python`.

## 5. Explore a completed race

Open **Race Overview** in the **Start here** section. Choose a completed season and session from the sidebar. Select **Load FastF1 session**. The first download can take longer; subsequent requests use a local cache.

Open **Race Center** for OpenF1 timing and other published data. You can then explore **Race Replay**, **Telemetry**, **Tyre Strategy**, and **Flags & Weather**.

## Optional connections

- **Live OpenF1:** Requires a separate OpenF1 subscription and authorized account/token. Connect using **Live data connection**. Historical mode works without it.
- **Experimental F1 account timing:** May work with an authorized F1 account. Service access depends on provider entitlements and may change. Use the optional **F1 Account Timing** page, not the OpenF1 login.
- **Desktop replay:** Uses a separately launched, third-party [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay) desktop application. See [Architecture](architecture.md).
- **Local radio transcripts:** Run `bash scripts/setup/setup_radio_local.sh` only if you want optional offline speech recognition. It downloads/compiles external tools and requires FFmpeg.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| `python3.11` not found | Use uv: `uv python install 3.11`, then run the setup script. |
| `ensurepip` fails | Avoid the broken Homebrew venv; let uv create `.venv`. |
| A session won't load | Try a completed 2025 event, check the network, and check provider availability. |
| No radio clips | Not every session has released recordings. Try another completed event. |
| Live data denied | OpenF1 access is separate from F1 TV. Verify credentials and subscription. |
| Blank circuit | Select a session with usable telemetry and position data. |
| Desktop bridge disconnected | Start the upstream replay locally with its telemetry option. |

Do not publish local `.env` files, session tokens, `.venv`, cached recordings, or downloaded provider data.

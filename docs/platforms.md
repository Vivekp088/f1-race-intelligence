# Supported platforms

F1 Race Intelligence runs as a **browser-based Streamlit application**. The Python process can run on a workstation, inside a VM, or inside a Docker container. A web browser connects to it at http://localhost:8501.

| Platform | Launch method | CI coverage |
|---|---|---|
| macOS Intel | Native Python 3.11 + uv | Intel macOS 15 runner |
| macOS Apple Silicon | Native Python 3.11 + uv | Not separately validated by CI |
| Windows 10/11 (x64) | PowerShell + uv | Windows Server 2025 runner |
| Linux x64 | Bash + uv | Ubuntu 24.04 runner |
| Linux virtual machine | Docker Compose or native Linux | Ubuntu VM Docker build and HTTP health check |
| Windows VM | Same as native Windows, with network access | Windows runner only, not a specific hypervisor |
| macOS VM | Same as macOS guest, if legally/technically supported | Intel macOS runner only, not a specific hypervisor |

**Important:** Windows Server and hosted macOS runners are not identical to all personal hardware. Passing CI proves packaging, offline tests and server startup on the listed runners, not compatibility with every driver, GPU, hypervisor or live F1 account.

## Windows 10/11 — VS Code + PowerShell

Install [Git](https://git-scm.com/download/win), [VS Code](https://code.visualstudio.com/), and [uv](https://docs.astral.sh/uv/getting-started/installation/). The official uv standalone installer in PowerShell is:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Restart PowerShell after installing uv. Then:

```powershell
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
powershell -ExecutionPolicy Bypass -File .\scripts\setup\setup_windows.ps1
.\.venv\Scripts\python.exe -m streamlit run app.py
```

Open http://localhost:8501. Select `.venv\Scripts\python.exe` in VS Code's **Python: Select Interpreter**.

To run the development checks, install with `-Dev` and run:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe scripts\smoke_check.py
```

The script does not modify the system-wide Python installation or change PowerShell execution policy permanently.

## macOS — Intel or Apple Silicon

Install Git, VS Code and uv. For older Intel Macs, prefer the standalone uv installer to avoid unsupported Homebrew builds.

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
bash scripts/setup/setup_mac.sh
.venv/bin/python -m streamlit run app.py
```

Install development tools with `bash scripts/setup/setup_mac.sh --dev`.

## Linux workstations and VMs

Install Git and uv, then:

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
bash scripts/setup/setup_linux.sh
.venv/bin/python -m streamlit run app.py --server.headless=true
```

If a VM is headless, open the app in a browser on your **host** computer using an SSH tunnel:

```bash
ssh -L 8501:127.0.0.1:8501 user@your-vm-host
```

Keep the Streamlit server bound to localhost unless you deliberately configure authenticated access and a suitable network firewall.

## Docker and Linux virtual machines

For a Linux VM with Docker Engine and the Docker Compose plugin installed:

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
docker compose up --build -d
docker compose ps
```

Access http://localhost:8501 from the same machine. Docker binds to **127.0.0.1** by default, not the public interface. If Docker runs inside a remote VM, use SSH port forwarding (above) from your host.

Check and stop the application:

```bash
docker compose logs --tail=100 dashboard
docker compose down
```

Named Docker volumes persist FastF1 and optional radio caches across restarts. The image uses a non-root user and includes an HTTP health check. It intentionally does **not** install Qt/Arcade, the desktop race replay application, FFmpeg, whisper.cpp or a model.

Docker Desktop can also run this Linux container on Windows and macOS. Linux-container/WSL2 virtualization must be enabled on Windows; Docker is optional for regular desktop use.

## VM sizing and trade-offs

For the historical dashboard, start with **2 vCPU, 4 GB RAM, and 8 GB free disk** for a small local VM. Larger datasets, replay caching and multiple users may need more resources. These are practical starting estimates, not measured minimums.

The **browser replay** works in a headless VM. The original third-party **desktop F1 Race Replay** uses Arcade/PySide6 and needs a supported graphical environment and OpenGL. It is not included in the Docker image. The localhost TCP desktop bridge only works if that source application is reachable from the dashboard's network namespace; Docker's `localhost` is not the host's `localhost`.

## Optional live timing and transcription

Historical FastF1/OpenF1 pages work without paid access. OpenF1 live access requires a **separate subscription** and authorization; F1 TV account access does not automatically enable the OpenF1 API. Never commit credentials or expose an unlocked dashboard on the Internet.

For optional authorized live access in containers, use a trusted server-side secrets mechanism or a private container environment; never paste credentials into `compose.yaml`.

Local radio transcription relies on external binaries and model downloads and is **not bundled or CI-validated across platforms**. Team radio playback is available only when a provider publishes a recording. On Windows/VMs, treat transcription as an experimental feature until the external engine and FFmpeg have been installed separately.

## Troubleshooting

| Symptom | What to check |
|---|---|
| `uv` command missing | Install standalone uv and reopen the terminal. |
| Wrong Python version | Back up the existing `.venv`, then create a clean Python 3.11 environment. |
| macOS `ensurepip` failure | Use uv-managed Python; avoid linking the broken Homebrew environment. |
| Streamlit doesn't start | Run `python scripts/smoke_check.py` with the project interpreter and review startup output. |
| Windows PowerShell script blocked | Use the one-time `-ExecutionPolicy Bypass -File` invocation shown above. |
| VM browser cannot connect | Keep port 8501 local and use `ssh -L`; check guest firewall/NAT and Docker health. |
| Docker cache permission issue | Check Docker volume ownership and container logs; the image runs as a non-root user. |
| Missing live timing or radio | Verify provider availability and subscription; data must not be fabricated. |

For system architecture, see [Architecture](architecture.md); for development and tests, see [Developer guide](development.md).
